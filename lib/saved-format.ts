export const formatSavedAt = (value: string) =>
  new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });

export function sourceHost(source: string): string {
  try {
    return new URL(source).hostname;
  } catch {
    return source;
  }
}
