import { describe, expect, test } from "vitest";

import {
  LINK_LIMIT,
  buildPayload,
  buildPreview,
  downloadFileName,
  planHandoff,
} from "@/lib/handoff";

const article = {
  title: "코드 리뷰",
  author: "김도현",
  source: "https://example.com/a",
  markdown: "첫 문단입니다.\n\n## 소제목\n\n본문",
};

describe("buildPayload", () => {
  test("프롬프트가 없으면 본문만 보낸다", () => {
    const text = buildPayload(article, "");
    expect(text.startsWith("# 코드 리뷰")).toBe(true);
    expect(text).toContain("저자: 김도현");
    expect(text).toContain("출처: https://example.com/a");
    expect(text.endsWith(article.markdown)).toBe(true);
  });

  test("프롬프트는 본문 앞에 붙는다", () => {
    const text = buildPayload(article, "요약해줘");
    expect(text.startsWith("요약해줘\n\n---\n\n# 코드 리뷰")).toBe(true);
  });

  test("저자가 없으면 저자 줄을 넣지 않는다", () => {
    expect(buildPayload({ ...article, author: "" }, "")).not.toContain("저자:");
  });
});

describe("buildPreview", () => {
  test("프롬프트가 없으면 본문만 보낸다고 알린다", () => {
    expect(buildPreview(article, "")).toContain("본문만 보냅니다");
  });

  test("프롬프트와 본문 앞부분을 보여 준다", () => {
    const p = buildPreview(article, "요약해줘");
    expect(p).toContain("요약해줘");
    expect(p).toContain("# 코드 리뷰");
    expect(p).toContain("첫 문단입니다.");
  });
});

describe("planHandoff", () => {
  test("짧으면 ?q= 링크로 전체 텍스트를 담는다", () => {
    const plan = planHandoff("chatgpt", "안녕");
    expect(plan).toEqual({
      kind: "link",
      url: `https://chatgpt.com/?q=${encodeURIComponent("안녕")}`,
    });
    const claude = planHandoff("claude", "hi there");
    expect(claude).toEqual({
      kind: "link",
      url: `https://claude.ai/new?q=${encodeURIComponent("hi there")}`,
    });
  });

  test("링크가 임계값을 넘으면 클립보드 경로로 빈 채팅을 연다", () => {
    const text = "가".repeat(2000);
    const plan = planHandoff("claude", text);
    expect(plan).toEqual({ kind: "clipboard", url: "https://claude.ai/new", text });
  });

  test("임계값 경계: 링크 길이가 정확히 한계면 링크, 1자 넘으면 클립보드", () => {
    const base = "https://chatgpt.com/?q=";
    const fit = "a".repeat(LINK_LIMIT - base.length);
    expect(planHandoff("chatgpt", fit).kind).toBe("link");
    expect(planHandoff("chatgpt", fit + "a").kind).toBe("clipboard");
  });
});

describe("downloadFileName", () => {
  test("제목에서 파일명을 만든다", () => {
    expect(downloadFileName('a/b: "c" d')).toBe("ab-c-d.md");
  });
  test("제목이 비면 기본 이름", () => {
    expect(downloadFileName("")).toBe("page.md");
    expect(downloadFileName('///')).toBe("page.md");
  });
});
