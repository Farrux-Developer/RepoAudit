export type SupportedLang = 'en' | 'ru';

export type ProjectType =
  | 'web-app'
  | 'api'
  | 'library'
  | 'cli'
  | 'mobile'
  | 'monorepo'
  | 'docs-only'
  | 'unknown';

export type AnalysisStatus = 'complete' | 'partial' | 'insufficient_data';

export type SkippedReason =
  | 'minified'
  | 'generated'
  | 'vendored'
  | 'binary'
  | 'truncated'
  | 'unrelated';

export type FindingCategory =
  | 'security'
  | 'architecture'
  | 'documentation'
  | 'cleanliness';

export type FindingSeverity = 'critical' | 'warning' | 'info';

export type FindingConfidence = 'high' | 'medium';

export type FindingTag =
  | 'secrets'
  | 'injection'
  | 'auth'
  | 'crypto'
  | 'config'
  | 'dependencies'
  | 'input-validation'
  | 'error-handling'
  | 'typing'
  | 'tests'
  | 'structure'
  | 'duplication'
  | 'dead-code'
  | 'complexity'
  | 'readme'
  | 'env-docs'
  | 'license'
  | 'ci'
  | 'prompt-injection'
  | 'other';

export interface Finding {
  id: string;
  category: FindingCategory;
  severity: FindingSeverity;
  confidence: FindingConfidence;
  tag: FindingTag;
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
}

export interface Strength {
  title: string;
  file: string;
  evidence: string;
}

export type IntentionalityLabel = 'intentional' | 'mixed' | 'boilerplate';

export interface IntentionalityZone {
  path: string;
  label: IntentionalityLabel;
  reason: string;
  evidence: string;
  finding_ids: string[];
}

export type FileRole =
  | 'entry-point'
  | 'auth'
  | 'payments'
  | 'data-access'
  | 'config'
  | 'ui'
  | 'util'
  | 'test'
  | 'other';

export type RiskLevel = 'high' | 'medium' | 'low';

export interface RiskMapEntry {
  file: string;
  role: FileRole;
  risk_score: number;
  level: RiskLevel;
  drivers: string[];
  reason: string;
}

export type Grade = 'A' | 'B' | 'C' | 'D' | 'F' | 'n/a';

export interface ReadinessCategory {
  name: FindingCategory;
  weight: number;
  score: number;
  basis: string;
}

export type RoadmapPhase = 'now' | 'next' | 'later';

export interface RoadmapStep {
  order: number;
  phase: RoadmapPhase;
  title: string;
  actions: string[];
  files: string[];
  fixes: string[];
  effort_minutes: number;
  expected_score_gain: number;
  done_when: string;
  risk_of_change: 'low' | 'medium' | 'high';
}

export interface Report {
  schema_version: '1.0';
  meta: {
    repo: string;
    primary_language: string;
    project_type: ProjectType;
    analysis_status: AnalysisStatus;
  };
  coverage: {
    files_received: number;
    tree_complete: boolean;
    skipped: { path: string; reason: SkippedReason }[];
    limitations: string[];
  };
  findings: Finding[];
  strengths: Strength[];
  intentionality: {
    score: number;
    score_basis: string;
    zones: IntentionalityZone[];
    cleanup_before_showing: string[];
  };
  risk_map: RiskMapEntry[];
  concentration: {
    top_n: 3;
    share_percent: number;
  };
  readiness: {
    categories: ReadinessCategory[];
    overall_score: number;
    grade: Grade;
    overall_basis: string;
    verdict: string;
  };
  roadmap: RoadmapStep[];
  projection: {
    time_budget_minutes: number;
    minutes_used: number;
    current_score: number;
    projected_score: number;
    basis: string;
  };
  dismissed_signals: {
    signal: string;
    reason: string;
  }[];
}

export interface RefactorCard {
  schema_version: '1.0';
  status: 'ok' | 'not_refactorable' | 'insufficient_data';
  reason: string;
  finding_id: string;
  file: string;
  before: {
    line_start: number;
    line_end: number;
    code: string;
  };
  after: {
    language: string;
    code: string;
  };
  why_old_is_fragile: {
    scenario: string;
    consequence: string;
  }[];
  changes: {
    what: string;
    why: string;
  }[];
  behavior_change: 'none' | 'minor' | 'breaking';
  behavior_note: string;
  new_dependencies: string[];
  how_to_verify: string[];
  assumptions: string[];
}

export type CandidateLevel = 'junior' | 'middle' | 'senior';

export type InterviewCategory =
  | 'design-decision'
  | 'scalability'
  | 'failure-modes'
  | 'security'
  | 'testing'
  | 'trade-offs';

export interface InterviewQuestion {
  id: string;
  category: InterviewCategory;
  difficulty: 'medium' | 'hard';
  question: string;
  anchor: {
    file: string;
    line_start: number;
    line_end: number;
    evidence: string;
  };
  why_they_ask: string;
  strong_answer_covers: string[];
  red_flag: string;
  follow_up: string;
  prep_tip: string;
}

export interface Interview {
  schema_version: '1.0';
  status: 'ok' | 'partial' | 'insufficient_data';
  level: CandidateLevel;
  questions: InterviewQuestion[];
}

export type ReadmeSectionId =
  | 'what'
  | 'features'
  | 'stack'
  | 'run'
  | 'env'
  | 'structure'
  | 'limitations'
  | 'next_steps';

export interface HonestReadme {
  schema_version: '1.0';
  status: 'ok' | 'partial' | 'insufficient_data';
  title: string;
  tagline: string;
  sections: {
    id: ReadmeSectionId;
    title: string;
    body_markdown: string;
    evidence: string[];
  }[];
  changelog: {
    status: 'ok' | 'insufficient_data';
    summary: string;
    entries: {
      type: 'added' | 'changed' | 'fixed' | 'removed' | 'security';
      text: string;
      commit: string;
    }[];
  };
  unverified: {
    claim: string;
    reason: string;
  }[];
  open_questions: string[];
}

export interface RepoFile {
  path: string;
  content: string;
  truncated?: boolean;
}

export interface RepoCommit {
  hash: string;
  message: string;
  date?: string;
}

export interface StaticSignal {
  file: string;
  line: number;
  rule: string;
  snippet: string;
}

export interface RepoInput {
  repo: string;
  primaryLanguage: string;
  branch: string;
  homepage?: string;
  description?: string;
  treeComplete: boolean;
  filesTruncated: boolean;
  fileTree: string[];
  files: RepoFile[];
  commits: RepoCommit[];
  skippedHints?: { path: string; reason: SkippedReason }[];
}

export interface AuditConfig {
  lang: SupportedLang;
  maxFindings: number;
  timeBudgetMin: number;
}
