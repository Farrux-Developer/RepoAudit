'use client';

import React, { useState } from 'react';
import {
  FileCode2,
  FolderGit2,
  GitBranch,
  Loader2,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { SAMPLE_REPOS } from '@/lib/sample-repos';
import type { AuditConfig, RepoFile, RepoInput, SupportedLang } from '@/lib/types';

interface RepoIntakePanelProps {
  repo: RepoInput;
  onSelectRepo: (repo: RepoInput) => void;
  config: AuditConfig;
  onChangeConfig: (config: AuditConfig) => void;
  onRunAudit: () => void;
  isAuditing: boolean;
  auditError: string | null;
}

export function RepoIntakePanel({
  repo,
  onSelectRepo,
  config,
  onChangeConfig,
  onRunAudit,
  isAuditing,
  auditError,
}: RepoIntakePanelProps) {
  const [sourceMode, setSourceMode] = useState<'sample' | 'github' | 'custom'>('sample');
  const [githubUrl, setGithubUrl] = useState('https://github.com/expressjs/express');
  const [isFetchingGithub, setIsFetchingGithub] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);

  const [newFilePath, setNewFilePath] = useState('');
  const [newFileContent, setNewFileContent] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const [previewFilePath, setPreviewFilePath] = useState<string>(
    repo.files[0]?.path ?? ''
  );

  const activePreviewFile =
    repo.files.find((f) => f.path === previewFilePath) ?? repo.files[0] ?? null;

  async function handleFetchGithub(e: React.FormEvent) {
    e.preventDefault();
    if (!githubUrl.trim()) {
      setGithubError('Enter a GitHub repository URL or owner/repo.');
      return;
    }
    setGithubError(null);
    setIsFetchingGithub(true);
    try {
      const res = await fetch('/api/github/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoUrl: githubUrl.trim() }),
      });
      const data = (await res.json()) as { repo?: RepoInput; error?: string };
      if (!res.ok || !data.repo) {
        throw new Error(data.error || 'Failed to load repository from GitHub.');
      }
      onSelectRepo(data.repo);
      setPreviewFilePath(data.repo.files[0]?.path ?? '');
    } catch (err) {
      setGithubError(err instanceof Error ? err.message : 'GitHub fetch failed.');
    } finally {
      setIsFetchingGithub(false);
    }
  }

  function handleAddCustomFile(e: React.FormEvent) {
    e.preventDefault();
    const cleanPath = newFilePath.trim().replace(/^\/+/, '');
    if (!cleanPath) {
      setCustomError('File path is required (e.g. src/index.ts).');
      return;
    }
    if (!newFileContent.trim()) {
      setCustomError('File contents cannot be empty.');
      return;
    }
    setCustomError(null);
    const updatedFiles: RepoFile[] = [
      ...repo.files.filter((f) => f.path !== cleanPath),
      { path: cleanPath, content: newFileContent },
    ];
    const updatedTree = Array.from(new Set([...repo.fileTree, cleanPath]));
    onSelectRepo({
      ...repo,
      files: updatedFiles,
      fileTree: updatedTree,
    });
    setPreviewFilePath(cleanPath);
    setNewFilePath('');
    setNewFileContent('');
  }

  function handleRemoveFile(path: string) {
    const updatedFiles = repo.files.filter((f) => f.path !== path);
    const updatedTree = repo.fileTree.filter((p) => p !== path);
    onSelectRepo({
      ...repo,
      files: updatedFiles,
      fileTree: updatedTree,
    });
    if (previewFilePath === path) {
      setPreviewFilePath(updatedFiles[0]?.path ?? '');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
            Repository Intake & Audit Configuration
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Load a public GitHub repository, choose a realistic sample project, or paste files directly to run a grounded security and portfolio readiness audit.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunAudit}
          disabled={isAuditing || repo.files.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isAuditing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Auditing Repository...</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Run Full Audit</span>
            </>
          )}
        </button>
      </div>

      {auditError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <span className="font-semibold">Audit Error: </span>
          {auditError}
        </div>
      )}

      {/* Source Mode Switcher */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5 rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              1. Select Repository Source
            </h2>
            <div
              role="tablist"
              aria-label="Repository source mode"
              className="inline-flex max-w-full overflow-x-auto items-center gap-1 rounded-lg bg-slate-100 p-1"
            >
              {(
                [
                  { id: 'sample', label: 'Sample Presets' },
                  { id: 'github', label: 'GitHub URL' },
                  { id: 'custom', label: 'Custom / Paste' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={sourceMode === tab.id}
                  onClick={() => setSourceMode(tab.id)}
                  className={`rounded-md px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sourceMode === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {sourceMode === 'sample' && (
            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {SAMPLE_REPOS.map((preset) => {
                const isSelected = repo.repo === preset.input.repo;
                return (
                  <div
                    key={preset.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-slate-900">
                          {preset.label}
                        </span>
                        <span className="text-xs text-slate-500">
                          {preset.input.primaryLanguage} · {preset.input.files.length} files · {preset.input.commits.length} commits
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{preset.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectRepo(preset.input);
                        setPreviewFilePath(preset.input.files[0]?.path ?? '');
                      }}
                      className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      {isSelected ? 'Active Repository' : 'Load Preset'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {sourceMode === 'github' && (
            <form onSubmit={handleFetchGithub} className="space-y-4 border-t border-slate-200 pt-4">
              <div>
                <label
                  htmlFor="github-repo-input"
                  className="block text-sm font-medium text-slate-700"
                >
                  Public GitHub Repository URL or owner/repo
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="github-repo-input"
                    type="text"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo or owner/repo"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <button
                    type="submit"
                    disabled={isFetchingGithub}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isFetchingGithub ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Fetching...</span>
                      </>
                    ) : (
                      <>
                        <FolderGit2 className="h-4 w-4" aria-hidden="true" />
                        <span>Fetch Repo</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Fetches metadata, git tree, recent 15 commits, and up to 24 prioritized source/config files while skipping binaries, lockfiles, and vendored folders.
                </p>
              </div>
              {githubError && (
                <p role="alert" className="text-sm text-red-600">
                  {githubError}
                </p>
              )}
            </form>
          )}

          {sourceMode === 'custom' && (
            <div className="space-y-4 border-t border-slate-200 pt-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="custom-repo-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Repository Name
                  </label>
                  <input
                    id="custom-repo-name"
                    type="text"
                    value={repo.repo}
                    onChange={(e) => onSelectRepo({ ...repo, repo: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-repo-lang"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Primary Language
                  </label>
                  <input
                    id="custom-repo-lang"
                    type="text"
                    value={repo.primaryLanguage}
                    onChange={(e) =>
                      onSelectRepo({ ...repo, primaryLanguage: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-repo-branch"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Branch
                  </label>
                  <input
                    id="custom-repo-branch"
                    type="text"
                    value={repo.branch}
                    onChange={(e) => onSelectRepo({ ...repo, branch: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900"
                  />
                </div>
              </div>

              <form onSubmit={handleAddCustomFile} className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="flex-1">
                    <label
                      htmlFor="new-file-path"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Add or Replace File Path
                    </label>
                    <input
                      id="new-file-path"
                      type="text"
                      value={newFilePath}
                      onChange={(e) => setNewFilePath(e.target.value)}
                      placeholder="src/routes/auth.ts"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs text-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="new-file-content"
                    className="block text-xs font-medium text-slate-700"
                  >
                    File Contents
                  </label>
                  <textarea
                    id="new-file-content"
                    rows={4}
                    value={newFileContent}
                    onChange={(e) => setNewFileContent(e.target.value)}
                    placeholder="Paste source code or config..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
                  />
                </div>
                {customError && <p className="text-xs text-red-600">{customError}</p>}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add File to Bundle</span>
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Audit Configuration Panel */}
        <div className="lg:col-span-5 space-y-5 rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">
            2. Audit Parameters
          </h2>

          <div className="space-y-4 border-t border-slate-200 pt-4">
            <div>
              <label
                htmlFor="audit-lang"
                className="block text-sm font-medium text-slate-700"
              >
                Output Language
              </label>
              <select
                id="audit-lang"
                value={config.lang}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    lang: e.target.value as SupportedLang,
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="en">English (en)</option>
                <option value="ru">Русский (ru)</option>
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Applies to Audit Report, Refactor Diffs, Interview Prep, and Honest README.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="max-findings"
                  className="block text-sm font-medium text-slate-700"
                >
                  Max Findings
                </label>
                <input
                  id="max-findings"
                  type="number"
                  min={3}
                  max={30}
                  value={config.maxFindings}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      maxFindings: Math.max(3, Math.min(30, Number(e.target.value) || 15)),
                    })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="time-budget"
                  className="block text-sm font-medium text-slate-700"
                >
                  Now Budget (min)
                </label>
                <input
                  id="time-budget"
                  type="number"
                  min={15}
                  max={480}
                  step={15}
                  value={config.timeBudgetMin}
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      timeBudgetMin: Math.max(
                        15,
                        Math.min(480, Number(e.target.value) || 60)
                      ),
                    })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900"
                />
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 text-xs text-slate-600 space-y-1.5">
              <div className="flex items-center justify-between">
                <span>Loaded Repository</span>
                <span className="font-mono font-semibold text-slate-900">{repo.repo}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Files in Payload</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {repo.files.length} / {repo.fileTree.length} tree paths
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Branch & Tree Status</span>
                <span className="inline-flex items-center gap-1 font-mono text-slate-900">
                  <GitBranch className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  {repo.branch} · {repo.treeComplete ? 'complete' : 'partial'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Loaded Files Inspector */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Loaded File Bundle ({repo.files.length})
          </h2>
          <span className="text-xs text-slate-500">
            Click a file to inspect its numbered lines sent to the auditor
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="max-h-80 overflow-y-auto border-b border-slate-200 lg:col-span-4 lg:border-b-0 lg:border-r divide-y divide-slate-100">
            {repo.files.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                No files loaded. Select a preset, fetch from GitHub, or add a custom file.
              </div>
            ) : (
              repo.files.map((f) => {
                const active = activePreviewFile?.path === f.path;
                return (
                  <div
                    key={f.path}
                    className={`flex items-center justify-between px-4 py-2.5 text-xs ${
                      active ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewFilePath(f.path)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                    >
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span className="truncate font-mono">{f.path}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${f.path}`}
                      onClick={() => handleRemoveFile(f.path)}
                      className="ml-2 rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8 max-h-80 overflow-auto bg-slate-50 p-4">
            {activePreviewFile ? (
              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono font-medium text-slate-700">
                    {activePreviewFile.path}
                  </span>
                  <span className="tabular-nums">
                    {activePreviewFile.content.split(/\r?\n/).length} lines
                  </span>
                </div>
                <pre className="overflow-x-auto font-mono text-xs leading-5 text-slate-800">
                  {activePreviewFile.content
                    .split(/\r?\n/)
                    .map((line, i) => `${String(i + 1).padStart(3, ' ')} | ${line}`)
                    .join('\n')}
                </pre>
              </div>
            ) : (
              <div className="flex h-40 items-center justify-center text-sm text-slate-400">
                Select a file to preview its contents
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
