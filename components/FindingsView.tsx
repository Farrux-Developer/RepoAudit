'use client';

import React, { useMemo, useState } from 'react';
import { Code2, Search, Wrench } from 'lucide-react';
import type {
  Finding,
  FindingCategory,
  FindingSeverity,
  RefactorCard,
  RepoFile,
  Report,
  SupportedLang,
} from '@/lib/types';
import { RefactorCardDrawer } from './RefactorCardDrawer';

interface FindingsViewProps {
  report: Report | null;
  files: RepoFile[];
  lang: SupportedLang;
  refactorCache: Record<string, RefactorCard>;
  onSaveRefactor: (findingId: string, card: RefactorCard) => void;
}

const SEVERITY_TEXT: Record<FindingSeverity, string> = {
  critical: 'text-red-700 font-semibold',
  warning: 'text-amber-700 font-semibold',
  info: 'text-blue-700 font-medium',
};

export function FindingsView({
  report,
  files,
  lang,
  refactorCache,
  onSaveRefactor,
}: FindingsViewProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | FindingSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FindingCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [activeFinding, setActiveFinding] = useState<Finding | null>(null);
  const [isGeneratingRefactor, setIsGeneratingRefactor] = useState(false);
  const [refactorError, setRefactorError] = useState<string | null>(null);

  const filteredFindings = useMemo(() => {
    if (!report) return [];
    const q = searchQuery.trim().toLowerCase();
    return report.findings.filter((f) => {
      if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.file.toLowerCase().includes(q) ||
        f.tag.toLowerCase().includes(q) ||
        f.problem.toLowerCase().includes(q)
      );
    });
  }, [report, severityFilter, categoryFilter, searchQuery]);

  async function handleOpenRefactor(finding: Finding) {
    setActiveFinding(finding);
    setRefactorError(null);

    if (refactorCache[finding.id]) {
      return;
    }

    const targetFile = files.find((f) => f.path === finding.file);
    if (!targetFile) {
      // Absence finding or missing file: let backend/UI know cleanly
      const absenceFile: RepoFile = {
        path: finding.file,
        content: '// No target file slice available for absence finding',
      };
      await triggerRefactorRequest(finding, absenceFile);
      return;
    }

    await triggerRefactorRequest(finding, targetFile);
  }

  async function triggerRefactorRequest(finding: Finding, targetFile: RepoFile) {
    setIsGeneratingRefactor(true);
    setRefactorError(null);
    try {
      const contextFiles = files
        .filter((f) => f.path !== targetFile.path && (f.path === 'package.json' || f.path.endsWith('.d.ts')))
        .slice(0, 2);

      const res = await fetch('/api/refactor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          finding,
          file: targetFile,
          contextFiles,
          lang,
        }),
      });
      const data = (await res.json()) as {
        refactorCard?: RefactorCard;
        error?: string;
      };
      if (!res.ok || !data.refactorCard) {
        throw new Error(data.error || 'Failed to generate refactor card.');
      }
      onSaveRefactor(finding.id, data.refactorCard);
    } catch (err) {
      setRefactorError(
        err instanceof Error ? err.message : 'Failed to generate refactor diff.'
      );
    } finally {
      setIsGeneratingRefactor(false);
    }
  }

  if (!report) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Run an audit first to inspect grounded findings and generate before/after refactor diffs.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Audit Findings ({filteredFindings.length} of {report.findings.length})
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Every finding is verified against verbatim source lines. Open a Refactor Diff to inspect a minimal before/after fix.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search findings"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by file, tag, title..."
              className="w-56 rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Interactive Segmented Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['all', 'critical', 'warning', 'info'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                severityFilter === sev
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['all', 'security', 'architecture', 'documentation', 'cleanliness'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>
      </div>

      {/* Findings List */}
      {filteredFindings.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No findings match the current filter criteria.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {filteredFindings.map((finding) => {
            const cachedCard = refactorCache[finding.id];
            return (
              <article key={finding.id} className="p-6 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-800">
                        {finding.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`uppercase ${SEVERITY_TEXT[finding.severity]}`}>
                        {finding.severity}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{finding.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{finding.tag}</span>
                      <span aria-hidden="true">·</span>
                      <span>confidence: {finding.confidence}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{finding.effort_minutes}m est.</span>
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {finding.title}
                    </h2>
                    <div className="font-mono text-xs text-slate-600">
                      {finding.file}
                      {finding.line_start > 0
                        ? `:${finding.line_start}${
                            finding.line_end > finding.line_start
                              ? `–${finding.line_end}`
                              : ''
                          }`
                        : ' (repository-level)'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenRefactor(finding)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {cachedCard ? (
                      <>
                        <Code2 className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
                        <span>View Refactor Diff</span>
                      </>
                    ) : (
                      <>
                        <Wrench className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                        <span>Generate Refactor Diff</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Verbatim Evidence */}
                <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800">
                  {finding.evidence}
                </pre>

                {/* Problem -> Impact -> Fix */}
                <dl className="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Problem</dt>
                    <dd className="mt-1 text-slate-800">{finding.problem}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Impact</dt>
                    <dd className="mt-1 text-slate-800">{finding.impact}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Fix</dt>
                    <dd className="mt-1 text-slate-900 font-medium">{finding.fix}</dd>
                  </div>
                </dl>

                {finding.also_in.length > 0 && (
                  <div className="text-xs text-slate-500">
                    Also observed in:{' '}
                    <span className="font-mono text-slate-700">
                      {finding.also_in.join(', ')}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {activeFinding && (
        <RefactorCardDrawer
          finding={activeFinding}
          card={refactorCache[activeFinding.id] ?? null}
          isLoading={isGeneratingRefactor}
          error={refactorError}
          onRetry={() => handleOpenRefactor(activeFinding)}
          onClose={() => setActiveFinding(null)}
        />
      )}
    </div>
  );
}
