import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleAlertIcon, BookmarkIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { savedArticlePath } from "@/lib/saved-articles";
import { formatSavedAt, sourceHost } from "@/lib/saved-format";
import { createClient } from "@/lib/supabase/server";

export default async function SavedPage() {
  const supabase = await createClient();

  // Authorize from the server-verified identity, not from client state.
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/auth/login?next=%2Fsaved");

  // 목록은 본문(markdown) 없이 가볍게 가져온다.
  const { data: articles, error } = await supabase
    .from("saved_articles")
    .select("id, title, source, created_at")
    .order("created_at", { ascending: false });

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">저장 목록</h1>
        <p className="mt-1 text-sm text-muted-foreground">내가 저장한 글을 최신순으로 봅니다.</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>저장 목록을 불러오지 못했습니다</AlertTitle>
          <AlertDescription>잠시 후 새로고침해 주세요.</AlertDescription>
        </Alert>
      )}

      {!error && articles?.length === 0 && (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookmarkIcon />
            </EmptyMedia>
            <EmptyTitle>저장한 글이 없습니다</EmptyTitle>
            <EmptyDescription>
              변환한 페이지에서 &ldquo;저장&rdquo;을 누르면 여기에 모입니다.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link href="/" className={buttonVariants({ size: "sm" })}>
              URL 변환하러 가기
            </Link>
          </EmptyContent>
        </Empty>
      )}

      {articles && articles.length > 0 && (
        <ul className="flex flex-col gap-3">
          {articles.map((a) => (
            <li key={a.id}>
              <Link href={savedArticlePath(a.id)} className="block">
                <Card className="gap-1 p-4 transition-colors hover:bg-muted/50">
                  <h2 className="font-heading font-medium wrap-anywhere">
                    {a.title || "(제목 없음)"}
                  </h2>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[0.8125rem] text-muted-foreground">
                    <span className="wrap-anywhere">{sourceHost(a.source)}</span>
                    <time dateTime={a.created_at}>{formatSavedAt(a.created_at)}</time>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
