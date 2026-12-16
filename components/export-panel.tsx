"use client";

import type { ReactNode } from "react";
import {
  ArrowUpRightIcon,
  ClipboardCopyIcon,
  DownloadIcon,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  type Article,
  type Target,
  buildPayload,
  buildPreview,
  downloadFileName,
  planHandoff,
  targetName,
} from "@/lib/handoff";

export const CUSTOM = "__custom";
const PRESETS = ["요약해줘", "한국어로 번역해줘", "쉽게 설명해줘"];

export function promptText(selected: string | null, custom: string): string {
  if (selected === CUSTOM) return custom.trim();
  return selected ?? "";
}

type Props = {
  article: Article;
  selected: string | null;
  custom: string;
  onSelect: (value: string | null) => void;
  onCustomChange: (value: string) => void;
  /** 패널 맨 아래에 붙는 보관 영역(저장, 삭제). 위쪽 구성과 순서는 그대로 둔다. */
  children?: ReactNode;
};

export function ExportPanel({ article, selected, custom, onSelect, onCustomChange, children }: Props) {
  const prompt = promptText(selected, custom);

  async function copy() {
    try {
      await navigator.clipboard.writeText(article.markdown);
      toast.success("Markdown을 복사했습니다");
    } catch {
      toast.error("복사하지 못했습니다", { description: "브라우저의 클립보드 권한을 확인해 주세요." });
    }
  }

  function download() {
    const a = document.createElement("a");
    const href = URL.createObjectURL(new Blob([article.markdown], { type: "text/markdown" }));
    a.href = href;
    a.download = downloadFileName(article.title);
    a.click();
    URL.revokeObjectURL(href);
    toast.success("다운로드했습니다", { description: a.download });
  }

  // 클립보드 쓰기와 새 탭 열기는 클릭 핸들러 안에서 동기적으로 시작해야 브라우저가 허용한다.
  function openIn(target: Target) {
    const name = targetName(target);
    const plan = planHandoff(target, buildPayload(article, prompt));
    if (plan.kind === "link") {
      window.open(plan.url, "_blank", "noopener");
      toast.success(`${name}를 새 탭에서 엽니다`, {
        description: "프롬프트와 본문이 입력된 상태로 열립니다.",
      });
      return;
    }
    const written = Promise.resolve().then(() => navigator.clipboard.writeText(plan.text));
    window.open(plan.url, "_blank", "noopener");
    written.then(
      () =>
        toast.success(`전체 내용을 복사하고 ${name}를 열었습니다`, {
          description: "글이 길어 링크에 담을 수 없습니다. 새 탭의 입력창에 붙여넣기(Ctrl+V) 하세요.",
        }),
      () =>
        toast.error("클립보드에 복사하지 못했습니다", {
          description: `${name}는 열었지만 내용은 담기지 않았습니다. '복사하기'로 직접 복사해 붙여넣어 주세요.`,
        }),
    );
  }

  return (
    <Card className="gap-0 py-0 lg:sticky lg:top-6">
      <section className="flex flex-col gap-2.5 p-4">
        <h3 className="text-xs font-medium text-muted-foreground">Markdown 내보내기</h3>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={copy}>
            <ClipboardCopyIcon data-icon="inline-start" />
            복사하기
          </Button>
          <Button variant="outline" size="sm" className="flex-1" onClick={download}>
            <DownloadIcon data-icon="inline-start" />
            .md 다운로드
          </Button>
        </div>
      </section>
      <section className="flex flex-col gap-2.5 border-t p-4">
        <h3 className="text-xs font-medium text-muted-foreground">AI에게 보내기</h3>
        <ToggleGroup
          aria-label="프롬프트"
          variant="outline"
          size="sm"
          spacing={1.5}
          className="flex-wrap"
          value={selected ? [selected] : []}
          onValueChange={(values) => onSelect(values[0] ?? null)}
        >
          {PRESETS.map((p) => (
            <ToggleGroupItem key={p} value={p} className="rounded-full">
              {p}
            </ToggleGroupItem>
          ))}
          <ToggleGroupItem value={CUSTOM} className="rounded-full">
            직접 입력
          </ToggleGroupItem>
        </ToggleGroup>
        {selected === CUSTOM && (
          <Input
            aria-label="직접 입력할 프롬프트"
            placeholder="예: 핵심 주장 3개만 뽑아줘"
            value={custom}
            onChange={(e) => onCustomChange(e.target.value)}
            autoFocus
          />
        )}
        <pre
          aria-label="보낼 내용 미리보기"
          className="max-h-20 overflow-hidden rounded-md bg-muted px-2.5 py-2 font-mono text-xs wrap-anywhere whitespace-pre-wrap text-muted-foreground"
        >
          {buildPreview(article, prompt)}
        </pre>
        <div className="flex gap-2 lg:flex-col">
          <Button size="sm" className="flex-1 lg:flex-none" onClick={() => openIn("chatgpt")}>
            ChatGPT로 열기
            <ArrowUpRightIcon data-icon="inline-end" />
          </Button>
          <Button size="sm" className="flex-1 lg:flex-none" onClick={() => openIn("claude")}>
            Claude로 열기
            <ArrowUpRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </section>
      {children}
    </Card>
  );
}

export function ExportPanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 border-t p-4">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}
