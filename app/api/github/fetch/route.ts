import { NextRequest, NextResponse } from 'next/server';
import type { RepoCommit, RepoFile, RepoInput, SkippedReason } from '@/lib/types';

const OWNER_REPO_RE = /^[a-zA-Z0-9_.-]{1,100}\/[a-zA-Z0-9_.-]{1,100}$/;

function parseGitHubTarget(raw: string): { owner: string; repo: string } | null {
  const trimmed = raw.trim().replace(/\/+$/, '').replace(/\.git$/, '');
  if (OWNER_REPO_RE.test(trimmed)) {
    const [owner, repo] = trimmed.split('/');
    return { owner, repo };
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || url.hostname !== 'github.com') {
      return null;
    }
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length >= 2) {
      const candidate = `${parts[0]}/${parts[1]}`;
      if (OWNER_REPO_RE.test(candidate)) {
        return { owner: parts[0], repo: parts[1] };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function classifySkip(path: string): SkippedReason | null {
  const lower = path.toLowerCase();
  if (/(^|\/)(node_modules|vendor|Pods)\//.test(path)) return 'vendored';
  if (/(^|\/)(dist|build|\.next|out|coverage)\//.test(path) || /\.pb\.go$|\.generated\./.test(lower))
    return 'generated';
  if (/\.min\.(js|css)$|\.bundle\.(js|css)$/.test(lower)) return 'minified';
  if (
    /\.(png|jpg|jpeg|gif|webp|ico|svg|woff|woff2|ttf|eot|pdf|zip|tar|gz|lock|sum)$/.test(lower) ||
    /(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|poetry\.lock)$/.test(lower)
  ) {
    return /(lock|sum)$/.test(lower) ? 'generated' : 'binary';
  }
  return null;
}

function filePriority(path: string): number {
  const lower = path.toLowerCase();
  if (/^(readme(\.md)?|package\.json|pyproject\.toml|go\.mod|cargo\.toml|dockerfile|docker-compose\.ya?ml|\.env\.example|makefile)$/.test(lower))
    return 100;
  if (/\.(github\/workflows|gitlab-ci)/.test(lower)) return 90;
  if (/(auth|login|session|jwt|pay|stripe|billing|db|sql|server|index|app|main|route|api)/.test(lower))
    return 80;
  if (/\.(ts|tsx|js|jsx|py|go|rs|java|rb|php|cs)$/.test(lower)) return 60;
  if (/\.(json|ya?ml|toml|md)$/.test(lower)) return 40;
  return 20;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { repoUrl?: string };
    const parsed = parseGitHubTarget(body.repoUrl ?? '');
    if (!parsed) {
      return NextResponse.json(
        { error: 'Enter a valid GitHub repository URL (https://github.com/owner/repo) or owner/repo.' },
        { status: 400 }
      );
    }

    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'RepoAudit-Studio',
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const repoApiUrl = `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}`;
    const metaRes = await fetch(repoApiUrl, { headers });
    if (!metaRes.ok) {
      if (metaRes.status === 404) {
        return NextResponse.json(
          { error: `Repository "${parsed.owner}/${parsed.repo}" not found or is private.` },
          { status: 404 }
        );
      }
      if (metaRes.status === 403) {
        return NextResponse.json(
          { error: 'GitHub API rate limit exceeded. Try a sample repo or configure GITHUB_TOKEN.' },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: `GitHub API returned status ${metaRes.status}` },
        { status: 502 }
      );
    }

    const metaJson = (await metaRes.json()) as {
      full_name: string;
      language: string | null;
      default_branch: string;
      homepage: string | null;
      description: string | null;
    };

    const branch = metaJson.default_branch || 'main';
    const treeUrl = `${repoApiUrl}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
    const commitsUrl = `${repoApiUrl}/commits?per_page=15`;

    const [treeRes, commitsRes] = await Promise.all([
      fetch(treeUrl, { headers }),
      fetch(commitsUrl, { headers }),
    ]);

    let treeComplete = true;
    const allPaths: string[] = [];
    const skippedHints: { path: string; reason: SkippedReason }[] = [];

    if (treeRes.ok) {
      const treeJson = (await treeRes.json()) as {
        truncated?: boolean;
        tree?: { path: string; type: string; size?: number }[];
      };
      treeComplete = !treeJson.truncated;
      for (const node of treeJson.tree ?? []) {
        if (node.type !== 'blob') continue;
        const skipReason = classifySkip(node.path);
        if (skipReason) {
          if (skippedHints.length < 40) {
            skippedHints.push({ path: node.path, reason: skipReason });
          }
        } else {
          allPaths.push(node.path);
        }
      }
    } else {
      treeComplete = false;
    }

    const commits: RepoCommit[] = [];
    if (commitsRes.ok) {
      const commitsJson = (await commitsRes.json()) as {
        sha: string;
        commit: { message: string; author?: { date?: string } };
      }[];
      for (const c of commitsJson) {
        commits.push({
          hash: c.sha.slice(0, 7),
          message: c.commit.message.split('\n')[0].slice(0, 120),
          date: c.commit.author?.date?.slice(0, 10),
        });
      }
    }

    const prioritized = [...allPaths]
      .sort((a, b) => filePriority(b) - filePriority(a))
      .slice(0, 24);

    const MAX_TOTAL_CHARS = 110_000;
    const MAX_FILE_CHARS = 14_000;
    let totalChars = 0;
    let filesTruncated = false;
    const files: RepoFile[] = [];

    const rawFetches = await Promise.all(
      prioritized.map(async (path) => {
        const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/${encodeURIComponent(branch)}/${path
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`;
        const res = await fetch(rawUrl, { headers: { 'User-Agent': 'RepoAudit-Studio' } });
        if (!res.ok) return null;
        const text = await res.text();
        return { path, text };
      })
    );

    for (const item of rawFetches) {
      if (!item) continue;
      if (totalChars >= MAX_TOTAL_CHARS) {
        filesTruncated = true;
        break;
      }
      let content = item.text;
      let truncated = false;
      if (content.length > MAX_FILE_CHARS) {
        content = content.slice(0, MAX_FILE_CHARS) + '\n// [truncated]';
        truncated = true;
        filesTruncated = true;
      }
      totalChars += content.length;
      files.push({ path: item.path, content, truncated });
    }

    if (allPaths.length > prioritized.length) {
      filesTruncated = true;
    }

    const repoInput: RepoInput = {
      repo: metaJson.full_name,
      primaryLanguage: metaJson.language || 'unknown',
      branch,
      homepage: metaJson.homepage || undefined,
      description: metaJson.description || undefined,
      treeComplete,
      filesTruncated,
      fileTree: allPaths.slice(0, 300),
      files,
      commits,
      skippedHints,
    };

    return NextResponse.json({ repo: repoInput });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch repository' },
      { status: 500 }
    );
  }
}
