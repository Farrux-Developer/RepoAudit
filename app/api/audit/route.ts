import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel } from '@google/genai';
import {
  recalculateReportMetrics,
  scanStaticSignals,
} from '@/lib/audit-engine';
import { formatApiError, generateValidatedJson } from '@/lib/gemini-server';
import {
  buildAuditSystemPrompt,
  buildAuditUserMessage,
} from '@/lib/prompts';
import { REPORT_SCHEMA_TEXT, ReportSchema } from '@/lib/schemas';
import type { RepoInput, SupportedLang } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      repo?: RepoInput;
      lang?: SupportedLang;
      maxFindings?: number;
      timeBudgetMin?: number;
    };

    if (!body.repo || !body.repo.repo) {
      return NextResponse.json(
        { error: 'Repository payload is required.' },
        { status: 400 }
      );
    }

    const lang: SupportedLang = body.lang === 'ru' ? 'ru' : 'en';
    const maxFindings = Math.min(30, Math.max(3, Number(body.maxFindings ?? 15)));
    const timeBudgetMin = Math.min(480, Math.max(15, Number(body.timeBudgetMin ?? 60)));

    const staticSignals = scanStaticSignals(body.repo.files);
    const systemInstruction = buildAuditSystemPrompt(
      lang,
      maxFindings,
      timeBudgetMin
    );
    const userMessage = buildAuditUserMessage(body.repo, staticSignals);

    const { data: rawReport, repaired } = await generateValidatedJson({
      systemInstruction,
      userMessage,
      schema: ReportSchema,
      schemaText: REPORT_SCHEMA_TEXT,
      thinkingLevel: ThinkingLevel.MEDIUM,
    });

    const report = recalculateReportMetrics(
      rawReport,
      body.repo.files,
      body.repo.fileTree,
      timeBudgetMin,
      maxFindings
    );

    return NextResponse.json({
      report,
      staticSignals,
      repaired,
    });
  } catch (err) {
    const { status, message } = formatApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
