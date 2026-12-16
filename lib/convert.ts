import { lookup as dnsLookup } from "node:dns/promises";

import { Defuddle } from "defuddle/node";
import { JSDOM } from "jsdom";

import { checkUrl, isPrivateIp } from "@/lib/url-guard";

import type { ConvertErrorCode } from "@/lib/convert-types";

export type { ConvertErrorCode };

export class ConvertError extends Error {
  constructor(
    public code: ConvertErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "ConvertError";
  }
}

export type Converted = {
  title: string;
  author: string;
  source: string;
  markdown: string;
};

export type ConvertDeps = {
  fetch?: typeof fetch;
  /** 호스트 이름이 풀리는 IP 목록. 테스트에서 대체한다. */
  lookup?: (hostname: string) => Promise<string[]>;
  timeoutMs?: number;
  maxBytes?: number;
};

const TIMEOUT_MS = 15_000;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;

async function defaultLookup(hostname: string): Promise<string[]> {
  const records = await dnsLookup(hostname, { all: true });
  return records.map((r) => r.address);
}

function isTimeout(e: unknown): boolean {
  const name = (e as { name?: string } | null)?.name;
  return name === "TimeoutError" || name === "AbortError";
}

function pickCharset(contentType: string, head: Uint8Array): string {
  const fromHeader = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  const sniffed = new TextDecoder("latin1").decode(head.slice(0, 2048)).match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  const label = fromHeader ?? sniffed ?? "utf-8";
  try {
    new TextDecoder(label);
    return label;
  } catch {
    return "utf-8";
  }
}

async function readLimited(res: Response, maxBytes: number): Promise<string> {
  const declared = Number(res.headers.get("content-length"));
  if (declared > maxBytes) throw new ConvertError("too_large");
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new ConvertError("too_large");
    }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  const charset = pickCharset(res.headers.get("content-type") ?? "", bytes);
  return new TextDecoder(charset).decode(bytes);
}

async function assertPublic(url: URL, lookup: NonNullable<ConvertDeps["lookup"]>) {
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  try {
    addresses = await lookup(hostname);
  } catch {
    throw new ConvertError("fetch_failed", "dns");
  }
  if (addresses.some(isPrivateIp)) throw new ConvertError("private");
}

/** 한 단계씩 리다이렉트를 따라가며, 매 단계마다 공개 주소인지 확인한다. */
async function fetchHtml(start: URL, deps: ConvertDeps): Promise<{ html: string; finalUrl: URL }> {
  const doFetch = deps.fetch ?? fetch;
  const lookup = deps.lookup ?? defaultLookup;
  let current = start;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublic(current, lookup);
    let res: Response;
    try {
      res = await doFetch(current.toString(), {
        redirect: "manual",
        signal: AbortSignal.timeout(deps.timeoutMs ?? TIMEOUT_MS),
        headers: {
          accept: "text/html,application/xhtml+xml",
          "user-agent": "Mozilla/5.0 (compatible; UrlToMarkdown/1.0)",
        },
      });
    } catch (e) {
      throw new ConvertError(isTimeout(e) ? "timeout" : "fetch_failed");
    }

    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      let next: URL;
      try {
        next = new URL(res.headers.get("location")!, current);
      } catch {
        throw new ConvertError("fetch_failed");
      }
      const check = checkUrl(next.toString());
      if (!check.ok) throw new ConvertError(check.problem === "private" ? "private" : "fetch_failed");
      current = check.url;
      continue;
    }

    if (!res.ok) throw new ConvertError("fetch_failed", `status ${res.status}`);
    const type = res.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml\+xml/i.test(type)) throw new ConvertError("not_html");

    try {
      return { html: await readLimited(res, deps.maxBytes ?? MAX_BYTES), finalUrl: current };
    } catch (e) {
      if (e instanceof ConvertError) throw e;
      throw new ConvertError(isTimeout(e) ? "timeout" : "fetch_failed");
    }
  }
  throw new ConvertError("fetch_failed", "too many redirects");
}

export async function convertUrl(raw: string, deps: ConvertDeps = {}): Promise<Converted> {
  const check = checkUrl(raw);
  if (!check.ok) throw new ConvertError(check.problem);

  const { html, finalUrl } = await fetchHtml(check.url, deps);
  const dom = new JSDOM(html, { url: finalUrl.toString() });
  try {
    const result = await Defuddle(dom, finalUrl.toString(), { markdown: true });
    const markdown = (result.content ?? "").trim();
    if (!markdown) throw new ConvertError("empty");
    return {
      title: (result.title ?? "").trim(),
      author: (result.author ?? "").trim(),
      source: finalUrl.toString(),
      markdown,
    };
  } finally {
    dom.window.close();
  }
}
