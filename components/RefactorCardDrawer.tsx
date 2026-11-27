'use client';

import React, { useState } from 'react';
import { Check, Copy, Loader2, X } from 'lucide-react';
import type { Finding, RefactorCard } from '@/lib/types';

interface RefactorCardDrawerProps {
  finding: Finding;
  card: RefactorCard | null;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onClose: () => void;
}

export function RefactorCardDrawer({
  finding,
  card,
  isLoading,
  error,
  onRetry,
  onClose,
}: RefactorCardDrawerProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopyAfter() {
    if (!card?.after.code) return;
    await navigator.clipboard.writeText(card.after.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="refactor-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
    >
      <div className="flex h-full w-full max-w-4xl flex-col bg-white border-l border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-mono">
              {finding.id} · {finding.file}
            </div>
            <h2
              id="refactor-drawer-title"
              className="mt-0.5 truncate text-lg font-semibold text-slate-900"
            >
              Refactor Card: {finding.title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close refactor drawer"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-16 text-sm text-slate-600">
              <Loader2 className="h-6 w-6 animate-spin text-slate-800" aria-hidden="true" />
              <p className="mt-3">Generating minimal before/after refactor diff...</p>
            </div>
          )}

          {error && !isLoading && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-3">
              <p>{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-800 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {card && !isLoading && (
            <>
              {card.status !== 'ok' ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
                  <div className="font-semibold">
                    Local Single-File Refactor Not Applicable ({card.status})
                  </div>
                  <p className="mt-1">{card.reason}</p>
                </div>
              ) : (
                <>
                  {/* Behavior Impact Metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 text-xs">
                    <div className="flex flex-wrap items-center gap-3 text-slate-600">
                      <span>
                        Behavior impact:{' '}
                        <strong
                          className={
                            card.behavior_change === 'breaking'
                              ? 'text-red-700'
                              : card.behavior_change === 'minor'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }
                        >
                          {card.behavior_change}
                        </strong>
                      </span>
                      {card.behavior_note && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{card.behavior_note}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyAfter}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy After Code</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Before / After Diff Split */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="rounded-lg border border-red-200 bg-red-50/30 overflow-hidden">
                      <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-800">
                        Before · Lines {card.before.line_start}–{card.before.line_end}
                      </div>
                      <pre className="overflow-x-auto p-4 font-mono text-xs leading-5 text-slate-900">
                        {card.before.code}
                      </pre>
                    </div>

                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/30 overflow-hidden">
                      <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
                        After · {card.after.language}
                      </div>
                      <pre className="overflow-x-auto p-4 font-mono text-xs leading-5 text-slate-900">
                        {card.after.code}
                      </pre>
                    </div>
                  </div>

                  {/* Why Old Is Fragile */}
                  <section>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Concrete Failure Scenarios in Original Code
                    </h3>
                    <div className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200">
                      {card.why_old_is_fragile.map((item, i) => (
                        <div key={i} className="p-4 text-sm">
                          <div className="font-medium text-slate-900">{item.scenario}</div>
                          <div className="mt-1 text-slate-600">{item.consequence}</div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Changes & Rationale */}
                  <section>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Changes Applied
                    </h3>
                    <ul className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200">
                      {card.changes.map((c, i) => (
                        <li key={i} className="p-4 text-sm">
                          <div className="font-medium text-slate-900">{c.what}</div>
                          <div className="mt-0.5 text-slate-600">{c.why}</div>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {/* Verification & Dependencies */}
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <section>
                      <h3 className="text-sm font-semibold text-slate-900">
                        How to Verify
                      </h3>
                      <ul className="mt-2 space-y-2 text-xs text-slate-700">
                        {card.how_to_verify.map((v, i) => (
                          <li
                            key={i}
                            className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono"
                          >
                            {v}
                          </li>
                        ))}
                      </ul>
                    </section>

                    <section className="space-y-4">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          New Dependencies
                        </h3>
                        <p className="mt-1 font-mono text-xs text-slate-600">
                          {card.new_dependencies.length > 0
                            ? card.new_dependencies.join(', ')
                            : 'None (standard library / existing packages only)'}
                        </p>
                      </div>
                      {card.assumptions.length > 0 && (
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            Assumptions
                          </h3>
                          <ul className="mt-1 list-disc pl-4 text-xs text-slate-600 space-y-1">
                            {card.assumptions.map((a, i) => (
                              <li key={i}>{a}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
