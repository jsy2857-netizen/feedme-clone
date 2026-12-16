"use client";

import { useState, type ReactNode } from "react";

import { ExportPanel } from "@/components/export-panel";
import { MarkdownView } from "@/components/markdown-view";
import { Card, CardHeader } from "@/components/ui/card";
import type { Article } from "@/lib/handoff";

/**
 * 변환 화면과 저장한 글 화면이 함께 쓰는 글 보기. 내보내기 패널과 본문 배치,
 * 복사·다운로드·AI 보내기 동작이 두 화면에서 같도록 한 곳에 둔다.
 */
export function ArticleView({ article, children }: { article: Article; children?: ReactNode }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [custom, setCustom] = useState("");

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
      <ExportPanel
        article={article}
        selected={selected}
        custom={custom}
        onSelect={setSelected}
        onCustomChange={setCustom}
      >
        {children}
      </ExportPanel>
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
  );
}
