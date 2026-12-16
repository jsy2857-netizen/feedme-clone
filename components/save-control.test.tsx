import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { SaveControl } from "@/components/save-control";
import { createFakeSupabase } from "@/lib/testing/fake-supabase";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));
import { toast } from "sonner";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
  usePathname: () => "/",
}));

let fake = createFakeSupabase();
vi.mock("@/lib/supabase/client", () => ({ createClient: () => fake.client }));

const article = {
  title: "코드 리뷰",
  author: "김도현",
  source: "https://example.com/a",
  markdown: "본문",
};
const saved = { id: "id-9", created_at: "2026-12-16T00:00:00Z", ...article };

beforeEach(() => {
  fake = createFakeSupabase({ signedIn: true });
});
afterEach(() => vi.clearAllMocks());

test("로그인한 상태에서 저장을 누르면 저장됨과 저장한 글 링크로 바뀐다", async () => {
  const user = userEvent.setup();
  render(<SaveControl article={article} />);
  await user.click(await screen.findByRole("button", { name: "저장" }));

  expect(await screen.findByText("저장됨")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "저장" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "저장한 글 보기" })).toHaveAttribute("href", "/saved/id-1");
  expect(fake.state.rows).toHaveLength(1);
});

test("이미 저장한 URL을 변환하면 처음부터 저장됨과 링크가 보인다", async () => {
  fake = createFakeSupabase({ signedIn: true, rows: [saved] });
  render(<SaveControl article={article} />);

  expect(await screen.findByText("저장됨")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "저장한 글 보기" })).toHaveAttribute("href", "/saved/id-9");
  expect(screen.queryByRole("button", { name: "저장" })).not.toBeInTheDocument();
});

test("저장 요청이 겹쳐 중복으로 거절돼도 이미 저장된 글로 보여 준다", async () => {
  const user = userEvent.setup();
  render(<SaveControl article={article} />);
  const button = await screen.findByRole("button", { name: "저장" });
  // 다른 탭에서 그사이 같은 글이 저장됐다.
  fake.state.rows.push(saved);
  await user.click(button);

  expect(await screen.findByText("저장됨")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "저장한 글 보기" })).toHaveAttribute("href", "/saved/id-9");
  expect(fake.state.rows).toHaveLength(1);
});

test("저장한 글 안에서 연타해도 요청은 한 번만 간다", async () => {
  const user = userEvent.setup();
  render(<SaveControl article={article} />);
  const button = await screen.findByRole("button", { name: "저장" });
  await user.dblClick(button);

  expect(await screen.findByText("저장됨")).toBeInTheDocument();
  expect(fake.state.rows).toHaveLength(1);
});

test("저장이 실패하면 알리고 저장 버튼을 그대로 둔다", async () => {
  fake = createFakeSupabase({ signedIn: true, failInsert: true });
  const user = userEvent.setup();
  render(<SaveControl article={article} />);
  await user.click(await screen.findByRole("button", { name: "저장" }));

  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("저장하지 못했습니다", expect.anything()));
  expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
  expect(screen.queryByText("저장됨")).not.toBeInTheDocument();
});

test("로그아웃 상태에서 저장을 누르면 로그인 화면으로 보내고 저장하지 않는다", async () => {
  fake = createFakeSupabase({ signedIn: false });
  const user = userEvent.setup();
  render(<SaveControl article={article} />);
  await user.click(await screen.findByRole("button", { name: "저장" }));

  expect(push).toHaveBeenCalledWith("/auth/login?next=%2F");
  expect(fake.state.rows).toHaveLength(0);
});

test("저장 여부를 확인하지 못해도 저장 버튼은 쓸 수 있다", async () => {
  fake = createFakeSupabase({ signedIn: true, failFind: true });
  const user = userEvent.setup();
  render(<SaveControl article={article} />);
  await user.click(await screen.findByRole("button", { name: "저장" }));

  expect(await screen.findByText("저장됨")).toBeInTheDocument();
});

test("저장됨으로 보이던 중 로그아웃하면 저장 버튼으로 돌아가 로그인으로 안내한다", async () => {
  fake = createFakeSupabase({ signedIn: true, rows: [saved] });
  const user = userEvent.setup();
  render(<SaveControl article={article} />);
  expect(await screen.findByText("저장됨")).toBeInTheDocument();

  act(() => fake.emitAuth("SIGNED_OUT"));

  expect(screen.queryByText("저장됨")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "저장" }));
  expect(push).toHaveBeenCalledWith("/auth/login?next=%2F");
});
