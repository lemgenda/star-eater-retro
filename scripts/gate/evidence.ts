/**
 * What the browser gate finds, and where its pictures go. Every part of the gate adds to
 * these lists; `scripts/validate-browser.ts` writes the report.
 */
import { join, relative } from 'node:path';
import type { Page } from 'playwright';

export const root = join(import.meta.dirname, '..', '..');
/** The scenes have a check of their own (`scripts/cut-scenes.ts`); everywhere else they would only take time. */
export const NO_SCENES = '?cutscenes=off';
const RUN_ID = new Date().toISOString().replaceAll(/[:.]/gu, '-');
export const SHOTS = join(root, 'test-results', 'browser-gate', RUN_ID);

interface ShipFixtureControls { hull: number; shield: number; engine: number; projDmg: number; projRate: number; projRange: number; projSpeed: number; beamDmg: number; beamWidth: number; beamReach: number; beamSpeed: number; ionPower: number }

export const productionShipFixtures = new Map<string, { signature: string; controls: ShipFixtureControls }>();
export const problems: string[] = [];
export const warnings: string[] = [];
export const expectedWarnings: string[] = [];
export const bossFights: { locale: string; boss: string; attacked: boolean; fightTime: number; due: number; seconds: number; fps: number }[] = [];
export const stage1Scenarios: { name: string; passed: boolean; screenshot: string }[] = [];

export function recordStage1Scenario(name: string, passed: boolean, screenshot: string, detail: string): void {
  stage1Scenarios.push({ name, passed, screenshot: relative(root, screenshot) });
  if (!passed) problems.push(`${name}: ${detail}`);
}

/** Record runtime failures of a page under a label. */
export function watch(page: Page, label: string): void {
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${label}: console.error: ${message.text()}`);
    if (message.type() === 'warning') {
      const text = `${label}: console.warn: ${message.text()}`;
      if (message.text().includes('ship.futuristicSheetLoadFailed') && message.text().includes('synthetic transient Futuristic player-sheet decode failure')) {
        expectedWarnings.push(text);
      } else {
        warnings.push(text);
        problems.push(text);
      }
    }
  });
  page.on('pageerror', (error) => problems.push(`${label}: page error: ${error.message}`));
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText ?? 'browser reported no failure detail';
    problems.push(`${label}: ${request.method()} ${request.resourceType()} request failed (${failure}): ${request.url()}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${label}: HTTP ${String(response.status())}: ${response.url()}`);
  });
}
