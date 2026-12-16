import { vi } from "vitest";

export type Row = {
  id: string;
  source: string;
  title: string;
  author: string;
  markdown: string;
  created_at: string;
};

type Options = {
  signedIn?: boolean;
  rows?: Row[];
  /** 다음 요청을 이 오류로 실패시킨다. */
  failInsert?: boolean;
  failDelete?: boolean;
  failFind?: boolean;
};

const ok = <T>(data: T) => ({ data, error: null });
const fail = (code = "XX000") => ({ data: null, error: { code, message: "boom" } });

/**
 * 저장한 글 테이블과 auth.getClaims만 흉내 내는 인메모리 Supabase 클라이언트.
 * 테이블의 (source) 유일 제약은 실제 DB의 (user_id, source) 제약과 같은 23505로 표현한다.
 */
export function createFakeSupabase(options: Options = {}) {
  const state = { ...options, rows: [...(options.rows ?? [])] };
  let seq = state.rows.length;

  const table = {
    select: () => ({
      eq: (_col: string, source: string) => ({
        maybeSingle: async () =>
          state.failFind ? fail() : ok(state.rows.find((r) => r.source === source) ?? null),
      }),
    }),
    insert: (value: Omit<Row, "id" | "created_at">) => ({
      select: () => ({
        single: async () => {
          if (state.failInsert) return fail();
          if (state.rows.some((r) => r.source === value.source)) return fail("23505");
          const row = { ...value, id: `id-${++seq}`, created_at: new Date().toISOString() };
          state.rows.unshift(row);
          return ok({ id: row.id });
        },
      }),
    }),
    delete: () => ({
      eq: (_col: string, id: string) => ({
        select: async () => {
          if (state.failDelete) return fail();
          const before = state.rows.length;
          state.rows = state.rows.filter((r) => r.id !== id);
          return ok(before === state.rows.length ? [] : [{ id }]);
        },
      }),
    }),
  };

  const authListeners: Array<(event: string) => void> = [];
  const client = {
    auth: {
      onAuthStateChange: vi.fn((cb: (event: string) => void) => {
        authListeners.push(cb);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      getClaims: vi.fn(async () => ok(state.signedIn ? { claims: { sub: "user-1" } } : null)),
    },
    from: vi.fn(() => table),
  };

  const emitAuth = (event: string) => authListeners.forEach((cb) => cb(event));

  return { client, state, emitAuth };
}
