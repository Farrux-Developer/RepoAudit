'use client';

import React from 'react';
import { Layers, Sparkles } from 'lucide-react';
import type { IntentionalityLabel, Report, RiskLevel } from '@/lib/types';

interface RiskAndIntentionalityViewProps {
  report: Report | null;
}

const RISK_STYLE: Record<RiskLevel, string> = {
  high: 'text-red-700 font-semibold',
  medium: 'text-amber-700 font-semibold',
  low: 'text-slate-600 font-medium',
};

const ZONE_STYLE: Record<IntentionalityLabel, string> = {
  intentional: 'text-emerald-700 font-semibold',
  mixed: 'text-amber-700 font-semibold',
  boilerplate: 'text-red-700 font-semibold',
};

export function RiskAndIntentionalityView({ report }: RiskAndIntentionalityViewProps) {
  if (!report) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Run an audit first to view the file risk map and code intentionality zones.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Risk Map Section */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-2 border-b border-slate-200 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              File Risk Map & Concentration
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Weighted by finding severity (critical 40 · warning 15 · info 3) and 1.5× multiplier for entry-point, auth, payments, data-access, or config roles.
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs text-slate-500">Top-3 Risk Concentration</div>
            <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {report.concentration.share_percent}%
            </div>
          </div>
        </div>

        {report.risk_map.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No file-level findings triggered risk scores in this repository.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-6 py-3">File</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Risk Score</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Drivers</th>
                  <th className="px-6 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.risk_map.map((row) => (
                  <tr key={row.file} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-mono text-xs font-medium text-slate-900">
                      {row.file}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{row.role}</td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                      {row.risk_score}
                    </td>
                    <td className={`px-4 py-3.5 text-xs uppercase ${RISK_STYLE[row.level]}`}>
                      {row.level}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                      {row.drivers.join(', ')}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-600 max-w-md">
                      {row.reason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Intentionality Zones Section */}
      <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-6">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Code Intentionality & Craft Zones
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Measures domain naming, cohesive error handling, and absence of boilerplate or dead-code traces.
            </p>
            <p className="mt-1 font-mono text-xs text-slate-500">
              {report.intentionality.score_basis}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs text-slate-500">Intentionality Score</div>
            <div className="font-mono text-3xl font-semibold tabular-nums text-slate-900">
              {report.intentionality.score}
              <span className="text-base font-normal text-slate-400">/100</span>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {report.intentionality.zones.map((zone) => (
            <div key={zone.path} className="py-4 first:pt-0 last:pb-0 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    {zone.path}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className={`uppercase ${ZONE_STYLE[zone.label]}`}>
                    {zone.label}
                  </span>
                  {zone.finding_ids.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono text-slate-600">
                        {zone.finding_ids.join(', ')}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <p className="text-sm text-slate-700">{zone.reason}</p>
              <p className="font-mono text-xs text-slate-500">{zone.evidence}</p>
            </div>
          ))}
        </div>

        {report.intentionality.cleanup_before_showing.length > 0 && (
          <div className="border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>Highest-Leverage Cleanup Before Showing Employers</span>
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              {report.intentionality.cleanup_before_showing.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-slate-500 mt-0.5 tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
