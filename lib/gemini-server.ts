import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { ZodType } from 'zod';
import { buildRepairSystemPrompt, buildRepairUserMessage } from './prompts';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please set GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) return fenceMatch[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function generateValidatedJson<T>(options: {
  systemInstruction: string;
  userMessage: string;
  schema: ZodType<T>;
  schemaText: string;
  thinkingLevel?: ThinkingLevel;
}): Promise<{ data: T; repaired: boolean }> {
  const ai = getGeminiClient();
  const model = 'gemini-4-hydrogen';

  const response = await ai.models.generateContent({
    model,
    contents: options.userMessage,
    config: {
      systemInstruction: options.systemInstruction,
      responseMimeType: 'application/json',
      thinkingConfig: {
        thinkingLevel: options.thinkingLevel ?? ThinkingLevel.MEDIUM,
      },
    },
  });

  const rawText = stripJsonFences(response.text ?? '');
  let parseErrors = '';

  try {
    const parsed = JSON.parse(rawText);
    const validated = options.schema.safeParse(parsed);
    if (validated.success) {
      return { data: validated.data, repaired: false };
    }
    parseErrors = validated.error.issues
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join('\n');
  } catch (err) {
    parseErrors = err instanceof Error ? err.message : 'Invalid JSON syntax';
  }

  // Fallback to Prompt 5: JSON Repair
  const repairResponse = await ai.models.generateContent({
    model,
    contents: buildRepairUserMessage(rawText, parseErrors, options.schemaText),
    config: {
      systemInstruction: buildRepairSystemPrompt(),
      responseMimeType: 'application/json',
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
    },
  });

  const repairedText = stripJsonFences(repairResponse.text ?? '');
  const repairedParsed = JSON.parse(repairedText);
  const repairedValidated = options.schema.safeParse(repairedParsed);

  if (!repairedValidated.success) {
    const detail = repairedValidated.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Model output failed schema validation after repair: ${detail}`);
  }

  return { data: repairedValidated.data, repaired: true };
}

function extractCleanErrorMessage(raw: string): string {
  try {
    const start = raw.indexOf('{');
    if (start !== -1) {
      const parsed = JSON.parse(raw.slice(start)) as {
        error?: { message?: string };
      };
      if (parsed?.error?.message) {
        return parsed.error.message;
      }
    }
  } catch {
    // ignore JSON parse failure and fall back to raw string
  }
  return raw;
}

export function formatApiError(err: unknown): { status: number; message: string } {
  const rawMsg = err instanceof Error ? err.message : 'Unexpected server error';
  const cleanMsg = extractCleanErrorMessage(rawMsg);

  if (rawMsg.includes('GEMINI_API_KEY') || rawMsg.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      message: 'Invalid or missing Gemini API key. Please check your key in Settings > Secrets.',
    };
  }
  if (rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('403')) {
    return {
      status: 403,
      message: cleanMsg.includes('free tier is not available')
        ? 'Gemini API free tier is not available for this project. Select a billing-enabled key in Settings > Secrets.'
        : `Permission denied by Gemini API: ${cleanMsg}`,
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API quota exceeded. Upgrade to a paid key in Settings > Secrets or retry shortly.',
    };
  }
  return { status: 500, message: cleanMsg };
}
