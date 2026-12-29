/** The checklist of the final audit and its reports name the same findings, with the same boxes ticked. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const AUDITS = join(process.cwd(), 'docs', 'audits');
const checklist = readFileSync(join(AUDITS, 'checklist.md'), 'utf8');

/** `C7 done` or `C7 open` for each finding; the numbers N of the balance stand in a table of the report. */
const findings = (text: string): string[] =>
  [...text.matchAll(/^- \[(?<box>[ x])\] \*\*(?<id>[A-MO-Z]\d+)\./gm)].map(({ groups }) => `${groups?.['id'] ?? ''} ${groups?.['box'] === 'x' ? 'done' : 'open'}`);

const stages = checklist.split(/^## (?=S\d)/m).slice(1);
const reports = [...checklist.matchAll(/^\| (?<stage>S\d) .*?`(?<file>\d\d-[\w-]+\.md)`/gm)].map(({ groups }) => [groups?.['stage'] ?? '', groups?.['file'] ?? ''] as const);

describe('checklist of the final audit', () => {
  const written = readdirSync(AUDITS).filter((file) => file !== 'checklist.md');

  it('lists every report', () => {
    expect(reports.map(([, file]) => file)).toEqual(expect.arrayContaining(written));
  });

  it.each(reports.filter(([, file]) => written.includes(file)))('%s has the findings of %s, with the same boxes', (stage, file) => {
    const section = stages.find((text) => text.startsWith(stage)) ?? '';
    const found = findings(readFileSync(join(AUDITS, file), 'utf8'));
    expect(found.length).toBeGreaterThan(0);
    expect(findings(section).sort()).toEqual(found.sort());
  });
});
