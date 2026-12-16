import { expect, test } from "@playwright/test";

test("홈 화면이 열리고 URL 입력창과 빈 상태가 보인다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("URL to Markdown");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Markdown");
  await expect(page.getByRole("textbox", { name: "웹 페이지 URL" })).toBeVisible();
  await expect(page.getByText("아직 변환한 페이지가 없습니다")).toBeVisible();
});

test("내부망 주소를 넣으면 입력창 아래에 오류 메시지가 나온다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "웹 페이지 URL" }).fill("http://localhost:3000");
  await page.getByRole("button", { name: "변환", exact: true }).click();
  await expect(page.getByText("내부망 주소는 변환할 수 없습니다")).toBeVisible();
});
