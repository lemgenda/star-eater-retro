/** How a power reads in the HUD and on its touch button: a status, a text and how full it is. */
import { beamStats } from '../weapons/weapon-stats.ts';
import type { PowerState, World } from '../world/types.ts';
import { t } from './i18n.ts';

export interface BeamView {
  readonly status: string;
  readonly text: string;
  /** 0 to 1: the share of the sweep used, or of the wait still left. */
  readonly heat: number;
}

export function powerText(state: PowerState): string {
  return state.status === 'cooldown' ? t('power.cooldown', { seconds: Math.ceil(state.remaining) }) : t(`power.${state.status}`);
}

export function beamView(world: World): BeamView {
  const beam = world.run.arsenal.beam;
  const stats = beamStats(world);
  const seconds = (s: number): number => Math.ceil(Math.max(0, s));
  switch (beam.status) {
    case 'ready':
      return { status: 'ready', text: t('power.ready'), heat: 0 };
    case 'firing':
      return {
        status: 'active',
        text: t('power.firing', { seconds: seconds(stats.duration - beam.timer) }),
        heat: Math.min(1, beam.timer / stats.duration),
      };
    case 'cooldown':
      return { status: 'cooldown', text: t('power.cooldown', { seconds: seconds(beam.timer) }), heat: Math.min(1, beam.timer / stats.cooldown) };
    case 'locked': {
      const total = stats.cooldown * world.config.arsenal.noseBeam.overheatLock;
      return { status: 'overheated', text: t('power.overheated', { seconds: seconds(beam.timer) }), heat: Math.min(1, beam.timer / total) };
    }
  }
}
