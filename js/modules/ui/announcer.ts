/** Polite live region, at most one message per 500 ms (spec 16). */
import type { TokenKind } from '../../../shared/progress-contract.ts';
import { PERK_TEXT } from './perk-text.ts';
import type { EventBus } from '../core/event-bus.ts';
import type { GameEvents } from '../world/events.ts';
import { t } from './i18n.ts';
import type { StringKey } from './strings-en.ts';

const GAP_MS = 500;
const TOKEN_LINES: Readonly<Record<TokenKind, StringKey>> = { save: 'announce.saveToken', load: 'announce.loadToken', pilot: 'announce.pilotToken' };

export class Announcer {
  readonly #region: HTMLElement;
  readonly #queue: string[] = [];
  #timer: ReturnType<typeof setTimeout> | null = null;
  /** Whether the Endless shield was empty after the last hit. */
  #shieldDown = false;

  constructor(region: HTMLElement) {
    this.#region = region;
  }

  say(message: string): void {
    this.#queue.push(message);
    if (this.#timer === null) this.#flush();
  }

  #flush(): void {
    const next = this.#queue.shift();
    if (next === undefined) {
      this.#timer = null;
      return;
    }
    this.#region.textContent = next;
    this.#timer = setTimeout(() => {
      this.#flush();
    }, GAP_MS);
  }

  /** `levels` is false for LemNet, whose cards name the rounds. */
  connect(events: EventBus<GameEvents>, levels = true): () => void {
    const offs = [
      events.on('level:started', (e) => {
        if (levels && !e.isBoss) this.say(t('announce.level', { level: e.level }));
      }),
      events.on('boss:intro', (e) => {
        const boss = t(`boss.${e.boss}` as StringKey);
        if (e.skill === null) this.say(t('announce.boss', { boss }));
        else this.say(t('announce.miniBoss', { boss: t('boss.mini', { boss }), skill: t(`skill.${e.skill}`) }));
      }),
      events.on('boss:phase', (e) => {
        this.say(t('announce.phase', { phase: e.phase }));
      }),
      events.on('player:hit', (e) => {
        this.say(e.hullDestroyed ? t('announce.hullDestroyed') : t('announce.lifeLost', { lives: e.livesLeft }));
      }),
      events.on('player:damaged', (e) => {
        // Announce only the shield breaking, not every hit.
        const down = e.shield <= 0;
        if (down && !this.#shieldDown) this.say(t('announce.shieldDown', { hull: Math.ceil(e.hull) }));
        this.#shieldDown = down;
      }),
      events.on('player:lifeGained', (e) => {
        this.say(t('announce.lifeGained', { lives: e.lives }));
      }),
      events.on('powerup:unlocked', (e) => {
        this.say(t('announce.unlocked', { power: t(`reward.${e.id}` as StringKey) }));
      }),
      events.on('token:collected', (e) => {
        this.say(t(TOKEN_LINES[e.kind]));
      }),
      events.on('mastery:badge', (e) => {
        this.say(t('announce.badge', { badge: e.badge }));
      }),
      events.on('beam:changed', (e) => {
        if (e.overheated) this.say(t('announce.overheated'));
      }),
      events.on('weapon:unlocked', (e) => {
        this.say(t('announce.unlocked', { power: t(e.weapon === 'starBlaster' ? 'reward.starBlaster' : 'reward.noseBeam') }));
      }),
      events.on('level:cleared', () => {
        if (levels) this.say(t('announce.cleared'));
      }),
      events.on('game:over', () => {
        this.say(t('announce.gameOver'));
      }),
      events.on('game:victory', () => {
        this.say(t('announce.victory'));
      }),
      events.on('warp:countdown', (e) => {
        this.say(t('announce.warp', { seconds: e.seconds }));
      }),
      events.on('checkpoint:reached', (e) => {
        this.say(t('announce.checkpoint', { level: e.level }));
      }),
      events.on('perk:chosen', (e) => {
        this.say(t('announce.perk', { perk: t(PERK_TEXT[e.perk].name) }));
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  }
}
