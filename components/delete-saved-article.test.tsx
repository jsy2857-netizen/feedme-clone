import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { DeleteSavedArticle } from "@/components/delete-saved-article";
import { createFakeSupabase, type Row } from "@/lib/testing/fake-supabase";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));
import { toast } from "sonner";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

let fake = createFakeSupabase();
vi.mock("@/lib/supabase/client", () => ({ createClient: () => fake.client }));

const row: Row = {
  id: "id-9",
  source: "https://example.com/a",
  title: "코드 리뷰",
  author: "",
  markdown: "본문",
  created_at: "2026-12-16T00:00:00Z",
};

beforeEach(() => {
  fake = createFakeSupabase({ signedIn: true, rows: [row] });
});
afterEach(() => vi.clearAllMocks());

test("삭제를 누르면 되돌릴 수 없다는 확인을 먼저 보여 주고 아직 지우지 않는다", async () => {
  const user = userEvent.setup();
  render(<DeleteSavedArticle id="id-9" />);
  await user.click(screen.getByRole("button", { name: "삭제" }));

  const dialog = await screen.findByRole("alertdialog");
  expect(dialog).toHaveTextContent("되돌릴 수 없습니다");
  expect(fake.state.rows).toHaveLength(1);
});

test("확인에서 취소하면 저장한 글이 그대로 남는다", async () => {
  const user = userEvent.setup();
  render(<DeleteSavedArticle id="id-9" />);
  await user.click(screen.getByRole("button", { name: "삭제" }));
  await user.click(await screen.findByRole("button", { name: "취소" }));

  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(fake.state.rows).toHaveLength(1);
  expect(push).not.toHaveBeenCalled();
});

test("확인하면 지우고 저장 목록으로 돌아간다", async () => {
  const user = userEvent.setup();
  render(<DeleteSavedArticle id="id-9" />);
  await user.click(screen.getByRole("button", { name: "삭제" }));
  await user.click(await screen.findByRole("button", { name: "삭제하기" }));

  await waitFor(() => expect(push).toHaveBeenCalledWith("/saved"));
  expect(fake.state.rows).toHaveLength(0);
  expect(refresh).toHaveBeenCalled();
});

test("삭제가 실패하면 알리고 글은 그대로이며 목록으로 이동하지 않는다", async () => {
  fake = createFakeSupabase({ signedIn: true, rows: [row], failDelete: true });
  const user = userEvent.setup();
  render(<DeleteSavedArticle id="id-9" />);
  await user.click(screen.getByRole("button", { name: "삭제" }));
  await user.click(await screen.findByRole("button", { name: "삭제하기" }));

  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("삭제하지 못했습니다", expect.anything()));
  expect(fake.state.rows).toHaveLength(1);
  expect(push).not.toHaveBeenCalled();
});
