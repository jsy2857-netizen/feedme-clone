import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { Converter } from "@/components/converter";
import { LINK_LIMIT } from "@/lib/handoff";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));
import { toast } from "sonner";

// 저장 컨트롤은 로그아웃 상태로 두고, 이 파일은 변환과 내보내기만 검증한다.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getClaims: async () => ({ data: null, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  }),
}));

const short = {
  title: "코드 리뷰",
  author: "김도현",
  source: "https://example.com/a",
  markdown: "리뷰는 **왜**를 먼저 묻습니다.\n\n## 소제목\n\n- 항목 하나",
};

function mockApi(body: unknown, status = 200) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

let writeText: ReturnType<typeof vi.fn>;

// userEvent.setup()이 navigator.clipboard를 자체 스텁으로 바꾸므로, 그 뒤에 감시를 건다.
function setup() {
  const user = userEvent.setup();
  writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined) as unknown as ReturnType<typeof vi.fn>;
  return user;
}
let open: ReturnType<typeof vi.fn>;

beforeEach(() => {
  open = vi.fn();
  vi.stubGlobal("open", open);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function convert(user: ReturnType<typeof setup>, url = "https://example.com/a") {
  await user.type(screen.getByRole("textbox", { name: "웹 페이지 URL" }), url);
  await user.click(screen.getByRole("button", { name: "변환" }));
}

test("처음에는 빈 상태와 예시 링크를 보여 준다", () => {
  render(<Converter />);
  expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: /^예시:/ }).length).toBeGreaterThan(0);
});

test("변환하면 제목, 저자, 렌더링된 Markdown을 보여 준다", async () => {
  const user = setup();
  mockApi(short);
  render(<Converter />);
  await convert(user);

  expect(await screen.findByRole("heading", { level: 2, name: "코드 리뷰" })).toBeInTheDocument();
  expect(screen.getByText("김도현")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "소제목" })).toBeInTheDocument();
  expect(screen.getByText("왜").tagName).toBe("STRONG");
});

test("저자가 없으면 저자 자리를 비우고 제목만 보여 준다", async () => {
  const user = setup();
  mockApi({ ...short, author: "" });
  render(<Converter />);
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  expect(screen.queryByText("김도현")).not.toBeInTheDocument();
});

test("예시 링크를 누르면 바로 변환한다", async () => {
  const user = setup();
  const api = mockApi(short);
  render(<Converter />);
  await user.click(screen.getAllByRole("button", { name: /^예시:/ })[0]);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  expect(api).toHaveBeenCalledTimes(1);
});

test("변환 중에는 로딩 상태가 보이고 중복 요청이 막힌다", async () => {
  const user = setup();
  let release!: (r: Response) => void;
  const api = vi.fn(() => new Promise<Response>((res) => (release = res)));
  vi.stubGlobal("fetch", api);
  render(<Converter />);
  await convert(user);

  const busy = screen.getByRole("button", { name: "변환 중" });
  expect(busy).toBeDisabled();
  expect(screen.getByText("변환 중입니다")).toBeInTheDocument();
  await user.click(busy);
  await user.type(screen.getByRole("textbox", { name: "웹 페이지 URL" }), "{Enter}");
  expect(api).toHaveBeenCalledTimes(1);

  await act(async () => release(new Response(JSON.stringify(short))));
  await screen.findByRole("heading", { name: "코드 리뷰" });
});

test("복사하기는 화면의 Markdown 원문을 클립보드에 쓴다", async () => {
  const user = setup();
  mockApi(short);
  render(<Converter />);
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  await user.click(screen.getByRole("button", { name: "복사하기" }));
  expect(writeText).toHaveBeenCalledWith(short.markdown);
});

test(".md 다운로드는 원문을 제목 기반 파일명으로 내려받는다", async () => {
  const user = setup();
  mockApi(short);
  let blob: Blob | undefined;
  URL.createObjectURL = vi.fn((b: Blob) => ((blob = b), "blob:x"));
  URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    expect(this.download).toBe("코드-리뷰.md");
  });
  render(<Converter />);
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  await user.click(screen.getByRole("button", { name: ".md 다운로드" }));
  expect(click).toHaveBeenCalled();
  expect(await blob!.text()).toBe(short.markdown);
});

test("프롬프트를 고르지 않으면 본문만 ?q= 링크로 열린다", async () => {
  const user = setup();
  mockApi(short);
  render(<Converter />);
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  expect(screen.getByText(/본문만 보냅니다/)).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: /ChatGPT로 열기/ }));
  const url = open.mock.calls[0][0] as string;
  expect(url.startsWith("https://chatgpt.com/?q=")).toBe(true);
  const text = decodeURIComponent(url.split("?q=")[1]);
  expect(text.startsWith("# 코드 리뷰")).toBe(true);
  expect(text.endsWith(short.markdown)).toBe(true);
  expect(writeText).not.toHaveBeenCalled();
});

test("프리셋을 고르면 프롬프트가 본문 앞에 붙고 Claude 주소로 열린다", async () => {
  const user = setup();
  mockApi(short);
  render(<Converter />);
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  await user.click(screen.getByRole("button", { name: "요약해줘" }));
  await user.click(screen.getByRole("button", { name: /Claude로 열기/ }));
  const url = open.mock.calls[0][0] as string;
  expect(url.startsWith("https://claude.ai/new?q=")).toBe(true);
  expect(decodeURIComponent(url.split("?q=")[1]).startsWith("요약해줘\n\n---\n\n# 코드 리뷰")).toBe(true);
});

test("직접 입력을 고르면 입력창이 나타나고 그 내용이 전달된다", async () => {
  const user = setup();
  mockApi(short);
  render(<Converter />);
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  expect(screen.queryByRole("textbox", { name: "직접 입력할 프롬프트" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "직접 입력" }));
  await user.type(screen.getByRole("textbox", { name: "직접 입력할 프롬프트" }), "핵심만 뽑아줘");
  await user.click(screen.getByRole("button", { name: /ChatGPT로 열기/ }));
  const url = open.mock.calls[0][0] as string;
  expect(decodeURIComponent(url.split("?q=")[1]).startsWith("핵심만 뽑아줘\n\n---\n\n")).toBe(true);
});

test("긴 글은 전체를 클립보드에 복사하고 빈 채팅을 열며 안내한다", async () => {
  const user = setup();
  const long = { ...short, markdown: "가나다라마바사 ".repeat(1500) };
  mockApi(long);
  render(<Converter />);
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  await user.click(screen.getByRole("button", { name: "요약해줘" }));
  await user.click(screen.getByRole("button", { name: /Claude로 열기/ }));

  expect(open).toHaveBeenCalledWith("https://claude.ai/new", "_blank", "noopener");
  const copied = writeText.mock.calls[0][0] as string;
  expect(copied.startsWith("요약해줘\n\n---\n\n# 코드 리뷰")).toBe(true);
  expect(copied.endsWith(long.markdown)).toBe(true);
  expect(copied.length + "https://claude.ai/new?q=".length).toBeGreaterThan(LINK_LIMIT / 3);
  await waitFor(() => expect(toast.success).toHaveBeenCalled());
  expect(JSON.stringify(vi.mocked(toast.success).mock.calls)).toContain("붙여넣기");
});

test("클립보드 쓰기가 실패하면 안내 오류를 보여 준다", async () => {
  const user = setup();
  mockApi({ ...short, markdown: "가나다라마바사 ".repeat(1500) });
  writeText.mockRejectedValue(new Error("denied"));
  render(<Converter />);
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  await user.click(screen.getByRole("button", { name: /Claude로 열기/ }));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
});

test("지우기는 입력, 결과, 프롬프트 선택, 직접 입력을 모두 초기화한다", async () => {
  const user = setup();
  mockApi(short);
  render(<Converter />);
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  await user.click(screen.getByRole("button", { name: "직접 입력" }));
  await user.type(screen.getByRole("textbox", { name: "직접 입력할 프롬프트" }), "메모");

  await user.click(screen.getByRole("button", { name: "지우기" }));

  expect(screen.getByRole("textbox", { name: "웹 페이지 URL" })).toHaveValue("");
  expect(screen.queryByRole("heading", { name: "코드 리뷰" })).not.toBeInTheDocument();
  expect(screen.getByText("아직 변환한 페이지가 없습니다")).toBeInTheDocument();

  // 다시 변환해도 이전 프롬프트 선택과 직접 입력은 남지 않는다.
  await convert(user);
  await screen.findByRole("heading", { name: "코드 리뷰" });
  expect(screen.getByRole("button", { name: "직접 입력" })).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByRole("textbox", { name: "직접 입력할 프롬프트" })).not.toBeInTheDocument();
  expect(screen.getByText(/본문만 보냅니다/)).toBeInTheDocument();
});

test("URL 형식 오류는 입력창 아래에 메시지로 나온다", async () => {
  const user = setup();
  mockApi({ error: { code: "invalid", title: "URL 형식이 올바르지 않습니다", description: "https://로 시작하는 주소를 넣어 주세요." } }, 400);
  render(<Converter />);
  await convert(user, "abc");
  const input = screen.getByRole("textbox", { name: "웹 페이지 URL" });
  expect(await screen.findByText(/URL 형식이 올바르지 않습니다/)).toBeInTheDocument();
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("button", { name: "변환" })).toBeEnabled();
});

test("가져오기 실패나 본문 없음은 알림 카드로 안내하고 화면이 멈추지 않는다", async () => {
  const user = setup();
  mockApi({ error: { code: "empty", title: "본문을 찾지 못했습니다", description: "로그인이 필요할 수 있습니다." } }, 422);
  render(<Converter />);
  await convert(user);
  const alert = await screen.findByRole("alert");
  expect(within(alert).getByText("본문을 찾지 못했습니다")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "변환" })).toBeEnabled();
});

test("네트워크 오류도 알림 카드로 안내한다", async () => {
  const user = setup();
  vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("network"); }));
  render(<Converter />);
  await convert(user);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});

test("빈 입력으로 변환하면 입력을 요청하고 서버를 부르지 않는다", async () => {
  const user = setup();
  const api = mockApi(short);
  render(<Converter />);
  await user.click(screen.getByRole("button", { name: "변환" }));
  expect(screen.getByText("변환할 URL을 입력해 주세요.")).toBeInTheDocument();
  expect(api).not.toHaveBeenCalled();
});
