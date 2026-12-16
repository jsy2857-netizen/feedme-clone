"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

export function ProfileForm({
  userId,
  email,
  displayName,
}: {
  userId: string;
  email: string;
  displayName: string;
}) {
  const [name, setName] = useState(displayName);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);
    setError(null);

    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: name })
      .eq("id", userId)
      .select("id");

    if (error) {
      setError(error.message);
    } else if (!data || data.length === 0) {
      setError("프로필을 저장하지 못했습니다.");
    } else {
      setMessage("저장했습니다.");
      router.refresh();
    }
    setIsSaving(false);
  };

  return (
    <form onSubmit={handleSave} className="flex flex-col gap-4">
      <div className="grid gap-2">
        <Label htmlFor="profile-email">이메일</Label>
        <Input id="profile-email" type="email" value={email} readOnly disabled />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="display-name">표시 이름</Label>
        <Input
          id="display-name"
          value={name}
          maxLength={50}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
      <Button type="submit" disabled={isSaving} className="self-start">
        {isSaving ? "저장 중..." : "저장"}
      </Button>
    </form>
  );
}
