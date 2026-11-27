import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel } from '@google/genai';
import { formatApiError, generateValidatedJson } from '@/lib/gemini-server';
import {
  buildInterviewSystemPrompt,
  buildInterviewUserMessage,
} from '@/lib/prompts';
import { INTERVIEW_SCHEMA_TEXT, InterviewSchema } from '@/lib/schemas';
import type {
  CandidateLevel,
  RepoInput,
  Report,
  SupportedLang,
} from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      repo?: RepoInput;
      report?: Report | null;
      level?: CandidateLevel;
      questionCount?: number;
      lang?: SupportedLang;
    };

    if (!body.repo) {
      return NextResponse.json(
        { error: 'Repository payload is required.' },
        { status: 400 }
      );
    }

    const lang: SupportedLang = body.lang === 'ru' ? 'ru' : 'en';
    const level: CandidateLevel =
      body.level === 'junior' || body.level === 'senior'
        ? body.level
        : 'middle';
    const questionCount = Math.min(10, Math.max(3, Number(body.questionCount ?? 5)));

    const systemInstruction = buildInterviewSystemPrompt(
      lang,
      questionCount,
      level
    );
    const userMessage = buildInterviewUserMessage(body.repo, body.report);

    const { data: interview, repaired } = await generateValidatedJson({
      systemInstruction,
      userMessage,
      schema: InterviewSchema,
      schemaText: INTERVIEW_SCHEMA_TEXT,
      thinkingLevel: ThinkingLevel.MEDIUM,
    });

    return NextResponse.json({ interview, repaired });
  } catch (err) {
    const { status, message } = formatApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
