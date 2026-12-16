// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

// Docker 없이 마이그레이션 SQL을 그대로 돌려 RLS와 제약을 검증한다.
// Supabase가 제공하는 anon/authenticated 역할과 auth 스키마는 최소한만 흉내 낸다.
const AUTH_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth, public to anon, authenticated;
`;

const ALICE = "00000000-0000-0000-0000-00000000000a";
const BOB = "00000000-0000-0000-0000-00000000000b";

let db: PGlite;

async function asUser(userId: string | null) {
  await db.exec("reset role");
  if (userId === null) {
    await db.exec("select set_config('request.jwt.claim.sub', '', false); set role anon");
    return;
  }
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);
  await db.exec("set role authenticated");
}

async function save(source: string, title = "제목") {
  return db.query<{ id: string }>(
    "insert into public.saved_articles (source, title, author, markdown) values ($1, $2, '', '# 본문') returning id",
    [source, title],
  );
}

const count = async () =>
  (await db.query<{ n: number }>("select count(*)::int as n from public.saved_articles")).rows[0].n;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(AUTH_STUB);
  const dir = join(__dirname, "migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, file), "utf8"));
  }
  await db.query("insert into auth.users (id, email) values ($1, 'a@test.dev'), ($2, 'b@test.dev')", [ALICE, BOB]);
});

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await db.exec("reset role");
  await db.exec("delete from public.saved_articles");
});

describe("저장한 글 접근 규칙(RLS)", () => {
  it("로그인한 사용자는 저장한 글을 자기 소유로 저장하고 다시 읽는다", async () => {
    await asUser(ALICE);
    await save("https://example.com/a");
    const { rows } = await db.query<{ user_id: string; source: string }>(
      "select user_id, source from public.saved_articles",
    );
    expect(rows).toEqual([{ user_id: ALICE, source: "https://example.com/a" }]);
  });

  it("다른 사용자의 저장한 글은 목록에도, id 직접 조회로도 보이지 않는다", async () => {
    await asUser(ALICE);
    const { rows } = await save("https://example.com/a");
    await asUser(BOB);
    expect(await count()).toBe(0);
    const direct = await db.query("select * from public.saved_articles where id = $1", [rows[0].id]);
    expect(direct.rows).toHaveLength(0);
  });

  it("다른 사용자의 이름으로는 저장할 수 없다", async () => {
    await asUser(BOB);
    await expect(
      db.query(
        "insert into public.saved_articles (user_id, source, title, author, markdown) values ($1, 'https://example.com/x', 't', '', 'm')",
        [ALICE],
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("다른 사용자의 저장한 글은 삭제할 수 없다", async () => {
    await asUser(ALICE);
    const { rows } = await save("https://example.com/a");
    await asUser(BOB);
    const del = await db.query("delete from public.saved_articles where id = $1", [rows[0].id]);
    expect(del.affectedRows).toBe(0);
    await asUser(ALICE);
    expect(await count()).toBe(1);
  });

  it("같은 사용자가 같은 source를 두 번 저장할 수 없다", async () => {
    await asUser(ALICE);
    await save("https://example.com/a");
    await expect(save("https://example.com/a")).rejects.toMatchObject({ code: "23505" });
    expect(await count()).toBe(1);
  });

  it("겹쳐 들어온 같은 source 저장 요청도 한 건만 남는다", async () => {
    await asUser(ALICE);
    const results = await Promise.allSettled([
      save("https://example.com/race"),
      save("https://example.com/race"),
      save("https://example.com/race"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await count()).toBe(1);
  });

  it("서로 다른 사용자는 같은 URL을 각자 저장할 수 있다", async () => {
    await asUser(ALICE);
    await save("https://example.com/a");
    await asUser(BOB);
    await save("https://example.com/a");
    expect(await count()).toBe(1);
    await db.exec("reset role");
    expect(await count()).toBe(2);
  });

  it("삭제하면 같은 URL을 다시 저장할 수 있다", async () => {
    await asUser(ALICE);
    const { rows } = await save("https://example.com/a");
    const del = await db.query("delete from public.saved_articles where id = $1", [rows[0].id]);
    expect(del.affectedRows).toBe(1);
    await save("https://example.com/a");
    expect(await count()).toBe(1);
  });

  it("저장한 글의 내용은 고칠 수 없다(스냅샷)", async () => {
    await asUser(ALICE);
    await save("https://example.com/a", "원래 제목");
    await expect(db.exec("update public.saved_articles set title = '바뀐 제목'")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("로그아웃(anon) 상태에서는 읽지도 저장하지도 못한다", async () => {
    await asUser(ALICE);
    await save("https://example.com/a");
    await asUser(null);
    await expect(count()).rejects.toThrow(/permission denied/);
    await expect(save("https://example.com/b")).rejects.toThrow(/permission denied/);
  });
});
