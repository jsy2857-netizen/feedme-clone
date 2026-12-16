import { describe, expect, test } from "vitest";

import { checkUrl, isPrivateIp } from "@/lib/url-guard";

describe("checkUrl", () => {
  test("공개 https 주소는 통과한다", () => {
    const r = checkUrl("https://ko.wikipedia.org/wiki/마크다운");
    expect(r.ok).toBe(true);
  });

  test("URL 형식이 아니면 invalid", () => {
    expect(checkUrl("not a url")).toEqual({ ok: false, problem: "invalid" });
    expect(checkUrl("")).toEqual({ ok: false, problem: "invalid" });
  });

  test("http/https가 아니면 protocol", () => {
    expect(checkUrl("ftp://example.com/a")).toEqual({ ok: false, problem: "protocol" });
    expect(checkUrl("file:///etc/passwd")).toEqual({ ok: false, problem: "protocol" });
  });

  test.each([
    "http://localhost:3000",
    "http://foo.localhost",
    "http://127.0.0.1",
    "http://10.0.0.5/x",
    "http://192.168.1.1",
    "http://172.16.0.1",
    "http://169.254.169.254/latest/meta-data",
    "http://0.0.0.0",
    "http://[::1]/",
    "http://[fd00::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://2130706433/", // 10진수 표기 127.0.0.1은 URL 파서가 정규화한다
    "http://printer.local/",
  ])("내부망 주소 %s 는 private", (u) => {
    expect(checkUrl(u)).toEqual({ ok: false, problem: "private" });
  });

  test("172.32.x 는 사설 대역이 아니다", () => {
    expect(checkUrl("http://172.32.0.1").ok).toBe(true);
  });
});

describe("isPrivateIp", () => {
  test("공개 IP는 false", () => {
    expect(isPrivateIp("93.184.216.34")).toBe(false);
    expect(isPrivateIp("2606:2800:220:1:248:1893:25c8:1946")).toBe(false);
  });
});
