import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel } from '@google/genai';
import { formatApiError, generateValidatedJson } from '@/lib/gemini-server';
import {
  buildRefactorSystemPrompt,
  buildRefactorUserMessage,
} from '@/lib/prompts';
import { REFACTOR_SCHEMA_TEXT, RefactorCardSchema } from '@/lib/schemas';
import type { Finding, RepoFile, SupportedLang } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      finding?: Finding;
      file?: RepoFile;
      contextFiles?: RepoFile[];
      lang?: SupportedLang;
    };

    if (!body.finding || !body.file) {
      return NextResponse.json(
        { error: 'Finding and target file are required.' },
        { status: 400 }
      );
    }

    const lang: SupportedLang = body.lang === 'ru' ? 'ru' : 'en';
    const systemInstruction = buildRefactorSystemPrompt(lang);
    const userMessage = buildRefactorUserMessage(
      body.finding,
      body.file,
      body.contextFiles ?? []
    );

    const { data: refactorCard, repaired } = await generateValidatedJson({
      systemInstruction,
      userMessage,
      schema: RefactorCardSchema,
      schemaText: REFACTOR_SCHEMA_TEXT,
      thinkingLevel: ThinkingLevel.MEDIUM,
    });

    return NextResponse.json({ refactorCard, repaired });
  } catch (err) {
    const { status, message } = formatApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
