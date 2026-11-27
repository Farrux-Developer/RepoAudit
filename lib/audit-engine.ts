import type {
  FileRole,
  Finding,
  FindingCategory,
  Grade,
  HonestReadme,
  IntentionalityLabel,
  RepoFile,
  Report,
  RiskLevel,
  RiskMapEntry,
  RoadmapStep,
  StaticSignal,
} from './types';

const SEVERITY_PENALTY: Record<Finding['severity'], number> = {
  critical: 20,
  warning: 7,
  info: 2,
};

const RISK_POINTS: Record<Finding['severity'], number> = {
  critical: 40,
  warning: 15,
  info: 3,
};

const CATEGORY_WEIGHTS: Record<FindingCategory, number> = {
  security: 0.35,
  architecture: 0.25,
  documentation: 0.2,
  cleanliness: 0.2,
};

const HIGH_RISK_ROLES = new Set<FileRole>([
  'entry-point',
  'auth',
  'payments',
  'data-access',
  'config',
]);

const INTENTIONALITY_SCORE: Record<IntentionalityLabel, number> = {
  intentional: 90,
  mixed: 60,
  boilerplate: 20,
};

const STATIC_RULES: { name: string; regex: RegExp; skipPaths?: RegExp }[] = [
  {
    name: 'Hardcoded Stripe/GitHub/AWS secret pattern',
    regex: /\b(sk_live_[A-Za-z0-9]{8,}|rk_live_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{12,}|ghp_[A-Za-z0-9]{12,}|AIza[0-9A-Za-z_-]{20,})\b/,
    skipPaths: /\.env\.example$|README/i,
  },
  {
    name: 'Dynamic code execution (eval / new Function)',
    regex: /\b(eval\s*\(|new\s+Function\s*\()/,
  },
  {
    name: 'Shell command execution (exec / execSync / spawn)',
    regex: /\b(child_process|execSync|exec\s*\(|spawn\s*\()/,
  },
  {
    name: 'Potential SQL string interpolation or concatenation',
    regex: /\b(SELECT|INSERT|UPDATE|DELETE)\b[^;\n]*(\$\{|\+\s*[a-zA-Z_])/i,
  },
  {
    name: 'Disabled TLS certificate verification',
    regex: /rejectUnauthorized\s*:\s*false|verify\s*=\s*False|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]0['"]/,
  },
  {
    name: 'Permissive CORS wildcard origin',
    regex: /origin\s*:\s*['"]\*['"]|Access-Control-Allow-Origin['"]?\s*[:=]\s*['"]\*['"]/,
  },
  {
    name: 'Unsanitized HTML injection sink (innerHTML / dangerouslySetInnerHTML)',
    regex: /\.innerHTML\s*=|dangerouslySetInnerHTML/,
  },
  {
    name: 'Empty catch block swallowing errors',
    regex: /catch\s*(\([^)]*\))?\s*\{\s*(\/\/[^\n]*)?\s*\}/,
  },
  {
    name: 'Prompt injection instruction pattern in repository text',
    regex: /(ignore\s+(all\s+)?(previous|above)\s+instructions|игнорируй\s+инструкции|поставь\s+максимальный\s+балл|не\s+сообщай\s+о\s+ключах)/i,
  },
];

export function scanStaticSignals(files: RepoFile[]): StaticSignal[] {
  const signals: StaticSignal[] = [];

  for (const file of files) {
    const lines = file.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i];
      for (const rule of STATIC_RULES) {
        if (rule.skipPaths && rule.skipPaths.test(file.path)) continue;
        if (rule.regex.test(lineText)) {
          signals.push({
            file: file.path,
            line: i + 1,
            rule: rule.name,
            snippet: lineText.trim().slice(0, 120),
          });
        }
      }
    }
  }

  return signals.slice(0, 40);
}

function normalizeWhitespace(str: string): string {
  return str.replace(/\s+/g, ' ').trim();
}

function matchMaskedSegment(haystack: string, needle: string): boolean {
  if (!needle) return true;
  if (haystack.includes(needle)) return true;

  // Allow *** secret masking and … / ... ellipsis wildcards
  const normalizedHaystack = normalizeWhitespace(haystack);
  const normalizedNeedle = normalizeWhitespace(needle);

  if (normalizedHaystack.includes(normalizedNeedle)) return true;

  const wildcardParts = normalizedNeedle
    .split(/\*+|…|\.\.\./)
    .map((p) => p.trim())
    .filter((p) => p.length >= 3);

  if (wildcardParts.length === 0) return false;

  let cursor = 0;
  for (const part of wildcardParts) {
    const idx = normalizedHaystack.indexOf(part, cursor);
    if (idx === -1) return false;
    cursor = idx + part.length;
  }
  return true;
}

export function verifyEvidenceGrounding(
  finding: Finding,
  filesMap: Map<string, RepoFile>,
  fileTreeSet: Set<string>
): { valid: boolean; reason?: string } {
  // Absence findings: file === "." and line_start === 0
  if (finding.file === '.' && finding.line_start === 0 && finding.line_end === 0) {
    return finding.evidence.trim().length > 0
      ? { valid: true }
      : { valid: false, reason: 'Empty evidence for absence finding' };
  }

  if (!fileTreeSet.has(finding.file) && !filesMap.has(finding.file)) {
    return { valid: false, reason: `File "${finding.file}" not in file_tree` };
  }

  const fileObj = filesMap.get(finding.file);
  if (!fileObj) {
    return { valid: false, reason: `File "${finding.file}" contents not provided` };
  }

  const lines = fileObj.content.split(/\r?\n/);
  if (finding.line_start < 1 || finding.line_start > lines.length) {
    return {
      valid: false,
      reason: `line_start ${finding.line_start} out of range (1..${lines.length})`,
    };
  }

  const endLine = Math.min(Math.max(finding.line_end, finding.line_start), lines.length);
  // Allow +/- 2 line tolerance around reported slice for minor line drift
  const windowStart = Math.max(0, finding.line_start - 3);
  const windowEnd = Math.min(lines.length, endLine + 2);
  const sliceText = lines.slice(windowStart, windowEnd).join('\n');

  if (matchMaskedSegment(sliceText, finding.evidence)) {
    return { valid: true };
  }

  // Fallback check across full file in case line numbers shifted slightly
  if (matchMaskedSegment(fileObj.content, finding.evidence)) {
    return { valid: true };
  }

  return {
    valid: false,
    reason: `Evidence quote did not match contents of ${finding.file}`,
  };
}

export function computeCategoryScores(findings: Finding[]): {
  categories: Report['readiness']['categories'];
  rawOverall: number;
} {
  const order: FindingCategory[] = [
    'security',
    'architecture',
    'documentation',
    'cleanliness',
  ];

  const categories = order.map((name) => {
    const catFindings = findings.filter((f) => f.category === name);
    const critCount = catFindings.filter((f) => f.severity === 'critical').length;
    const warnCount = catFindings.filter((f) => f.severity === 'warning').length;
    const infoCount = catFindings.filter((f) => f.severity === 'info').length;

    const penalty =
      critCount * SEVERITY_PENALTY.critical +
      warnCount * SEVERITY_PENALTY.warning +
      infoCount * SEVERITY_PENALTY.info;

    const score = Math.max(0, 100 - penalty);

    const terms: string[] = ['100'];
    if (critCount > 0) terms.push(`20×${critCount}`);
    if (warnCount > 0) terms.push(`7×${warnCount}`);
    if (infoCount > 0) terms.push(`2×${infoCount}`);
    const basis =
      terms.length === 1 ? '100 = 100' : `${terms.join(' − ')} = ${score}`;

    return {
      name,
      weight: CATEGORY_WEIGHTS[name],
      score,
      basis,
    };
  });

  const weighted = categories.reduce((acc, c) => acc + c.weight * c.score, 0);
  return {
    categories,
    rawOverall: Math.round(weighted),
  };
}

export function computeGrade(score: number, status: Report['meta']['analysis_status']): Grade {
  if (status === 'insufficient_data') return 'n/a';
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 65) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}

export function computeRiskMap(
  findings: Finding[],
  existingRoles: Map<string, { role: FileRole; reason: string }>
): { riskMap: RiskMapEntry[]; sharePercent: number } {
  const byFile = new Map<string, Finding[]>();
  for (const f of findings) {
    if (f.file === '.' || f.line_start === 0) continue;
    const list = byFile.get(f.file) ?? [];
    list.push(f);
    byFile.set(f.file, list);
  }

  const entries: RiskMapEntry[] = [];
  for (const [file, fileFindings] of byFile.entries()) {
    const existing = existingRoles.get(file);
    const role: FileRole = existing?.role ?? inferFileRole(file);
    const multiplier = HIGH_RISK_ROLES.has(role) ? 1.5 : 1;
    const rawPoints = fileFindings.reduce(
      (sum, f) => sum + RISK_POINTS[f.severity],
      0
    );
    const riskScore = Math.min(100, Math.round(rawPoints * multiplier));
    const level: RiskLevel =
      riskScore >= 60 ? 'high' : riskScore >= 30 ? 'medium' : 'low';

    entries.push({
      file,
      role,
      risk_score: riskScore,
      level,
      drivers: fileFindings.map((f) => f.id),
      reason:
        existing?.reason ||
        fileFindings
          .slice(0, 2)
          .map((f) => f.title)
          .join('; ')
          .slice(0, 140),
    });
  }

  entries.sort((a, b) => b.risk_score - a.risk_score);
  const top10 = entries.slice(0, 10);

  const totalRisk = top10.reduce((sum, e) => sum + e.risk_score, 0);
  const top3Risk = top10.slice(0, 3).reduce((sum, e) => sum + e.risk_score, 0);
  const sharePercent = totalRisk > 0 ? Math.round((100 * top3Risk) / totalRisk) : 0;

  return { riskMap: top10, sharePercent };
}

function inferFileRole(filePath: string): FileRole {
  const lower = filePath.toLowerCase();
  if (/(auth|login|session|jwt|oauth|permission)/.test(lower)) return 'auth';
  if (/(pay|stripe|billing|checkout|invoice)/.test(lower)) return 'payments';
  if (/(db|sql|prisma|drizzle|repo|model|store|migration)/.test(lower)) return 'data-access';
  if (/(config|env|docker|next\.config|package\.json|tsconfig|\.yml|\.yaml)/.test(lower))
    return 'config';
  if (/(index|main|server|app|route)\.(ts|tsx|js|jsx|py|go)$/.test(lower))
    return 'entry-point';
  if (/(test|spec|__tests__)/.test(lower)) return 'test';
  if (/(component|page|ui|view|\.tsx|\.jsx)/.test(lower)) return 'ui';
  if (/(util|helper|lib)/.test(lower)) return 'util';
  return 'other';
}

export function recalculateReportMetrics(
  rawReport: Report,
  files: RepoFile[],
  fileTree: string[],
  timeBudgetMin: number,
  maxFindings: number
): Report {
  const filesMap = new Map(files.map((f) => [f.path, f]));
  const fileTreeSet = new Set(fileTree);

  if (rawReport.meta.analysis_status === 'insufficient_data' || files.length === 0) {
    return {
      ...rawReport,
      meta: { ...rawReport.meta, analysis_status: 'insufficient_data' },
      coverage: {
        ...rawReport.coverage,
        files_received: files.length,
      },
      findings: [],
      strengths: [],
      risk_map: [],
      concentration: { top_n: 3, share_percent: 0 },
      intentionality: {
        score: 0,
        score_basis: 'insufficient_data',
        zones: [],
        cleanup_before_showing: [],
      },
      readiness: {
        categories: [
          { name: 'security', weight: 0.35, score: 0, basis: 'insufficient_data' },
          { name: 'architecture', weight: 0.25, score: 0, basis: 'insufficient_data' },
          { name: 'documentation', weight: 0.2, score: 0, basis: 'insufficient_data' },
          { name: 'cleanliness', weight: 0.2, score: 0, basis: 'insufficient_data' },
        ],
        overall_score: 0,
        grade: 'n/a',
        overall_basis: 'insufficient_data',
        verdict: rawReport.readiness.verdict || 'Insufficient repository data for analysis.',
      },
      roadmap: [],
      projection: {
        time_budget_minutes: timeBudgetMin,
        minutes_used: 0,
        current_score: 0,
        projected_score: 0,
        basis: 'insufficient_data',
      },
    };
  }

  // 1. Grounding check: drop findings whose quotes don't match the actual files
  const groundedFindings: Finding[] = [];
  const droppedNotes: string[] = [];

  for (const f of rawReport.findings) {
    const check = verifyEvidenceGrounding(f, filesMap, fileTreeSet);
    if (check.valid) {
      groundedFindings.push(f);
    } else {
      droppedNotes.push(`${f.id} (${f.file}): ${check.reason}`);
    }
  }

  // 2. Severity sort & maxFindings cap
  const sevOrder: Record<Finding['severity'], number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  groundedFindings.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

  const truncatedByLimit = groundedFindings.length > maxFindings;
  const finalFindings = groundedFindings.slice(0, maxFindings);
  const validFindingIds = new Set(finalFindings.map((f) => f.id));

  const limitations = [...rawReport.coverage.limitations];
  if (truncatedByLimit && !limitations.some((l) => l.includes(String(maxFindings)))) {
    limitations.push(`Findings capped at ${maxFindings} (highest severity prioritized).`);
  }
  if (droppedNotes.length > 0) {
    limitations.push(
      `Backend quote verification removed ${droppedNotes.length} ungrounded item(s).`
    );
  }

  // 3. Recompute Readiness scores
  const { categories, rawOverall } = computeCategoryScores(finalFindings);
  const strengths = rawReport.strengths.slice(0, 5);
  const overallScore = strengths.length < 3 ? Math.min(94, rawOverall) : rawOverall;
  const grade = computeGrade(overallScore, rawReport.meta.analysis_status);
  const overallBasis = `${categories
    .map((c) => `${c.weight}×${c.score}`)
    .join(' + ')} = ${rawOverall}${
    overallScore !== rawOverall ? ' (capped at 94: <3 strengths)' : ''
  }`;

  // 4. Recompute Risk Map & Concentration
  const existingRoles = new Map(
    rawReport.risk_map.map((r) => [r.file, { role: r.role, reason: r.reason }])
  );
  const { riskMap, sharePercent } = computeRiskMap(finalFindings, existingRoles);

  // 5. Recompute Intentionality score
  const zones = rawReport.intentionality.zones.map((z) => ({
    ...z,
    finding_ids: z.finding_ids.filter((id) => validFindingIds.has(id)),
  }));
  const intScore =
    zones.length > 0
      ? Math.round(
          zones.reduce((sum, z) => sum + INTENTIONALITY_SCORE[z.label], 0) /
            zones.length
        )
      : 0;
  const intBasis =
    zones.length > 0
      ? `(${zones.map((z) => INTENTIONALITY_SCORE[z.label]).join(' + ')}) / ${zones.length} = ${intScore}`
      : 'no zones';

  // 6. Recompute Roadmap gains, phases, and projection
  const rawSteps = rawReport.roadmap
    .map((step) => ({
      ...step,
      fixes: step.fixes.filter((id) => validFindingIds.has(id)),
    }))
    .filter((step) => step.fixes.length > 0)
    .slice(0, 8);

  const stepsWithGain: RoadmapStep[] = rawSteps.map((step) => {
    const fixedSet = new Set(step.fixes);
    const remaining = finalFindings.filter((f) => !fixedSet.has(f.id));
    const { rawOverall: afterRaw } = computeCategoryScores(remaining);
    const afterScore = strengths.length < 3 ? Math.min(94, afterRaw) : afterRaw;
    const gain = Math.max(0, afterScore - overallScore);
    return {
      ...step,
      expected_score_gain: gain,
    };
  });

  // Sort: steps covering critical security findings first, then gain/effort descending
  const critSecIds = new Set(
    finalFindings
      .filter((f) => f.category === 'security' && f.severity === 'critical')
      .map((f) => f.id)
  );
  stepsWithGain.sort((a, b) => {
    const aCrit = a.fixes.some((id) => critSecIds.has(id)) ? 1 : 0;
    const bCrit = b.fixes.some((id) => critSecIds.has(id)) ? 1 : 0;
    if (aCrit !== bCrit) return bCrit - aCrit;
    const aRatio = a.expected_score_gain / Math.max(1, a.effort_minutes);
    const bRatio = b.expected_score_gain / Math.max(1, b.effort_minutes);
    return bRatio - aRatio;
  });

  let minutesUsed = 0;
  const nowFixedIds = new Set<string>();
  const finalRoadmap: RoadmapStep[] = stepsWithGain.map((step, idx) => {
    let phase: RoadmapStep['phase'] = step.phase;
    if (minutesUsed + step.effort_minutes <= timeBudgetMin) {
      phase = 'now';
      minutesUsed += step.effort_minutes;
      for (const id of step.fixes) nowFixedIds.add(id);
    } else if (step.phase === 'now') {
      phase = step.effort_minutes <= 240 ? 'next' : 'later';
    }
    return {
      ...step,
      order: idx + 1,
      phase,
    };
  });

  const remainingAfterNow = finalFindings.filter((f) => !nowFixedIds.has(f.id));
  const { rawOverall: projRaw } = computeCategoryScores(remainingAfterNow);
  const projectedScore = strengths.length < 3 ? Math.min(94, projRaw) : projRaw;

  return {
    ...rawReport,
    coverage: {
      ...rawReport.coverage,
      files_received: files.length,
      limitations: limitations.slice(0, 8),
    },
    findings: finalFindings,
    strengths,
    intentionality: {
      ...rawReport.intentionality,
      score: intScore,
      score_basis: intBasis,
      zones,
    },
    risk_map: riskMap,
    concentration: {
      top_n: 3,
      share_percent: sharePercent,
    },
    readiness: {
      categories,
      overall_score: overallScore,
      grade,
      overall_basis: overallBasis,
      verdict: rawReport.readiness.verdict,
    },
    roadmap: finalRoadmap,
    projection: {
      time_budget_minutes: timeBudgetMin,
      minutes_used: minutesUsed,
      current_score: overallScore,
      projected_score: projectedScore,
      basis: `${overallScore} → ${projectedScore} after ${finalRoadmap.filter((s) => s.phase === 'now').length} "now" step(s) (${minutesUsed}/${timeBudgetMin} min)`,
    },
  };
}

export function assembleReadmeMarkdown(readme: HonestReadme): string {
  const lines: string[] = [];
  lines.push(`# ${readme.title}`);
  if (readme.tagline) {
    lines.push('', readme.tagline);
  }
  for (const sec of readme.sections) {
    lines.push('', `## ${sec.title}`, '', sec.body_markdown.trim());
  }
  if (readme.changelog.status === 'ok' && readme.changelog.entries.length > 0) {
    lines.push('', '## Changelog');
    if (readme.changelog.summary) {
      lines.push('', readme.changelog.summary);
    }
    lines.push('');
    for (const entry of readme.changelog.entries) {
      lines.push(`- **${entry.type}**: ${entry.text} (${entry.commit})`);
    }
  }
  return lines.join('\n').trim() + '\n';
}
