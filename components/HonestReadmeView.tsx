'use client';

import React, { useMemo, useState } from 'react';
import Markdown from 'react-markdown';
import { Check, Copy, Download, FileText, Loader2 } from 'lucide-react';
import { assembleReadmeMarkdown } from '@/lib/audit-engine';
import type { HonestReadme, RepoInput, Report, SupportedLang } from '@/lib/types';

interface HonestReadmeViewProps {
  repo: RepoInput;
  report: Report | null;
  lang: SupportedLang;
  readme: HonestReadme | null;
  onSaveReadme: (readme: HonestReadme) => void;
}

export function HonestReadmeView({
  repo,
  report,
  lang,
  readme,
  onSaveReadme,
}: HonestReadmeViewProps) {
  const [viewMode, setViewMode] = useState<'structured' | 'preview' | 'raw'>('structured');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const assembledMarkdown = useMemo(
    () => (readme ? assembleReadmeMarkdown(readme) : ''),
    [readme]
  );

  async function handleGenerate() {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/readme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo,
          report,
          lang,
        }),
      });
      const data = (await res.json()) as {
        readme?: HonestReadme;
        error?: string;
      };
      if (!res.ok || !data.readme) {
        throw new Error(data.error || 'Failed to generate Honest README.');
      }
      onSaveReadme(data.readme);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Honest README generation failed.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCopyMarkdown() {
    if (!assembledMarkdown) return;
    await navigator.clipboard.writeText(assembledMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownloadMarkdown() {
    if (!assembledMarkdown) return;
    const blob = new Blob([assembledMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'README.md';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Honest, Evidence-Backed README & Changelog
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Every capability, command, and environment variable is traced directly to source files—zero marketing adjectives, and explicit limitations derived from the code and audit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {readme && (
            <>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Markdown</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download README.md</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isLoading || repo.files.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Drafting README...</span>
              </>
            ) : (
              <>
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>{readme ? 'Regenerate README' : 'Generate Honest README'}</span>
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
          <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      )}

      {!isLoading && !readme && (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            No Honest README Drafted Yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Generate a factual README with file-level evidence, commit-derived changelog, and unverified claim flags against any existing README.
          </p>
        </div>
      )}

      {!isLoading && readme && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-600">
              Status: <strong className="text-slate-900">{readme.status}</strong> ·{' '}
              <span className="tabular-nums">{readme.sections.length}</span> sections ·{' '}
              <span className="tabular-nums">{readme.unverified.length}</span> unverified claims flagged
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'structured', label: 'Evidence View' },
                  { id: 'preview', label: 'Rendered Markdown' },
                  { id: 'raw', label: 'Raw Markdown' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    viewMode === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {viewMode === 'structured' && (
            <div className="space-y-6">
              <div className="rounded-lg border border-slate-200 bg-white p-6">
                <h2 className="text-2xl font-semibold text-slate-900">{readme.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{readme.tagline}</p>

                <div className="mt-6 divide-y divide-slate-200 border-t border-slate-200">
                  {readme.sections.map((sec) => (
                    <section key={sec.id} className="py-5 space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {sec.title}
                        </h3>
                        <span className="font-mono text-xs text-slate-500">
                          {sec.evidence.length > 0
                            ? `evidence: ${sec.evidence.join(', ')}`
                            : 'action item'}
                        </span>
                      </div>
                      <div className="prose prose-sm prose-slate max-w-none">
                        <Markdown>{sec.body_markdown}</Markdown>
                      </div>
                    </section>
                  ))}
                </div>
              </div>

              {/* Changelog & Unverified Claims */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-lg border border-slate-200 bg-white p-6">
                  <h3 className="text-base font-semibold text-slate-900">
                    Commit-Derived Changelog
                  </h3>
                  {readme.changelog.status === 'insufficient_data' ||
                  readme.changelog.entries.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-500">
                      Insufficient commit history to build a verifiable changelog.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {readme.changelog.summary && (
                        <p className="text-sm text-slate-600">{readme.changelog.summary}</p>
                      )}
                      <ul className="divide-y divide-slate-200 text-sm">
                        {readme.changelog.entries.map((entry, idx) => (
                          <li key={idx} className="py-2.5 flex items-start justify-between gap-3">
                            <div>
                              <span className="font-mono text-xs uppercase font-semibold text-slate-700 mr-2">
                                {entry.type}
                              </span>
                              <span className="text-slate-800">{entry.text}</span>
                            </div>
                            <span className="font-mono text-xs text-slate-500 shrink-0">
                              {entry.commit}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>

                <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Unverified Claims Excluded ({readme.unverified.length})
                    </h3>
                    {readme.unverified.length === 0 ? (
                      <p className="mt-2 text-sm text-slate-500">
                        No unverified claims detected in existing docs.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2.5 text-sm">
                        {readme.unverified.map((u, idx) => (
                          <li key={idx} className="border-b border-slate-100 pb-2 last:border-0">
                            <div className="font-medium text-amber-800">{u.claim}</div>
                            <div className="text-xs text-slate-600">{u.reason}</div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {readme.open_questions.length > 0 && (
                    <div className="border-t border-slate-200 pt-4">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Open Questions for Author
                      </h3>
                      <ul className="mt-2 list-disc pl-4 space-y-1 text-xs text-slate-700">
                        {readme.open_questions.map((q, idx) => (
                          <li key={idx}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {viewMode === 'preview' && (
            <div className="rounded-lg border border-slate-200 bg-white p-8">
              <div className="prose prose-slate max-w-3xl">
                <Markdown>{assembledMarkdown}</Markdown>
              </div>
            </div>
          )}

          {viewMode === 'raw' && (
            <div className="rounded-lg border border-slate-200 bg-slate-950 p-6">
              <pre className="overflow-x-auto font-mono text-xs leading-6 text-slate-100">
                {assembledMarkdown}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
