import { describe, expect, test, vi } from "vitest";

import { ConvertError, convertUrl, type ConvertDeps } from "@/lib/convert";

const body = "본문 ".repeat(120);
const page = (inner = `<article><h1>제목</h1><p>${body}</p></article>`, head = "") =>
  `<html><head><title>테스트 글</title>${head}</head><body>${inner}</body></html>`;

function html(text: string, init: ResponseInit = {}) {
  return new Response(text, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
    ...init,
  });
}

function deps(fetchImpl: (url: string) => Response | Promise<Response>): ConvertDeps {
  return {
    fetch: vi.fn(async (url: string) => fetchImpl(url)) as unknown as typeof fetch,
    lookup: async () => ["93.184.216.34"],
  };
}

async function code(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (e) {
    if (e instanceof ConvertError) return e.code;
    throw e;
  }
  return "no-error";
}

describe("convertUrl 성공", () => {
  test("제목, 저자, Markdown 본문, 출처를 돌려준다", async () => {
    const d = deps(() =>
      html(page(undefined, '<meta name="author" content="김도현">')),
    );
    const r = await convertUrl("https://example.com/a", d);
    expect(r.title).toBe("테스트 글");
    expect(r.author).toBe("김도현");
    expect(r.source).toBe("https://example.com/a");
    expect(r.markdown).toContain("본문");
  });

  test("저자가 없으면 빈 문자열", async () => {
    const r = await convertUrl("https://example.com/a", deps(() => html(page())));
    expect(r.author).toBe("");
  });

  test("리다이렉트를 따라가 최종 주소를 출처로 쓴다", async () => {
    const d = deps((url) =>
      url === "https://example.com/a"
        ? new Response(null, { status: 302, headers: { location: "/b" } })
        : html(page()),
    );
    const r = await convertUrl("https://example.com/a", d);
    expect(r.source).toBe("https://example.com/b");
  });
});

describe("문자셋", () => {
  test("EUC-KR 응답도 한글이 깨지지 않는다", async () => {
    // "한글"의 EUC-KR 바이트: C7 D1 B1 DB
    const head = new TextEncoder().encode("<html><head><title>");
    const tail = new TextEncoder().encode(`</title></head><body><article><p>${"abc ".repeat(150)}</p></article></body></html>`);
    const body = new Uint8Array([...head, 0xc7, 0xd1, 0xb1, 0xdb, ...tail]);
    const d = deps(() => new Response(body, { headers: { "content-type": "text/html; charset=euc-kr" } }));
    expect((await convertUrl("https://example.com/a", d)).title).toBe("한글");
  });
});

describe("convertUrl 오류", () => {
  test("형식이 잘못되면 invalid", async () => {
    expect(await code(convertUrl("nope", deps(() => html(page()))))).toBe("invalid");
  });
  test("http/https가 아니면 protocol", async () => {
    expect(await code(convertUrl("ftp://a.com", deps(() => html(page()))))).toBe("protocol");
  });
  test("내부망 주소는 private이며 fetch를 호출하지 않는다", async () => {
    const d = deps(() => html(page()));
    expect(await code(convertUrl("http://localhost:3000", d))).toBe("private");
    expect(await code(convertUrl("http://10.0.0.1", d))).toBe("private");
    expect(d.fetch).not.toHaveBeenCalled();
  });
  test("도메인이 사설 IP로 풀리면 private", async () => {
    const d = { ...deps(() => html(page())), lookup: async () => ["10.1.2.3"] };
    expect(await code(convertUrl("https://evil.example.com", d))).toBe("private");
  });
  test("리다이렉트가 사설 주소로 가면 private", async () => {
    const d = deps(() => new Response(null, { status: 302, headers: { location: "http://127.0.0.1/admin" } }));
    expect(await code(convertUrl("https://example.com/a", d))).toBe("private");
  });
  test("리다이렉트가 끝없이 이어지면 fetch_failed", async () => {
    const d = deps(() => new Response(null, { status: 302, headers: { location: "/loop" } }));
    expect(await code(convertUrl("https://example.com/a", d))).toBe("fetch_failed");
  });
  test("404는 fetch_failed", async () => {
    const d = deps(() => html("nf", { status: 404 }));
    expect(await code(convertUrl("https://example.com/a", d))).toBe("fetch_failed");
  });
  test("접속 실패는 fetch_failed", async () => {
    const d = deps(() => {
      throw new TypeError("fetch failed");
    });
    expect(await code(convertUrl("https://example.com/a", d))).toBe("fetch_failed");
  });
  test("시간 초과는 timeout", async () => {
    const d = deps(() => {
      throw new DOMException("timed out", "TimeoutError");
    });
    expect(await code(convertUrl("https://example.com/a", d))).toBe("timeout");
  });
  test("HTML이 아니면 not_html", async () => {
    const d = deps(() => new Response("{}", { headers: { "content-type": "application/json" } }));
    expect(await code(convertUrl("https://example.com/a", d))).toBe("not_html");
  });
  test("응답이 크기 상한을 넘으면 too_large", async () => {
    const d = deps(() => html("a".repeat(200)));
    expect(await code(convertUrl("https://example.com/a", { ...d, maxBytes: 100 }))).toBe("too_large");
  });
  test("추출된 본문이 비면 empty", async () => {
    const d = deps(() => html(page("<div></div>")));
    expect(await code(convertUrl("https://example.com/a", d))).toBe("empty");
  });
});
