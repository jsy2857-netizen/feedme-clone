"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { deleteSavedArticle } from "@/lib/saved-articles";
import { createClient } from "@/lib/supabase/client";

/** 저장한 글 삭제. 한 번 확인한 뒤 지우며, 지운 글은 되돌릴 수 없다. */
export function DeleteSavedArticle({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  async function remove() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await deleteSavedArticle(createClient(), id);
    } catch {
      setBusy(false);
      inFlight.current = false;
      setOpen(false);
      toast.error("삭제하지 못했습니다", { description: "저장한 글은 그대로 남아 있습니다. 잠시 후 다시 시도해 주세요." });
      return;
    }
    toast.success("삭제했습니다");
    router.push("/saved");
    router.refresh();
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <AlertDialogTrigger render={<Button variant="outline" size="sm" />}>
        <Trash2Icon data-icon="inline-start" />
        삭제
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>이 글을 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription>
            삭제하면 저장 목록에서 사라지고 되돌릴 수 없습니다. 같은 URL은 다시 변환해 저장할 수 있습니다.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>취소</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={busy} onClick={remove}>
            {busy && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
            삭제하기
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
