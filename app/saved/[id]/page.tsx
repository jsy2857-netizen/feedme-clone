import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { ArticleView } from "@/components/article-view";
import { DeleteSavedArticle } from "@/components/delete-saved-article";
import { ExportPanelSection } from "@/components/export-panel";
import { buttonVariants } from "@/components/ui/button";
import { formatSavedAt } from "@/lib/saved-format";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SavedArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect(`/auth/login?next=${encodeURIComponent(`/saved/${id}`)}`);

  if (!UUID.test(id)) notFound();

  // RLS가 다른 사용자의 행을 가리므로 남의 id는 없는 글과 똑같이 보인다.
  const { data: row } = await supabase
    .from("saved_articles")
    .select("id, title, author, source, markdown, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!row) notFound();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-2">
        <Link
          href="/saved"
          className={buttonVariants({ variant: "ghost", size: "sm", className: "self-start" })}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          저장 목록
        </Link>
        <p className="text-sm text-muted-foreground">
          <time dateTime={row.created_at}>{formatSavedAt(row.created_at)}</time>에 저장한 글입니다.
          저장 시점의 내용이며 원문이 바뀌어도 따라가지 않습니다.
        </p>
      </div>
      <ArticleView article={row}>
        <ExportPanelSection title="저장한 글">
          <DeleteSavedArticle id={row.id} />
        </ExportPanelSection>
      </ArticleView>
    </main>
  );
}
