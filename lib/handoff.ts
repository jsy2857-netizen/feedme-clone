export type Article = {
  title: string;
  author: string;
  source: string;
  markdown: string;
};

export type Target = "chatgpt" | "claude";

/**
 * ?q= 링크 전체 길이(인코딩 후) 상한. 두 사이트의 실제 수용 한계는 확인하지
 * 못한 보수적 가정값이다. 넘으면 클립보드 경로로 전환한다.
 */
export const LINK_LIMIT = 6000;

const ENDPOINTS: Record<Target, { link: string; blank: string; name: string }> = {
  chatgpt: { link: "https://chatgpt.com/?q=", blank: "https://chatgpt.com/", name: "ChatGPT" },
  claude: { link: "https://claude.ai/new?q=", blank: "https://claude.ai/new", name: "Claude" },
};

export function targetName(target: Target): string {
  return ENDPOINTS[target].name;
}

function header(a: Article): string {
  return (
    `# ${a.title}\n\n` +
    (a.author ? `저자: ${a.author}\n` : "") +
    `출처: ${a.source}\n\n`
  );
}

/** LLM에 넘길 전체 텍스트. 프롬프트가 있으면 본문 앞에 붙인다. */
export function buildPayload(a: Article, prompt: string): string {
  const p = prompt.trim();
  return (p ? `${p}\n\n---\n\n` : "") + header(a) + a.markdown;
}

/** 열기 버튼 위에 보여 줄 짧은 미리보기. */
export function buildPreview(a: Article, prompt: string): string {
  const p = prompt.trim();
  const first = a.markdown.split("\n")[0].slice(0, 60);
  return (
    (p ? `${p}\n---\n` : "(프롬프트 없이 본문만 보냅니다)\n") +
    `# ${a.title}\n${first}…`
  );
}

export type HandoffPlan =
  | { kind: "link"; url: string }
  | { kind: "clipboard"; url: string; text: string };

/** 길이를 보고 링크 경로와 클립보드 경로 중 하나를 고른다. 어느 쪽도 텍스트를 자르지 않는다. */
export function planHandoff(target: Target, text: string): HandoffPlan {
  const { link, blank } = ENDPOINTS[target];
  const url = link + encodeURIComponent(text);
  if (url.length <= LINK_LIMIT) return { kind: "link", url };
  return { kind: "clipboard", url: blank, text };
}

export function downloadFileName(title: string): string {
  const base = title
    .replace(/[\\/:*?"<>|]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80);
  return `${base || "page"}.md`;
}
