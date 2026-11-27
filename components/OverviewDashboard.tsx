'use client';

import React from 'react';
import { ArrowRight, CheckCircle2, FileWarning, ShieldAlert } from 'lucide-react';
import type { Report } from '@/lib/types';

interface OverviewDashboardProps {
  report: Report | null;
  isLoading: boolean;
  onNavigateTab: (tab: string) => void;
  onRunAudit: () => void;
}

const GRADE_STYLE: Record<Report['readiness']['grade'], string> = {
  A: 'text-emerald-700',
  B: 'text-blue-700',
  C: 'text-amber-700',
  D: 'text-orange-700',
  F: 'text-red-700',
  'n/a': 'text-slate-500',
};

const CATEGORY_LABELS: Record<string, string> = {
  security: 'Security',
  architecture: 'Architecture',
  documentation: 'Documentation',
  cleanliness: 'Cleanliness',
};

export function OverviewDashboard({
  report,
  isLoading,
  onNavigateTab,
  onRunAudit,
}: OverviewDashboardProps) {
  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading audit overview">
        <div className="h-36 animate-pulse rounded-lg border border-slate-200 bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-lg border border-slate-200 bg-white"
            />
          ))}
        </div>
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          No Audit Report Generated Yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          Run the security and portfolio readiness audit on the loaded repository to calculate weighted readiness scores, risk concentration, and your improvement roadmap.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={onRunAudit}
            className="rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
          >
            Run Audit Now
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('intake')}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Change Repository
          </button>
        </div>
      </div>
    );
  }

  const critCount = report.findings.filter((f) => f.severity === 'critical').length;
  const warnCount = report.findings.filter((f) => f.severity === 'warning').length;
  const infoCount = report.findings.filter((f) => f.severity === 'info').length;

  return (
    <div className="space-y-6">
      {/* Primary Readiness Hero Card */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-700">{report.meta.repo}</span>
              <span aria-hidden="true">·</span>
              <span>{report.meta.primary_language}</span>
              <span aria-hidden="true">·</span>
              <span>{report.meta.project_type}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-700">
                status: {report.meta.analysis_status}
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
              Portfolio Readiness Verdict
            </h1>
            <p className="text-sm leading-6 text-slate-700">
              {report.readiness.verdict}
            </p>
            <p className="font-mono text-xs text-slate-500">
              {report.readiness.overall_basis}
            </p>
          </div>

          <div className="flex items-center gap-8 border-t border-slate-200 pt-4 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0 shrink-0">
            <div>
              <div className="text-xs font-medium text-slate-500">Readiness Score</div>
              <div className="mt-1 font-mono text-4xl font-semibold tabular-nums text-slate-900">
                {report.readiness.overall_score}
                <span className="text-lg font-normal text-slate-400">/100</span>
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Grade</div>
              <div
                className={`mt-1 font-display text-4xl font-bold ${
                  GRADE_STYLE[report.readiness.grade]
                }`}
              >
                {report.readiness.grade}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <span className="tabular-nums">
              <strong className="text-red-700">{critCount}</strong> critical
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <strong className="text-amber-700">{warnCount}</strong> warning
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <strong className="text-blue-700">{infoCount}</strong> info
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Intentionality: <strong className="text-slate-900">{report.intentionality.score}/100</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Projected ({report.projection.time_budget_minutes}m):{' '}
              <strong className="text-emerald-700">{report.projection.projected_score}/100</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('findings')}
            className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            <span>Inspect {report.findings.length} Findings</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 4 Weighted Categories */}
      <section aria-label="Category scores" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {report.readiness.categories.map((cat) => {
          const scoreColor =
            cat.score >= 85
              ? 'text-emerald-700'
              : cat.score >= 65
                ? 'text-amber-700'
                : 'text-red-700';
          return (
            <div
              key={cat.name}
              className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between"
            >
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  {CATEGORY_LABELS[cat.name] ?? cat.name}
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {Math.round(cat.weight * 100)}% weight
                </span>
              </div>
              <div className={`mt-3 font-mono text-3xl font-semibold tabular-nums ${scoreColor}`}>
                {cat.score}
              </div>
              <div className="mt-2 font-mono text-xs text-slate-500">{cat.basis}</div>
            </div>
          );
        })}
      </section>

      {/* Strengths & Coverage Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Verified Strengths ({report.strengths.length})
            </h2>
            <span className="text-xs text-slate-500">Required ≥ 3 for score ≥ 95</span>
          </div>
          {report.strengths.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No verified engineering strengths recorded for this snapshot.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200">
              {report.strengths.map((s, idx) => (
                <li key={idx} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">{s.title}</div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500">{s.file}</div>
                      <p className="mt-1 font-mono text-xs text-slate-700 break-words">
                        {s.evidence}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Coverage & Analysis Limits
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-4 border-b border-slate-200 pb-4 text-xs">
              <div>
                <div className="text-slate-500">Files Analyzed</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
                  {report.coverage.files_received}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Tree Complete</div>
                <div className="mt-1 font-mono text-lg font-semibold text-slate-900">
                  {report.coverage.tree_complete ? 'Yes' : 'Partial'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Skipped Files</div>
                <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
                  {report.coverage.skipped.length}
                </div>
              </div>
            </div>
          </div>

          {report.coverage.limitations.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-slate-700">Limitations</h3>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                {report.coverage.limitations.map((lim, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <FileWarning
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <span>{lim}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {report.dismissed_signals.length > 0 && (
            <div className="border-t border-slate-200 pt-4">
              <h3 className="text-xs font-semibold text-slate-700">
                Dismissed Static Signals ({report.dismissed_signals.length})
              </h3>
              <ul className="mt-2 space-y-2 text-xs text-slate-600">
                {report.dismissed_signals.map((sig, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <ShieldAlert
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-mono text-slate-800">{sig.signal}</span>
                      <span className="text-slate-500"> — {sig.reason}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
