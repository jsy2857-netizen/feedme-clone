"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={dark ? "라이트모드로 전환" : "다크모드로 전환"}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {/* 서버 렌더링 시점에는 테마를 모르므로 CSS로 아이콘을 갈라 깜빡임을 피한다. */}
      <MoonIcon className="dark:hidden" />
      <SunIcon className="hidden dark:block" />
    </Button>
  );
}
