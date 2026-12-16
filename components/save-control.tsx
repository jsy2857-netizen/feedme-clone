"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BookmarkCheckIcon, BookmarkIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import type { Article } from "@/lib/handoff";
import { findSavedId, saveArticle, savedArticlePath } from "@/lib/saved-articles";
import { createClient } from "@/lib/supabase/client";

type State =
  | { kind: "checking" }
  | { kind: "signed-out" }
  | { kind: "unsaved" }
  | { kind: "saving" }
  | { kind: "saved"; id: string };

/** 변환 결과를 내 저장 목록에 남기는 버튼. 내보내기 패널 안에 들어간다. */
export function SaveControl({ article }: { article: Article }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<State>({ kind: "checking" });
  const inFlight = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      const supabase = createClient();
      const { data } = await supabase.auth.getClaims();
      if (cancelled) return;
      if (!data?.claims) return setState({ kind: "signed-out" });
      // 저장 여부를 확인하지 못해도 저장 버튼은 쓸 수 있어야 한다. 중복은 DB가 막는다.
      const id = await findSavedId(supabase, article.source).catch(() => null);
      if (!cancelled) setState(id ? { kind: "saved", id } : { kind: "unsaved" });
    }
    void check();
    // 화면에 변환 결과를 둔 채 로그아웃하면 저장됨 표시가 남지 않게 한다.
    const { data: listener } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setState({ kind: "signed-out" });
    });
    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [article.source]);

  async function save() {
    if (inFlight.current) return;
    inFlight.current = true;
    setState({ kind: "saving" });
    try {
      const id = await saveArticle(createClient(), article);
      setState({ kind: "saved", id });
      toast.success("저장했습니다");
    } catch {
      setState({ kind: "unsaved" });
      toast.error("저장하지 못했습니다", { description: "잠시 후 다시 시도해 주세요." });
    } finally {
      inFlight.current = false;
    }
  }

  function goLogin() {
    const here = pathname + window.location.search;
    router.push(`/auth/login?next=${encodeURIComponent(here)}`);
  }

  if (state.kind === "saved") {
    return (
      <div className="flex flex-col gap-2">
        <Button variant="secondary" size="sm" disabled>
          <BookmarkCheckIcon data-icon="inline-start" />
          저장됨
        </Button>
        <Link
          href={savedArticlePath(state.id)}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          저장한 글 보기
        </Link>
      </div>
    );
  }

  const busy = state.kind === "checking" || state.kind === "saving";
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={state.kind === "signed-out" ? goLogin : save}
    >
      {state.kind === "saving" ? (
        <Loader2Icon data-icon="inline-start" className="animate-spin" />
      ) : (
        <BookmarkIcon data-icon="inline-start" />
      )}
      저장
    </Button>
  );
}
