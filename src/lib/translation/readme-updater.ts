const LANGUAGE_DISPLAY_NAMES: Record<string, string> = {
  en: "English",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  ja: "日本語",
  ko: "한국어",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
  ru: "Русский",
  ar: "العربية",
  hi: "हिन्दी",
  it: "Italiano",
  nl: "Nederlands",
  pl: "Polski",
  tr: "Türkçe",
  vi: "Tiếng Việt",
  th: "ภาษาไทย",
  id: "Bahasa Indonesia",
  ms: "Bahasa Melayu",
};

const SECTION_MARKER_START = "<!-- github-global-translations-start -->";
const SECTION_MARKER_END = "<!-- github-global-translations-end -->";

function generateSection(languages: string[]): string {
  const links = languages
    .map((lang) => {
      const name = LANGUAGE_DISPLAY_NAMES[lang] ?? lang;
      return `[${name}](./translations/${lang}/README.md)`;
    })
    .join(" | ");

  return `${SECTION_MARKER_START}
## 🌐 Translations

${links}

---
${SECTION_MARKER_END}`;
}

/**
 * 在 README 内容中插入或更新多语言切换链接
 */
export function insertLanguageLinks(content: string, languages: string[]): string {
  const section = generateSection(languages);

  // 如果已有标记区域，替换它
  if (content.includes(SECTION_MARKER_START)) {
    const regex = new RegExp(
      `${SECTION_MARKER_START}[\\s\\S]*?${SECTION_MARKER_END}`,
      "g"
    );
    return content.replace(regex, section);
  }

  // 否则找合适位置插入
  const insertPos = findInsertPosition(content);
  return content.slice(0, insertPos) + section + "\n\n" + content.slice(insertPos);
}

function findInsertPosition(content: string): number {
  // 策略1: 在第一个 ## 二级标题之前
  const h2Index = content.indexOf("\n## ");
  if (h2Index !== -1) return h2Index + 1;

  // 策略2: 在 # 一级标题 + 空行之后
  const h1Match = content.match(/^# .+\n\n/);
  if (h1Match) return h1Match[0].length;

  // 策略3: 文件开头
  return 0;
}
