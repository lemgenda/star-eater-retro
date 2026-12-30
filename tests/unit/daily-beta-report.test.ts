import { describe, expect, it } from 'vitest';
import {
  buildDailyReport,
  dailyReportId,
  extractChangelogEntries,
  extractCommitEntries,
  toInsertSql,
} from '../../scripts/daily-beta-report.ts';
import { createdMessageSchema } from '../../shared/messages-contract.ts';

const SAMPLE_README = `
## Changelog

### [v0.135.0] - 2026-12-30

#### Features & Architecture (v0.135.0)

- **[FEAT] Hangar: Quadratic Mastery Curve**
  (\`js/modules/hangar/mastery-curve.ts\`)

#### Pathologies & Remediations (v0.135.0)

- **[PATHOLOGY-NEW] Beam Shooter Reach Too Long**
  (\`data/enemies.json\`)

### [v0.134.0] - 2026-12-29

- **[FEAT] Earlier Day Change**
`;

describe('daily-beta-report', () => {
  it('generates a deterministic valid UUID per day', () => {
    const a = dailyReportId('2026-12-30');
    const b = dailyReportId('2026-12-30');
    const c = dailyReportId('2026-12-31');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(() => createdMessageSchema.parse({ id: a })).not.toThrow();
  });

  it('extracts only the requested day from changelog markdown', () => {
    expect(extractChangelogEntries(SAMPLE_README, '2026-12-30')).toEqual({
      features: ['Hangar: Quadratic Mastery Curve'],
      fixes: ['Beam Shooter Reach Too Long'],
    });
    expect(extractChangelogEntries(SAMPLE_README, '2026-12-28')).toEqual({ features: [], fixes: [] });
  });

  it('categorizes git commit subjects as a fallback', () => {
    expect(
      extractCommitEntries([
        'feat: add scheduling (v0.136.0)',
        'fix(touch): stop zoom glitch (v0.134.1)',
        'Merge branch main',
        'docs: note schedule',
      ]),
    ).toEqual({
      features: ['add scheduling'],
      fixes: ['stop zoom glitch'],
    });
  });

  it('returns null on empty days and emits escaped idempotent SQL targeting testers at 00:05 UTC', () => {
    expect(buildDailyReport('2026-12-30', '2026-12-31', [], [])).toBeNull();
    const report = buildDailyReport(
      '2026-12-30',
      '2026-12-31',
      ["Player's hangar bar updates faster"],
      ['Beam shooter reach trimmed'],
      Date.parse('2026-12-31T00:05:10.000Z'),
    );
    expect(report).not.toBeNull();
    if (report === null) return;
    expect(report.publishAt).toBe(Date.parse('2026-12-31T00:05:00.000Z'));
    expect(report.bodyEn).toContain("Player's hangar bar updates faster");
    const sql = toInsertSql(report);
    expect(sql).toContain('INSERT OR IGNORE INTO messages');
    expect(sql).toContain(`'["tester"]'`);
    expect(sql).toContain("Player''s hangar bar updates faster");
  });
});
