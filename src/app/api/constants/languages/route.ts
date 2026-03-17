import { NextResponse } from "next/server";

const LANGUAGES = [
  { code: "en", name: "英语", nativeName: "English" },
  { code: "zh-CN", name: "简体中文", nativeName: "Simplified Chinese" },
  { code: "zh-TW", name: "繁体中文", nativeName: "Traditional Chinese" },
  { code: "ja", name: "日语", nativeName: "Japanese" },
  { code: "ko", name: "韩语", nativeName: "Korean" },
  { code: "es", name: "西班牙语", nativeName: "Spanish" },
  { code: "fr", name: "法语", nativeName: "French" },
  { code: "de", name: "德语", nativeName: "German" },
  { code: "pt", name: "葡萄牙语", nativeName: "Portuguese" },
  { code: "ru", name: "俄语", nativeName: "Russian" },
  { code: "ar", name: "阿拉伯语", nativeName: "Arabic" },
  { code: "hi", name: "印地语", nativeName: "Hindi" },
  { code: "it", name: "意大利语", nativeName: "Italian" },
  { code: "nl", name: "荷兰语", nativeName: "Dutch" },
  { code: "pl", name: "波兰语", nativeName: "Polish" },
  { code: "tr", name: "土耳其语", nativeName: "Turkish" },
  { code: "vi", name: "越南语", nativeName: "Vietnamese" },
  { code: "th", name: "泰语", nativeName: "Thai" },
  { code: "id", name: "印尼语", nativeName: "Indonesian" },
  { code: "ms", name: "马来语", nativeName: "Malay" },
] as const;

// GET /api/constants/languages
export async function GET() {
  return NextResponse.json({ languages: LANGUAGES });
}
