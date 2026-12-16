import { ConvertError, convertUrl } from "@/lib/convert";
import { ERRORS } from "@/lib/error-messages";
import type { ConvertErrorCode } from "@/lib/convert-types";

export const maxDuration = 30;

function errorResponse(code: ConvertErrorCode) {
  const { status, title, description } = ERRORS[code];
  return Response.json({ error: { code, title, description } }, { status });
}

export async function POST(request: Request) {
  let url: unknown;
  try {
    ({ url } = await request.json());
  } catch {
    return errorResponse("invalid");
  }
  if (typeof url !== "string" || !url.trim()) return errorResponse("invalid");

  try {
    return Response.json(await convertUrl(url));
  } catch (e) {
    return errorResponse(e instanceof ConvertError ? e.code : "fetch_failed");
  }
}
