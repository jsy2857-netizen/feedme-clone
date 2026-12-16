import type { ConvertErrorCode } from "@/lib/convert-types";

export type ErrorInfo = { title: string; description: string; status: number };

export const ERRORS: Record<ConvertErrorCode, ErrorInfo> = {
  invalid: {
    status: 400,
    title: "URL 형식이 올바르지 않습니다",
    description: "https://로 시작하는 주소를 넣어 주세요.",
  },
  protocol: {
    status: 400,
    title: "http 또는 https 주소만 변환할 수 있습니다",
    description: "http:// 또는 https://로 시작하는 웹 페이지 주소를 넣어 주세요.",
  },
  private: {
    status: 400,
    title: "내부망 주소는 변환할 수 없습니다",
    description: "공개된 웹 페이지 주소만 변환할 수 있습니다.",
  },
  fetch_failed: {
    status: 502,
    title: "페이지를 가져오지 못했습니다",
    description:
      "주소가 맞는지 확인해 주세요. 사이트가 응답하지 않거나(404) 외부 접근을 막고 있을 수 있습니다.",
  },
  timeout: {
    status: 504,
    title: "페이지가 시간 안에 응답하지 않았습니다",
    description: "잠시 뒤에 다시 시도하거나 다른 주소로 시도해 주세요.",
  },
  not_html: {
    status: 422,
    title: "웹 페이지(HTML)가 아닙니다",
    description: "JSON, 이미지, PDF 같은 파일은 변환할 수 없습니다. 일반 웹 페이지 주소를 넣어 주세요.",
  },
  too_large: {
    status: 422,
    title: "페이지가 너무 커서 변환할 수 없습니다",
    description: "5MB를 넘는 페이지는 처리하지 않습니다. 다른 주소로 시도해 주세요.",
  },
  empty: {
    status: 422,
    title: "본문을 찾지 못했습니다",
    description:
      "로그인이 필요하거나 JavaScript로만 내용이 그려지는 페이지일 수 있습니다. 다른 주소로 시도해 주세요.",
  },
};

/** 입력창 아래에 붙이는 오류(입력 자체가 잘못된 경우)와 알림 카드로 보여 줄 오류를 가른다. */
export function isFieldError(code: ConvertErrorCode): boolean {
  return code === "invalid" || code === "protocol" || code === "private";
}
