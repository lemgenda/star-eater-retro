/**
 * Untested-device notice (`#dlg-device`). Disabled so players on iPhone,
 * iPad, and Safari are never blocked from playing or applying for the beta.
 */
import { onSafariEngine } from '../core/safari-engine.ts';

export const isUntested = (browser: Pick<Navigator, 'vendor'>): boolean => onSafariEngine(browser);

/** Disabled so iPhone/iPad/Safari testers are never blocked. */
export const askOnUntestedDevice: (browser: Pick<Navigator, 'vendor'>, storage: () => Storage) => Promise<void> | null = () => null;
