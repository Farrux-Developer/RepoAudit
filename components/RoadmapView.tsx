'use client';

import React, { useMemo, useState } from 'react';
import { CheckSquare, Square, Terminal } from 'lucide-react';
import { computeCategoryScores } from '@/lib/audit-engine';
import type { Report, RoadmapPhase } from '@/lib/types';

interface RoadmapViewProps {
  report: Report | null;
}

const PHASE_META: Record<RoadmapPhase, { title: string; subtitle: string }> = {
  now: {
    title: 'Phase 1: Immediate Budget ("Now")',
    subtitle: 'Fits inside your configured sprint minutes; highest impact per minute.',
  },
  next: {
    title: 'Phase 2: Same-Day Follow-up ("Next")',
    subtitle: 'Important reliability and security fixes to complete before publishing.',
  },
  later: {
    title: 'Phase 3: Hardening Backlog ("Later")',
    subtitle: 'Longer-term structural improvements and hygiene tasks.',
  },
};

export function RoadmapView({ report }: RoadmapViewProps) {
  const [completedOrders, setCompletedOrders] = useState<number[]>([]);

  const simulatedScore = useMemo(() => {
    if (!report) return 0;
    if (completedOrders.length === 0) return report.readiness.overall_score;
    const fixedIds = new Set<string>();
    for (const step of report.roadmap) {
      if (completedOrders.includes(step.order)) {
        for (const id of step.fixes) fixedIds.add(id);
      }
    }
    const remaining = report.findings.filter((f) => !fixedIds.has(f.id));
    const { rawOverall } = computeCategoryScores(remaining);
    return report.strengths.length < 3 ? Math.min(94, rawOverall) : rawOverall;
  }, [report, completedOrders]);

  if (!report) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Run an audit first to generate your prioritized improvement roadmap and score projection.
      </div>
    );
  }

  function toggleStep(order: number) {
    setCompletedOrders((prev) =>
      prev.includes(order) ? prev.filter((o) => o !== order) : [...prev, order]
    );
  }

  const phases: RoadmapPhase[] = ['now', 'next', 'later'];

  return (
    <div className="space-y-6">
      {/* Projection Summary Bar */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              Time-Budgeted Improvement Roadmap
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Check off steps below to simulate how closing those findings lifts your portfolio readiness score.
            </p>
            <p className="mt-2 font-mono text-xs text-slate-500">
              {report.projection.basis}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 border-t border-slate-200 pt-4 md:border-t-0 md:border-l md:pl-8 md:pt-0 shrink-0">
            <div>
              <div className="text-xs text-slate-500">Current</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {report.projection.current_score}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Now Projected</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
                {report.projection.projected_score}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Simulated</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-blue-700">
                {simulatedScore}
              </div>
            </div>
          </div>
        </div>
      </section>

      {report.roadmap.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No remediation steps needed — zero actionable findings remain.
        </div>
      ) : (
        phases.map((phase) => {
          const steps = report.roadmap.filter((s) => s.phase === phase);
          if (steps.length === 0) return null;
          const meta = PHASE_META[phase];

          return (
            <section
              key={phase}
              className="rounded-lg border border-slate-200 bg-white overflow-hidden"
            >
              <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">{meta.title}</h2>
                <p className="mt-0.5 text-xs text-slate-600">{meta.subtitle}</p>
              </div>

              <div className="divide-y divide-slate-200">
                {steps.map((step) => {
                  const done = completedOrders.includes(step.order);
                  return (
                    <div
                      key={step.order}
                      className={`p-6 transition-colors ${done ? 'bg-slate-50/70' : 'bg-white'}`}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            aria-label={`Mark step ${step.order} ${step.title} as ${
                              done ? 'incomplete' : 'complete'
                            }`}
                            onClick={() => toggleStep(step.order)}
                            className="mt-0.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            {done ? (
                              <CheckSquare className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                            ) : (
                              <Square className="h-5 w-5" aria-hidden="true" />
                            )}
                          </button>
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="font-mono font-semibold text-slate-700 tabular-nums">
                                Step {step.order}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{step.effort_minutes} min</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-emerald-700 font-semibold tabular-nums">
                                +{step.expected_score_gain} pts
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>risk: {step.risk_of_change}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-slate-700">
                                fixes: {step.fixes.join(', ')}
                              </span>
                            </div>
                            <h3
                              className={`mt-1 text-base font-semibold ${
                                done ? 'line-through text-slate-400' : 'text-slate-900'
                              }`}
                            >
                              {step.title}
                            </h3>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pl-8 space-y-3">
                        <ul className="list-disc pl-4 space-y-1 text-sm text-slate-700">
                          {step.actions.map((action, idx) => (
                            <li key={idx}>{action}</li>
                          ))}
                        </ul>

                        <div className="flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                          <div className="flex items-center gap-2 font-medium text-slate-700">
                            <Terminal className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                            <span>Done when:</span>
                          </div>
                          <code className="font-mono text-slate-800">{step.done_when}</code>
                        </div>

                        {step.files.length > 0 && (
                          <div className="text-xs text-slate-500">
                            Files:{' '}
                            <span className="font-mono text-slate-700">
                              {step.files.join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
