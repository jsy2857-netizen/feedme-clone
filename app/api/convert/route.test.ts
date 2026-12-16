// @vitest-environment node
import { expect, test, vi } from "vitest";

import { ConvertError } from "@/lib/convert";

let impl: () => Promise<unknown> = async () => undefined;
vi.mock("@/lib/convert", async (orig) => ({
  ...(await orig<typeof import("@/lib/convert")>()),
  convertUrl: () => impl(),
}));

import { POST } from "@/app/api/convert/route";

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/convert", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));


test("성공하면 변환 결과를 200으로 돌려준다", async () => {
  const data = { title: "T", author: "", source: "https://a.com/", markdown: "x" };
  impl = async () => data;
  const res = await post({ url: "https://a.com" });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual(data);
});

test.each([
  ["invalid", 400],
  ["protocol", 400],
  ["private", 400],
  ["fetch_failed", 502],
  ["timeout", 504],
  ["not_html", 422],
  ["too_large", 422],
  ["empty", 422],
] as const)("%s 오류는 %i와 한국어 메시지로 돌려준다", async (code, status) => {
  impl = async () => { throw new ConvertError(code); };
  const res = await post({ url: "https://a.com" });
  expect(res.status).toBe(status);
  const json = await res.json();
  expect(json.error.code).toBe(code);
  expect(json.error.title).toMatch(/[가-힣]/);
  expect(json.error.description).toMatch(/[가-힣]/);
});

test("본문이 JSON이 아니거나 url이 없으면 invalid 400", async () => {
  impl = async () => { throw new Error("호출되면 안 됩니다"); };
  expect((await post("not json")).status).toBe(400);
  expect((await post({})).status).toBe(400);
});

test("예상 못한 예외도 깨지지 않고 502로 응답한다", async () => {
  impl = async () => { throw new Error("boom"); };
  const res = await post({ url: "https://a.com" });
  expect(res.status).toBe(502);
  expect((await res.json()).error.code).toBe("fetch_failed");
});
