/**
 * Builds the daily 00:05 beta-tester announcement from the previous UTC day's
 * README.md Changelog entries (falling back to git commit subjects when no
 * dated changelog headings match). Emits an idempotent SQL file for
 * `wrangler d1 execute --file=...`, or prints JSON with `--dry-run`.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DAY_MS } from '../shared/durations.ts';
import { MESSAGE_BODY_MAX, MESSAGE_TITLE_MAX } from '../shared/messages-contract.ts';

const REPORT_EXPIRES_DAYS = 7;

export interface DailyReportPayload {
  readonly id: string;
  readonly day: string;
  readonly titleEn: string;
  readonly bodyEn: string;
  readonly titleHr: string;
  readonly bodyHr: string;
  readonly publishAt: number;
  readonly expiresAt: number;
  readonly createdAt: number;
}

/** Deterministic UUIDv4-formatted id so re-running the same day is idempotent. */
export function dailyReportId(day: string): string {
  const bytes = createHash('sha256').update(`daily-beta-report:${day}`).digest().subarray(0, 16);
  const b6 = bytes[6] ?? 0;
  const b8 = bytes[8] ?? 0;
  bytes[6] = (b6 & 0x0f) | 0x40;
  bytes[8] = (b8 & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/** Format UTC date as YYYY-MM-DD. */
export function utcDateString(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Parse `[FEAT]` and `[PATHOLOGY-...]` titles under `### [vX.Y.Z] - YYYY-MM-DD`. */
export function extractChangelogEntries(markdown: string, day: string): { features: string[]; fixes: string[] } {
  const features: string[] = [];
  const fixes: string[] = [];
  const heading = new RegExp(`^### \\[v[^\\]]+\\] - ${day}\\s*$`);
  let inDay = false;
  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith('### [')) {
      inDay = heading.test(line);
      continue;
    }
    if (!inDay) continue;
    const feat = /^- \*\*\[FEAT\]\s+(.+?)\*\*/.exec(line);
    if (feat?.[1] !== undefined) {
      features.push(cleanMarkdown(feat[1]));
      continue;
    }
    const fix = /^- \*\*\[PATHOLOGY-[^\]]+\]\s+(.+?)\*\*/.exec(line);
    if (fix?.[1] !== undefined) fixes.push(cleanMarkdown(fix[1]));
  }
  return { features, fixes };
}

/** Categorize single-line git commit subjects when no dated changelog heading matched. */
export function extractCommitEntries(subjects: readonly string[]): { features: string[]; fixes: string[] } {
  const features: string[] = [];
  const fixes: string[] = [];
  for (const raw of subjects) {
    const line = raw.trim();
    if (line === '' || line.startsWith('Merge ')) continue;
    const stripped = line.replace(/\s*\(v\d+\.\d+\.\d+\)\s*$/, '');
    if (/^fix(\([^)]+\))?:\s*/i.test(stripped)) {
      fixes.push(stripped.replace(/^fix(\([^)]+\))?:\s*/i, ''));
    } else if (/^feat(\([^)]+\))?:\s*/i.test(stripped)) {
      features.push(stripped.replace(/^feat(\([^)]+\))?:\s*/i, ''));
    }
  }
  return { features, fixes };
}

function cleanMarkdown(text: string): string {
  return text.replaceAll('`', '').replaceAll(/\s+/g, ' ').trim();
}

function fitBody(lines: readonly string[]): string {
  const out: string[] = [];
  let length = 0;
  for (const line of lines) {
    const next = out.length === 0 ? line.length : length + 1 + line.length;
    if (next > MESSAGE_BODY_MAX - 4) {
      if (out.length < lines.length) out.push('...');
      break;
    }
    out.push(line);
    length = next;
  }
  return out.join('\n').slice(0, MESSAGE_BODY_MAX);
}

/** Build the daily announcement payload for `reportDay` (YYYY-MM-DD), or null if empty. */
export function buildDailyReport(
  reportDay: string,
  publishDay: string,
  features: readonly string[],
  fixes: readonly string[],
  now = Date.now(),
): DailyReportPayload | null {
  if (features.length === 0 && fixes.length === 0) return null;
  const linesEn: string[] = [`Development summary for ${reportDay}:`];
  const linesHr: string[] = [`Pregled razvoja za ${reportDay}:`];
  if (features.length > 0) {
    linesEn.push('', 'Improvements:');
    linesHr.push('', 'Poboljšanja:');
    for (const item of features) {
      linesEn.push(`- ${item}`);
      linesHr.push(`- ${item}`);
    }
  }
  if (fixes.length > 0) {
    linesEn.push('', 'Fixes:');
    linesHr.push('', 'Ispravci:');
    for (const item of fixes) {
      linesEn.push(`- ${item}`);
      linesHr.push(`- ${item}`);
    }
  }
  const publishAt = Date.parse(`${publishDay}T00:05:00.000Z`);
  return {
    id: dailyReportId(reportDay),
    day: reportDay,
    titleEn: `Daily beta update (${reportDay})`.slice(0, MESSAGE_TITLE_MAX),
    bodyEn: fitBody(linesEn),
    titleHr: `Dnevni beta izvještaj (${reportDay})`.slice(0, MESSAGE_TITLE_MAX),
    bodyHr: fitBody(linesHr),
    publishAt,
    expiresAt: publishAt + REPORT_EXPIRES_DAYS * DAY_MS,
    createdAt: now,
  };
}

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/** Emit an idempotent SQL insert for Cloudflare D1 (`wrangler d1 execute --file=...`). */
export function toInsertSql(report: DailyReportPayload): string {
  return (
    'INSERT OR IGNORE INTO messages ' +
    '(id, kind, target_roles, target_ranks, target_match, recipient_id, title_en, body_en, title_hr, body_hr, pinned, publish_at, expires_at, active, created_by, created_at) ' +
    `VALUES (${sqlString(report.id)}, 'announcement', '["tester"]', NULL, 'all', NULL, ` +
    `${sqlString(report.titleEn)}, ${sqlString(report.bodyEn)}, ${sqlString(report.titleHr)}, ${sqlString(report.bodyHr)}, ` +
    `1, ${String(report.publishAt)}, ${String(report.expiresAt)}, 1, NULL, ${String(report.createdAt)});\n`
  );
}

function parseArg(name: string): string | null {
  const prefix = `--${name}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found === undefined ? null : found.slice(prefix.length);
}

function readDayCommits(day: string): string[] {
  const out = execFileSync('git', ['log', '--no-merges', `--since=${day}T00:00:00Z`, `--until=${day}T23:59:59Z`, '--format=%s'], {
    encoding: 'utf8',
  });
  return out.split(/\r?\n/).filter((line) => line.trim() !== '');
}

function main(): void {
  const now = Date.now();
  const today = parseArg('publish-day') ?? utcDateString(now);
  const reportDay = parseArg('day') ?? utcDateString(Date.parse(`${today}T00:00:00.000Z`) - DAY_MS);
  const dryRun = process.argv.includes('--dry-run');
  const sqlOut = parseArg('sql-out');

  const readme = readFileSync('README.md', 'utf8');
  let entries = extractChangelogEntries(readme, reportDay);
  if (entries.features.length === 0 && entries.fixes.length === 0) {
    entries = extractCommitEntries(readDayCommits(reportDay));
  }
  const report = buildDailyReport(reportDay, today, entries.features, entries.fixes, now);
  if (report === null) {
    process.stdout.write(`No improvements or fixes recorded for ${reportDay}; skipping.\n`);
    return;
  }
  if (sqlOut !== null) {
    writeFileSync(sqlOut, toInsertSql(report), 'utf8');
    process.stdout.write(`Wrote daily report SQL for ${reportDay} (${report.id}) to ${sqlOut}\n`);
  }
  if (dryRun || sqlOut === null) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
