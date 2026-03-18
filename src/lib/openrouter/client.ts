import { prisma } from "../db";
import { decrypt } from "../crypto";

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

export const SUPPORTED_MODELS = [
  { id: "anthropic/claude-3.5-sonnet", name: "Claude 3.5 Sonnet", provider: "Anthropic", recommended: true },
  { id: "openai/gpt-4o", name: "GPT-4o", provider: "OpenAI", recommended: true },
  { id: "google/gemini-pro-1.5", name: "Gemini Pro 1.5", provider: "Google", recommended: false },
  { id: "anthropic/claude-3-haiku", name: "Claude 3 Haiku", provider: "Anthropic", recommended: false },
  { id: "nvidia/nemotron-nano-9b-v2:free", name: "Nemotron Nano 9B (Free)", provider: "NVIDIA", recommended: false },
] as const;

export const DEFAULT_MODEL = "anthropic/claude-3.5-sonnet";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  max_tokens?: number;
}

class OpenRouterError extends Error {
  constructor(
    message: string,
    public statusCode: number
  ) {
    super(message);
    this.name = "OpenRouterError";
  }
}

async function chatCompletion(
  request: ChatCompletionRequest,
  apiKey: string
): Promise<string> {
  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXTAUTH_URL ?? "http://localhost:3000",
      "X-Title": "GitHub Global",
    },
    body: JSON.stringify({
      model: request.model,
      messages: request.messages,
      temperature: request.temperature ?? 0.3,
      max_tokens: request.max_tokens ?? 4096,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: { message: response.statusText } }));
    throw new OpenRouterError(
      error?.error?.message ?? "OpenRouter request failed",
      response.status
    );
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new OpenRouterError("Empty response from OpenRouter", 500);

  return content as string;
}

/**
 * 翻译 Markdown 内容，支持重试和模型 fallback
 */
export async function translateMarkdown(
  content: string,
  sourceLanguage: string,
  targetLanguage: string,
  apiKey: string,
  preferredModel?: string
): Promise<string> {
  const modelQueue = preferredModel
    ? [preferredModel, ...SUPPORTED_MODELS.map((m) => m.id).filter((id) => id !== preferredModel)]
    : SUPPORTED_MODELS.map((m) => m.id);

  const systemPrompt = `You are a professional technical documentation translator.
Translate the given Markdown document from ${sourceLanguage} to ${targetLanguage}.

Rules:
1. Preserve ALL Markdown formatting (headers, lists, code blocks, links, tables, etc.)
2. Do NOT translate code snippets, variable names, function names, or file paths
3. Do NOT translate URLs or technical identifiers
4. Keep inline code (\`code\`) untranslated
5. Translate comments inside code blocks if they are in the source language
6. Maintain the original document structure exactly
7. Output ONLY the translated content, no explanations or meta-commentary`;

  let lastError: Error | null = null;

  for (const model of modelQueue) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await chatCompletion(
          {
            model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: `Translate the following Markdown:\n\n${content}` },
            ],
          },
          apiKey
        );
      } catch (err) {
        lastError = err as Error;
        if (err instanceof OpenRouterError) {
          // 401: API Key 无效，直接抛出
          if (err.statusCode === 401) throw err;
          // 403: 模型在当前地区不可用，换下一个模型
          if (err.statusCode === 403) break;
          // 503: 模型不可用，换下一个模型
          if (err.statusCode === 503) break;
          // 429: 限流，等待后重试
          if (err.statusCode === 429) {
            await sleep(Math.pow(2, attempt) * 1000);
            continue;
          }
        }
        // 其他错误，指数退避
        if (attempt < 2) await sleep(Math.pow(2, attempt) * 1000);
      }
    }
  }

  throw lastError ?? new Error("Translation failed: all models unavailable");
}

/**
 * 获取用户的 API Key（优先用户自带，其次平台托管）
 */
export async function resolveApiKey(userId: string): Promise<string> {
  const userKey = await prisma.apiKey.findFirst({
    where: { userId, provider: "openrouter", isActive: true },
    select: { encryptedKey: true },
  });

  if (userKey) return decrypt(userKey.encryptedKey);

  const platformKey = process.env.PLATFORM_OPENROUTER_API_KEY;
  if (platformKey) return platformKey;

  throw new Error(
    "No API key available. Please configure your OpenRouter API key in Settings."
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
