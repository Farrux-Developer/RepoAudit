import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel } from '@google/genai';
import { formatApiError, generateValidatedJson } from '@/lib/gemini-server';
import {
  buildReadmeSystemPrompt,
  buildReadmeUserMessage,
} from '@/lib/prompts';
import { HonestReadmeSchema, README_SCHEMA_TEXT } from '@/lib/schemas';
import type { RepoInput, Report, SupportedLang } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      repo?: RepoInput;
      report?: Report | null;
      lang?: SupportedLang;
    };

    if (!body.repo) {
      return NextResponse.json(
        { error: 'Repository payload is required.' },
        { status: 400 }
      );
    }

    const lang: SupportedLang = body.lang === 'ru' ? 'ru' : 'en';
    const systemInstruction = buildReadmeSystemPrompt(lang);
    const userMessage = buildReadmeUserMessage(body.repo, body.report);

    const { data: readme, repaired } = await generateValidatedJson({
      systemInstruction,
      userMessage,
      schema: HonestReadmeSchema,
      schemaText: README_SCHEMA_TEXT,
      thinkingLevel: ThinkingLevel.MEDIUM,
    });

    return NextResponse.json({
      readme,
      repaired,
    });
  } catch (err) {
    const { status, message } = formatApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
