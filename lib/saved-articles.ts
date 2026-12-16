import type { SupabaseClient } from "@supabase/supabase-js";

import type { Article } from "@/lib/handoff";

const TABLE = "saved_articles";
const UNIQUE_VIOLATION = "23505";

export const savedArticlePath = (id: string) => `/saved/${id}`;

/** 이 사용자가 같은 source로 저장한 글의 id. 없으면 null. RLS가 다른 사용자의 행을 가린다. */
export async function findSavedId(client: SupabaseClient, source: string): Promise<string | null> {
  const { data, error } = await client.from(TABLE).select("id").eq("source", source).maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

/**
 * 변환 결과를 저장한다. 이미 저장돼 있으면(요청이 겹친 경우 포함) 덮어쓰지 않고
 * 기존 글의 id를 돌려준다. 중복 판단은 DB의 (user_id, source) 유일 제약이 한다.
 */
export async function saveArticle(client: SupabaseClient, article: Article): Promise<string> {
  const { data, error } = await client
    .from(TABLE)
    .insert({
      source: article.source,
      title: article.title,
      author: article.author,
      markdown: article.markdown,
    })
    .select("id")
    .single();
  if (!error) return data.id;
  if (error.code !== UNIQUE_VIOLATION) throw error;
  const existing = await findSavedId(client, article.source);
  if (!existing) throw error;
  return existing;
}

export async function deleteSavedArticle(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.from(TABLE).delete().eq("id", id).select("id");
  if (error) throw error;
}
