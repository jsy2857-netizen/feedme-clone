import { Converter } from "@/components/converter";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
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
