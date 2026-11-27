'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, MessageSquareCode } from 'lucide-react';
import type {
  CandidateLevel,
  Interview,
  RepoInput,
  Report,
  SupportedLang,
} from '@/lib/types';

interface InterviewPrepViewProps {
  repo: RepoInput;
  report: Report | null;
  lang: SupportedLang;
  interview: Interview | null;
  onSaveInterview: (interview: Interview) => void;
}

export function InterviewPrepView({
  repo,
  report,
  lang,
  interview,
  onSaveInterview,
}: InterviewPrepViewProps) {
  const [level, setLevel] = useState<CandidateLevel>('middle');
  const [questionCount, setQuestionCount] = useState(5);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<string[]>(['Q1']);

  async function handleGenerate() {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo,
          report,
          level,
          questionCount,
          lang,
        }),
      });
      const data = (await res.json()) as {
        interview?: Interview;
        error?: string;
      };
      if (!res.ok || !data.interview) {
        throw new Error(data.error || 'Failed to generate interview questions.');
      }
      onSaveInterview(data.interview);
      setExpandedIds(data.interview.questions.slice(0, 2).map((q) => q.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Interview generation failed.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  function toggleExpand(id: string) {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Tech Lead Portfolio Interview Prep
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Generates repository-anchored questions that experienced interviewers actually probe—trade-offs, failure modes, scaling limits, and security assumptions.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3 shrink-0">
          <div>
            <label
              htmlFor="candidate-level"
              className="block text-xs font-medium text-slate-700"
            >
              Candidate Level
            </label>
            <select
              id="candidate-level"
              value={level}
              onChange={(e) => setLevel(e.target.value as CandidateLevel)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="junior">Junior</option>
              <option value="middle">Middle</option>
              <option value="senior">Senior</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="question-count"
              className="block text-xs font-medium text-slate-700"
            >
              Questions
            </label>
            <input
              id="question-count"
              type="number"
              min={3}
              max={8}
              value={questionCount}
              onChange={(e) =>
                setQuestionCount(
                  Math.max(3, Math.min(8, Number(e.target.value) || 5))
                )
              }
              className="mt-1 w-20 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isLoading || repo.files.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <MessageSquareCode className="h-4 w-4" aria-hidden="true" />
                <span>Generate Questions</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {isLoading && (
        <div className="space-y-4" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-lg border border-slate-200 bg-white"
            />
          ))}
        </div>
      )}

      {!isLoading && !interview && (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            Ready to Practice Your Repo Defense
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Select your target seniority level and generate code-anchored interview questions with strong-answer rubrics and red flags.
          </p>
        </div>
      )}

      {!isLoading && interview && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-600 px-1">
            <span>
              Status: <strong className="text-slate-900">{interview.status}</strong> · Level:{' '}
              <strong className="text-slate-900">{interview.level}</strong> ·{' '}
              <span className="tabular-nums">{interview.questions.length}</span> questions
            </span>
          </div>

          {interview.questions.map((q) => {
            const expanded = expandedIds.includes(q.id);
            return (
              <article
                key={q.id}
                className="rounded-lg border border-slate-200 bg-white overflow-hidden"
              >
                <div className="p-6 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-900">{q.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{q.category}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            q.difficulty === 'hard'
                              ? 'font-semibold text-red-700'
                              : 'font-medium text-amber-700'
                          }
                        >
                          {q.difficulty}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-700">
                          {q.anchor.file}
                          {q.anchor.line_start > 0 ? `:${q.anchor.line_start}` : ''}
                        </span>
                      </div>
                      <h2 className="text-base font-semibold text-slate-900">
                        {q.question}
                      </h2>
                    </div>

                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => toggleExpand(q.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{expanded ? 'Hide Rubric' : 'Show Rubric'}</span>
                      {expanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800">
                    {q.anchor.evidence}
                  </pre>

                  {expanded && (
                    <div className="mt-4 grid grid-cols-1 gap-5 border-t border-slate-200 pt-4 text-sm md:grid-cols-2">
                      <div className="space-y-3">
                        <div>
                          <div className="text-xs font-semibold text-slate-500">
                            Why Interviewers Ask This
                          </div>
                          <p className="mt-1 text-slate-800">{q.why_they_ask}</p>
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-slate-500">
                            Strong Answer Covers
                          </div>
                          <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-800">
                            {q.strong_answer_covers.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <div className="text-xs font-semibold text-red-700">Red Flag</div>
                          <p className="mt-1 text-slate-800">{q.red_flag}</p>
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-slate-500">
                            Likely Follow-Up
                          </div>
                          <p className="mt-1 text-slate-800">{q.follow_up}</p>
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-blue-700">
                            15-Minute Prep Tip
                          </div>
                          <p className="mt-1 text-slate-800">{q.prep_tip}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
