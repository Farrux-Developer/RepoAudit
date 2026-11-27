import { z } from 'zod';

export const FindingSchema = z.object({
  id: z.string(),
  category: z.enum(['security', 'architecture', 'documentation', 'cleanliness']),
  severity: z.enum(['critical', 'warning', 'info']),
  confidence: z.enum(['high', 'medium']),
  tag: z.enum([
    'secrets',
    'injection',
    'auth',
    'crypto',
    'config',
    'dependencies',
    'input-validation',
    'error-handling',
    'typing',
    'tests',
    'structure',
    'duplication',
    'dead-code',
    'complexity',
    'readme',
    'env-docs',
    'license',
    'ci',
    'prompt-injection',
    'other',
  ]),
  title: z.string(),
  file: z.string(),
  line_start: z.number().int().min(0),
  line_end: z.number().int().min(0),
  also_in: z.array(z.string()),
  evidence: z.string(),
  problem: z.string(),
  impact: z.string(),
  fix: z.string(),
  effort_minutes: z.number().min(1).max(240),
});

export const ReportSchema = z.object({
  schema_version: z.literal('1.0'),
  meta: z.object({
    repo: z.string(),
    primary_language: z.string(),
    project_type: z.enum([
      'web-app',
      'api',
      'library',
      'cli',
      'mobile',
      'monorepo',
      'docs-only',
      'unknown',
    ]),
    analysis_status: z.enum(['complete', 'partial', 'insufficient_data']),
  }),
  coverage: z.object({
    files_received: z.number().int().min(0),
    tree_complete: z.boolean(),
    skipped: z.array(
      z.object({
        path: z.string(),
        reason: z.enum([
          'minified',
          'generated',
          'vendored',
          'binary',
          'truncated',
          'unrelated',
        ]),
      })
    ),
    limitations: z.array(z.string()),
  }),
  findings: z.array(FindingSchema),
  strengths: z.array(
    z.object({
      title: z.string(),
      file: z.string(),
      evidence: z.string(),
    })
  ),
  intentionality: z.object({
    score: z.number(),
    score_basis: z.string(),
    zones: z.array(
      z.object({
        path: z.string(),
        label: z.enum(['intentional', 'mixed', 'boilerplate']),
        reason: z.string(),
        evidence: z.string(),
        finding_ids: z.array(z.string()),
      })
    ),
    cleanup_before_showing: z.array(z.string()),
  }),
  risk_map: z.array(
    z.object({
      file: z.string(),
      role: z.enum([
        'entry-point',
        'auth',
        'payments',
        'data-access',
        'config',
        'ui',
        'util',
        'test',
        'other',
      ]),
      risk_score: z.number(),
      level: z.enum(['high', 'medium', 'low']),
      drivers: z.array(z.string()),
      reason: z.string(),
    })
  ),
  concentration: z.object({
    top_n: z.literal(3),
    share_percent: z.number(),
  }),
  readiness: z.object({
    categories: z.array(
      z.object({
        name: z.enum(['security', 'architecture', 'documentation', 'cleanliness']),
        weight: z.number(),
        score: z.number(),
        basis: z.string(),
      })
    ),
    overall_score: z.number(),
    grade: z.enum(['A', 'B', 'C', 'D', 'F', 'n/a']),
    overall_basis: z.string(),
    verdict: z.string(),
  }),
  roadmap: z.array(
    z.object({
      order: z.number().int(),
      phase: z.enum(['now', 'next', 'later']),
      title: z.string(),
      actions: z.array(z.string()),
      files: z.array(z.string()),
      fixes: z.array(z.string()),
      effort_minutes: z.number(),
      expected_score_gain: z.number(),
      done_when: z.string(),
      risk_of_change: z.enum(['low', 'medium', 'high']),
    })
  ),
  projection: z.object({
    time_budget_minutes: z.number(),
    minutes_used: z.number(),
    current_score: z.number(),
    projected_score: z.number(),
    basis: z.string(),
  }),
  dismissed_signals: z.array(
    z.object({
      signal: z.string(),
      reason: z.string(),
    })
  ),
});

export const RefactorCardSchema = z.object({
  schema_version: z.literal('1.0'),
  status: z.enum(['ok', 'not_refactorable', 'insufficient_data']),
  reason: z.string(),
  finding_id: z.string(),
  file: z.string(),
  before: z.object({
    line_start: z.number().int().min(0),
    line_end: z.number().int().min(0),
    code: z.string(),
  }),
  after: z.object({
    language: z.string(),
    code: z.string(),
  }),
  why_old_is_fragile: z.array(
    z.object({
      scenario: z.string(),
      consequence: z.string(),
    })
  ),
  changes: z.array(
    z.object({
      what: z.string(),
      why: z.string(),
    })
  ),
  behavior_change: z.enum(['none', 'minor', 'breaking']),
  behavior_note: z.string(),
  new_dependencies: z.array(z.string()),
  how_to_verify: z.array(z.string()),
  assumptions: z.array(z.string()),
});

export const InterviewSchema = z.object({
  schema_version: z.literal('1.0'),
  status: z.enum(['ok', 'partial', 'insufficient_data']),
  level: z.enum(['junior', 'middle', 'senior']),
  questions: z.array(
    z.object({
      id: z.string(),
      category: z.enum([
        'design-decision',
        'scalability',
        'failure-modes',
        'security',
        'testing',
        'trade-offs',
      ]),
      difficulty: z.enum(['medium', 'hard']),
      question: z.string(),
      anchor: z.object({
        file: z.string(),
        line_start: z.number().int().min(0),
        line_end: z.number().int().min(0),
        evidence: z.string(),
      }),
      why_they_ask: z.string(),
      strong_answer_covers: z.array(z.string()),
      red_flag: z.string(),
      follow_up: z.string(),
      prep_tip: z.string(),
    })
  ),
});

export const HonestReadmeSchema = z.object({
  schema_version: z.literal('1.0'),
  status: z.enum(['ok', 'partial', 'insufficient_data']),
  title: z.string(),
  tagline: z.string(),
  sections: z.array(
    z.object({
      id: z.enum([
        'what',
        'features',
        'stack',
        'run',
        'env',
        'structure',
        'limitations',
        'next_steps',
      ]),
      title: z.string(),
      body_markdown: z.string(),
      evidence: z.array(z.string()),
    })
  ),
  changelog: z.object({
    status: z.enum(['ok', 'insufficient_data']),
    summary: z.string(),
    entries: z.array(
      z.object({
        type: z.enum(['added', 'changed', 'fixed', 'removed', 'security']),
        text: z.string(),
        commit: z.string(),
      })
    ),
  }),
  unverified: z.array(
    z.object({
      claim: z.string(),
      reason: z.string(),
    })
  ),
  open_questions: z.array(z.string()),
});

export const REPORT_SCHEMA_TEXT = `interface Report {
  schema_version: "1.0";
  meta: {
    repo: string;
    primary_language: string;
    project_type: "web-app" | "api" | "library" | "cli" | "mobile" | "monorepo" | "docs-only" | "unknown";
    analysis_status: "complete" | "partial" | "insufficient_data";
  };
  coverage: {
    files_received: number;
    tree_complete: boolean;
    skipped: { path: string; reason: "minified" | "generated" | "vendored" | "binary" | "truncated" | "unrelated" }[];
    limitations: string[];
  };
  findings: {
    id: string;
    category: "security" | "architecture" | "documentation" | "cleanliness";
    severity: "critical" | "warning" | "info";
    confidence: "high" | "medium";
    tag: "secrets" | "injection" | "auth" | "crypto" | "config" | "dependencies" | "input-validation" | "error-handling" | "typing" | "tests" | "structure" | "duplication" | "dead-code" | "complexity" | "readme" | "env-docs" | "license" | "ci" | "prompt-injection" | "other";
    title: string;
    file: string;
    line_start: number;
    line_end: number;
    also_in: string[];
    evidence: string;
    problem: string;
    impact: string;
    fix: string;
    effort_minutes: number;
  }[];
  strengths: { title: string; file: string; evidence: string }[];
  intentionality: {
    score: number;
    score_basis: string;
    zones: { path: string; label: "intentional" | "mixed" | "boilerplate"; reason: string; evidence: string; finding_ids: string[] }[];
    cleanup_before_showing: string[];
  };
  risk_map: {
    file: string;
    role: "entry-point" | "auth" | "payments" | "data-access" | "config" | "ui" | "util" | "test" | "other";
    risk_score: number;
    level: "high" | "medium" | "low";
    drivers: string[];
    reason: string;
  }[];
  concentration: { top_n: 3; share_percent: number };
  readiness: {
    categories: { name: "security" | "architecture" | "documentation" | "cleanliness"; weight: number; score: number; basis: string }[];
    overall_score: number;
    grade: "A" | "B" | "C" | "D" | "F" | "n/a";
    overall_basis: string;
    verdict: string;
  };
  roadmap: {
    order: number;
    phase: "now" | "next" | "later";
    title: string;
    actions: string[];
    files: string[];
    fixes: string[];
    effort_minutes: number;
    expected_score_gain: number;
    done_when: string;
    risk_of_change: "low" | "medium" | "high";
  }[];
  projection: { time_budget_minutes: number; minutes_used: number; current_score: number; projected_score: number; basis: string };
  dismissed_signals: { signal: string; reason: string }[];
}`;

export const REFACTOR_SCHEMA_TEXT = `interface RefactorCard {
  schema_version: "1.0";
  status: "ok" | "not_refactorable" | "insufficient_data";
  reason: string;
  finding_id: string;
  file: string;
  before: { line_start: number; line_end: number; code: string };
  after: { language: string; code: string };
  why_old_is_fragile: { scenario: string; consequence: string }[];
  changes: { what: string; why: string }[];
  behavior_change: "none" | "minor" | "breaking";
  behavior_note: string;
  new_dependencies: string[];
  how_to_verify: string[];
  assumptions: string[];
}`;

export const INTERVIEW_SCHEMA_TEXT = `interface Interview {
  schema_version: "1.0";
  status: "ok" | "partial" | "insufficient_data";
  level: "junior" | "middle" | "senior";
  questions: {
    id: string;
    category: "design-decision" | "scalability" | "failure-modes" | "security" | "testing" | "trade-offs";
    difficulty: "medium" | "hard";
    question: string;
    anchor: { file: string; line_start: number; line_end: number; evidence: string };
    why_they_ask: string;
    strong_answer_covers: string[];
    red_flag: string;
    follow_up: string;
    prep_tip: string;
  }[];
}`;

export const README_SCHEMA_TEXT = `interface HonestReadme {
  schema_version: "1.0";
  status: "ok" | "partial" | "insufficient_data";
  title: string;
  tagline: string;
  sections: {
    id: "what" | "features" | "stack" | "run" | "env" | "structure" | "limitations" | "next_steps";
    title: string;
    body_markdown: string;
    evidence: string[];
  }[];
  changelog: {
    status: "ok" | "insufficient_data";
    summary: string;
    entries: { type: "added" | "changed" | "fixed" | "removed" | "security"; text: string; commit: string }[];
  };
  unverified: { claim: string; reason: string }[];
  open_questions: string[];
}`;
