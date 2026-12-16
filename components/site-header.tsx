import Link from "next/link";

import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

export async function SiteHeader() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims);

  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 pt-6 sm:px-6">
      <Link
        href="/"
        aria-label="URL to Markdown"
        className="flex shrink-0 items-center gap-2 text-[0.9375rem] font-semibold"
      >
        <span className="grid size-7 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground">
          md
        </span>
        <span className="hidden sm:inline">URL to Markdown</span>
      </Link>
      <nav className="flex items-center gap-1">
        {isSignedIn ? (
          <>
            <Link href="/saved" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              저장 목록
            </Link>
            <Link href="/settings" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              설정
            </Link>
            <LogoutButton />
          </>
        ) : (
          <Link href="/auth/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            로그인
          </Link>
        )}
        <ThemeToggle />
      </nav>
    </header>
  );
}
