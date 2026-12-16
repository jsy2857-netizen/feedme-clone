import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/profile-form";
import { createClient } from "@/lib/supabase/server";

const formatTime = (value: string) =>
  new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });

export default async function SettingsPage() {
  const supabase = await createClient();

  // Authorize from the server-verified identity, not from client state.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/auth/login?next=%2Fsettings");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, display_name, created_at, updated_at")
    .eq("id", userId)
    .single();

  if (!profile) redirect("/auth/login?next=%2Fsettings");

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">설정</h1>
        <p className="mt-1 text-sm text-muted-foreground">내 프로필을 확인하고 표시 이름을 바꿉니다.</p>
      </div>
      <ProfileForm
        userId={profile.id}
        email={profile.email}
        displayName={profile.display_name ?? ""}
      />
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <dt>가입</dt>
        <dd data-testid="created-at">{formatTime(profile.created_at)}</dd>
        <dt>마지막 수정</dt>
        <dd data-testid="updated-at">{formatTime(profile.updated_at)}</dd>
      </dl>
    </main>
  );
}
