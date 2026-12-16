"use client";

import { useRef, useState } from "react";
import { CircleAlertIcon, Loader2Icon, XIcon } from "lucide-react";

import { ExportPanel } from "@/components/export-panel";
import { MarkdownView } from "@/components/markdown-view";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { Article } from "@/lib/handoff";
import { isFieldError } from "@/lib/error-messages";
import type { ConvertErrorCode } from "@/lib/convert-types";

const EXAMPLES = [
  { label: "예시: 위키백과 문서", url: "https://ko.wikipedia.org/wiki/마크다운" },
  { label: "예시: React 문서", url: "https://react.dev/learn" },
];

type ErrorState = { code: ConvertErrorCode | "network"; title: string; description: string };

const NETWORK_ERROR: ErrorState = {
  code: "network",
  title: "서버와 연결하지 못했습니다",
  description: "네트워크 상태를 확인하고 다시 시도해 주세요.",
};

export function Converter() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [article, setArticle] = useState<Article | null>(null);
  const [error, setError] = useState<ErrorState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);
  const inFlight = useRef(false);

  const fieldError = error && error.code !== "network" && isFieldError(error.code) ? error : null;
  const cardError = error && !fieldError ? error : null;

  async function convert(target: string) {
    if (inFlight.current) return;
    const value = target.trim();
    if (!value) {
      setError({ code: "invalid", title: "변환할 URL을 입력해 주세요.", description: "" });
      inputRef.current?.focus();
      return;
    }
    inFlight.current = true;
    const id = ++requestId.current;
    setBusy(true);
    setError(null);
    setArticle(null);
    setSelected(null);
    setCustom("");
    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: value }),
      });
      const data = await res.json();
      if (id !== requestId.current) return; // 그사이 지우기를 눌렀다.
      if (!res.ok) setError(data.error ?? NETWORK_ERROR);
      else setArticle(data);
    } catch {
      if (id === requestId.current) setError(NETWORK_ERROR);
    } finally {
      if (id === requestId.current) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }

  function reset() {
    requestId.current++; // 진행 중이던 요청의 결과는 버린다.
    inFlight.current = false;
    setBusy(false);
    setUrl("");
    setArticle(null);
    setError(null);
    setSelected(null);
    setCustom("");
    inputRef.current?.focus();
  }

  const showClear = url !== "" || article !== null || error !== null || busy;

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-1.5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void convert(url);
        }}
      >
        <label htmlFor="url" className="sr-only">
          웹 페이지 URL
        </label>
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Input
              id="url"
              ref={inputRef}
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://example.com/article"
              className="h-10 pr-10"
              value={url}
              readOnly={busy}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? "url-msg" : undefined}
              onChange={(e) => {
                setUrl(e.target.value);
                if (fieldError) setError(null);
              }}
            />
            {showClear && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="지우기"
                className="absolute top-1 right-1 text-muted-foreground"
                onClick={reset}
              >
                <XIcon />
              </Button>
            )}
          </div>
          <Button type="submit" size="lg" disabled={busy}>
            {busy && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
            {busy ? "변환 중" : "변환"}
          </Button>
        </div>
        {fieldError && (
          <p id="url-msg" className="text-[0.8125rem] text-destructive">
            {fieldError.title}
            {fieldError.description && ` ${fieldError.description}`}
          </p>
        )}
      </form>

      {busy && (
        <Card className="gap-3 p-5" aria-live="polite">
          <span className="sr-only">변환 중입니다</span>
          <Skeleton className="h-6 w-3/5" />
          <Skeleton className="h-3.5 w-3/10" />
          <Skeleton className="mt-3 h-3.5 w-full" />
          <Skeleton className="h-3.5 w-11/12" />
          <Skeleton className="h-3.5 w-4/5" />
        </Card>
      )}

      {cardError && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{cardError.title}</AlertTitle>
          <AlertDescription>{cardError.description}</AlertDescription>
        </Alert>
      )}

      {!busy && !article && !error && (
        <div className="rounded-lg border border-dashed px-5 py-10 text-center text-sm text-muted-foreground">
          <strong className="mb-1 block font-medium text-foreground">
            아직 변환한 페이지가 없습니다
          </strong>
          기사, 블로그 글, 문서 페이지 URL을 붙여넣어 보세요.
          <div className="mt-4 flex flex-wrap justify-center gap-1.5">
            {EXAMPLES.map((ex) => (
              <Button
                key={ex.url}
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => {
                  setUrl(ex.url);
                  void convert(ex.url);
                }}
              >
                {ex.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {article && !busy && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <ExportPanel
            article={article}
            selected={selected}
            custom={custom}
            onSelect={setSelected}
            onCustomChange={setCustom}
          />
          <article className="min-w-0 lg:order-first">
            <Card className="gap-0 py-0">
              <CardHeader className="gap-1.5 border-b p-5">
                <h2 className="font-heading text-xl leading-snug font-semibold wrap-anywhere">
                  {article.title || "(제목 없음)"}
                </h2>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[0.8125rem] text-muted-foreground">
                  {article.author && <span>{article.author}</span>}
                  <a
                    href={article.source}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="wrap-anywhere underline-offset-4 hover:underline"
                  >
                    {new URL(article.source).hostname}
                  </a>
                </div>
              </CardHeader>
              <div className="px-5 pb-5">
                <MarkdownView>{article.markdown}</MarkdownView>
              </div>
            </Card>
          </article>
        </div>
      )}
    </div>
  );
}
