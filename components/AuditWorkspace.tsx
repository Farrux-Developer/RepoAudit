'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Download,
  FileText,
  FolderGit2,
  Gauge,
  ListChecks,
  Menu,
  MessageSquareCode,
  Play,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';
import { SAMPLE_REPOS } from '@/lib/sample-repos';
import type {
  AuditConfig,
  Interview,
  HonestReadme,
  RefactorCard,
  RepoInput,
  Report,
  StaticSignal,
} from '@/lib/types';
import { RepoIntakePanel } from './RepoIntakePanel';
import { OverviewDashboard } from './OverviewDashboard';
import { FindingsView } from './FindingsView';
import { RiskAndIntentionalityView } from './RiskAndIntentionalityView';
import { RoadmapView } from './RoadmapView';
import { InterviewPrepView } from './InterviewPrepView';
import { HonestReadmeView } from './HonestReadmeView';

type TabId =
  | 'intake'
  | 'overview'
  | 'findings'
  | 'risk'
  | 'roadmap'
  | 'interview'
  | 'readme';

export function AuditWorkspace() {
  const [activeTab, setActiveTab] = useState<TabId>('intake');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [repo, setRepo] = useState<RepoInput>(SAMPLE_REPOS[0].input);
  const [config, setConfig] = useState<AuditConfig>({
    lang: 'en',
    maxFindings: 15,
    timeBudgetMin: 60,
  });

  const [report, setReport] = useState<Report | null>(null);
  const [staticSignals, setStaticSignals] = useState<StaticSignal[]>([]);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [refactorCache, setRefactorCache] = useState<Record<string, RefactorCard>>({});
  const [interview, setInterview] = useState<Interview | null>(null);
  const [readme, setReadme] = useState<HonestReadme | null>(null);

  function handleSelectRepo(nextRepo: RepoInput) {
    setRepo(nextRepo);
    setReport(null);
    setStaticSignals([]);
    setRefactorCache({});
    setInterview(null);
    setReadme(null);
    setAuditError(null);
  }

  async function handleRunAudit() {
    if (repo.files.length === 0) return;
    setIsAuditing(true);
    setAuditError(null);
    setActiveTab('overview');
    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo,
          lang: config.lang,
          maxFindings: config.maxFindings,
          timeBudgetMin: config.timeBudgetMin,
        }),
      });
      const data = (await res.json()) as {
        report?: Report;
        staticSignals?: StaticSignal[];
        error?: string;
      };
      if (!res.ok || !data.report) {
        throw new Error(data.error || 'Audit failed.');
      }
      setReport(data.report);
      setStaticSignals(data.staticSignals ?? []);
      setRefactorCache({});
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Audit request failed.');
      setActiveTab('intake');
    } finally {
      setIsAuditing(false);
    }
  }

  function handleExportReportJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${repo.repo.replace('/', '_')}-audit-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const navItems: {
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    meta?: string;
  }[] = [
    {
      id: 'intake',
      label: 'Repository & Config',
      icon: FolderGit2,
      meta: `${repo.files.length}`,
    },
    {
      id: 'overview',
      label: 'Readiness Overview',
      icon: Gauge,
      meta: report ? `${report.readiness.overall_score}` : undefined,
    },
    {
      id: 'findings',
      label: 'Findings & Refactors',
      icon: ShieldAlert,
      meta: report ? `${report.findings.length}` : undefined,
    },
    {
      id: 'risk',
      label: 'Risk & Intentionality',
      icon: TrendingUp,
      meta: report ? `${report.intentionality.score}` : undefined,
    },
    {
      id: 'roadmap',
      label: 'Action Roadmap',
      icon: ListChecks,
      meta: report ? `${report.roadmap.length}` : undefined,
    },
    {
      id: 'interview',
      label: 'Interview Prep',
      icon: MessageSquareCode,
      meta: interview ? `${interview.questions.length}` : undefined,
    },
    {
      id: 'readme',
      label: 'Honest README',
      icon: FileText,
      meta: readme ? `${readme.sections.length}` : undefined,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200 p-4">
      <div className="space-y-6">
        <div className="px-2 pt-1">
          <span className="font-display text-base font-bold tracking-tight text-slate-900">
            RepoAudit Studio
          </span>
        </div>

        <nav aria-label="Workspace sections" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.meta !== undefined && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {item.meta}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4 pb-12 px-2 space-y-1.5 text-xs text-slate-500">
        <div className="font-mono font-medium text-slate-800 truncate">{repo.repo}</div>
        <div>
          {repo.primaryLanguage} · {config.lang.toUpperCase()}
          {staticSignals.length > 0 && ` · ${staticSignals.length} signals`}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw]">
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb left, 1-2 crisp actions right */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-8 border-b border-slate-200 bg-white px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="font-medium text-slate-500 whitespace-nowrap">
                Workspace
              </span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="font-mono font-semibold text-slate-900 truncate">
                {repo.repo}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {report && (
              <button
                type="button"
                onClick={handleExportReportJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Export Report JSON</span>
                <span className="sm:hidden">Export</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRunAudit}
              disabled={isAuditing || repo.files.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isAuditing ? 'Auditing...' : 'Run Audit'}</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'intake' && (
                <RepoIntakePanel
                  repo={repo}
                  onSelectRepo={handleSelectRepo}
                  config={config}
                  onChangeConfig={setConfig}
                  onRunAudit={handleRunAudit}
                  isAuditing={isAuditing}
                  auditError={auditError}
                />
              )}
              {activeTab === 'overview' && (
                <OverviewDashboard
                  report={report}
                  isLoading={isAuditing}
                  onNavigateTab={(tab) => setActiveTab(tab as TabId)}
                  onRunAudit={handleRunAudit}
                />
              )}
              {activeTab === 'findings' && (
                <FindingsView
                  report={report}
                  files={repo.files}
                  lang={config.lang}
                  refactorCache={refactorCache}
                  onSaveRefactor={(id, card) =>
                    setRefactorCache((prev) => ({ ...prev, [id]: card }))
                  }
                />
              )}
              {activeTab === 'risk' && <RiskAndIntentionalityView report={report} />}
              {activeTab === 'roadmap' && <RoadmapView report={report} />}
              {activeTab === 'interview' && (
                <InterviewPrepView
                  repo={repo}
                  report={report}
                  lang={config.lang}
                  interview={interview}
                  onSaveInterview={setInterview}
                />
              )}
              {activeTab === 'readme' && (
                <HonestReadmeView
                  repo={repo}
                  report={report}
                  lang={config.lang}
                  readme={readme}
                  onSaveReadme={setReadme}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
