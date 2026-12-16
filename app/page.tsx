import { Converter } from "@/components/converter";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[0.9375rem] font-semibold">
          <span className="grid size-7 place-items-center rounded-md bg-primary font-mono text-xs text-primary-foreground">
            md
          </span>
          URL to Markdown
        </div>
        <ThemeToggle />
      </header>
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          웹 페이지를 Markdown으로
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          URL을 붙여넣으면 본문만 뽑아 Markdown으로 바꿔 드립니다. 바로 ChatGPT나 Claude로 넘길 수 있습니다.
        </p>
      </div>
      <Converter />
    </main>
  );
}
