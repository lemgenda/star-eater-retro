/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PerkId } from '../../js/modules/config/endless-schema.ts';
import { masteryTracks, milestonesFor } from '../../js/modules/mastery/mastery-tracks.ts';
import { defaultProfile, type HangarProfile } from '../../js/modules/profile/hangar-profile.ts';
import { applyStaticText, byId } from '../../js/modules/ui/dom.ts';
import { HangarModal } from '../../js/modules/ui/hangar-modal.ts';
import { setLocale, t } from '../../js/modules/ui/i18n.ts';
import { ModalController } from '../../js/modules/ui/modal-controller.ts';
import { PerkModal } from '../../js/modules/ui/perk-modal.ts';
import { installDialogs, loadIndexHtml } from '../helpers/dom-doubles.ts';
import { config } from '../helpers/world.ts';

const cfg = config();

afterEach(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  loadIndexHtml();
  installDialogs();
  setLocale('en');
});

describe('HangarModal', () => {
  it('draws readable stat-card sections for each owner', () => {
    const fresh = new HangarModal(cfg, defaultProfile);
    fresh.render();
    const host = byId('hangar-tables', HTMLElement);
    const sections = host.querySelectorAll('.hangar-section');
    const tracks = host.querySelectorAll('.hangar-track');
    const owners = new Set(masteryTracks(cfg).map((ref) => ref.owner));
    expect(sections).toHaveLength(owners.size);
    expect(tracks).toHaveLength(masteryTracks(cfg).length);
    expect(byId('hangar-summary', HTMLElement).textContent).toContain('0');
    expect(host.querySelectorAll('.hangar-metrics dt')).toHaveLength(masteryTracks(cfg).length * 6);
    expect(byId('hangar-tables', HTMLElement).querySelector('.badge-earned')).toBeNull();
  });


  it('renders incrementally after the dialog is opened', async () => {
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
    const modal = new HangarModal(cfg, defaultProfile);
    await modal.renderAsync();
    const host = byId('hangar-tables', HTMLElement);
    expect(host.querySelectorAll('.hangar-section')).toHaveLength(new Set(masteryTracks(cfg).map((ref) => ref.owner)).size);
    expect(host.querySelectorAll('.hangar-track')).toHaveLength(masteryTracks(cfg).length);
  });

  it('marks earned badges and full progress for a veteran profile', () => {
    const refs = masteryTracks(cfg);
    const base = defaultProfile();
    const counters = Object.fromEntries(Object.keys(base.counters).map((c) => [c, 1_000_000])) as HangarProfile['counters'];
    const counterNames = Object.keys(base.counters) as (keyof HangarProfile['counters'])[];
    const badges = [
      ...refs.flatMap((ref) => (ref.track.badge === undefined ? [] : [ref.track.badge])),
      ...counterNames.flatMap((counter) => milestonesFor(cfg, counter).flatMap((m) => (m.milestone.badge === undefined ? [] : [m.milestone.badge]))),
    ];
    const veteran: HangarProfile = { ...base, counters, badges, magazineCapacity: 1200, energyCapacity: 300 };
    const modal = new HangarModal(cfg, () => veteran);
    modal.render();
    const host = byId('hangar-tables', HTMLElement);
    expect(host.querySelectorAll('.badge-earned').length).toBeGreaterThan(0);
    expect(host.textContent).toContain('(100%)');
    expect(byId('hangar-summary', HTMLElement).textContent).toContain('1,200');
  });
});

describe('PerkModal', () => {
  const ids = (): PerkId[] => cfg.endless.perks.list.slice(0, 3).map((p) => p.id);

  it('offers the perks with how often each is held, and returns the pick', async () => {
    const [first, second] = ids();
    if (first === undefined || second === undefined) throw new Error('Config has too few perks');
    const modal = new PerkModal(cfg, new ModalController());
    const picked = modal.choose(ids(), { [second]: 2 }, 'miniBoss');
    const buttons = byId('perk-choices', HTMLElement).querySelectorAll('button');
    expect(buttons).toHaveLength(3);
    expect(buttons[1]?.querySelector('small')?.textContent).toMatch(/^Picked 2 of/u);
    expect(buttons[0]?.querySelector('small')?.textContent).toMatch(/^Picked 0 of/u);
    buttons[1]?.click();
    expect(await picked).toBe(second);
    expect(modal.dialog.open).toBe(false);
  });

  it('names why the choice is offered and keeps that text through a language change', async () => {
    const modal = new PerkModal(cfg, new ModalController());
    const note = byId('perk-note', HTMLElement);
    const atStart = modal.choose(ids(), {}, 'endlessStart');
    expect(note.textContent).toBe(t('perk.noteStart'));
    applyStaticText(document.body);
    expect(note.textContent).toBe(t('perk.noteStart'));
    modal.dialog.close('not-a-perk');
    await atStart;
    const after = modal.choose(ids(), {}, 'miniBoss');
    expect(note.textContent).toBe(t('perk.note'));
    modal.dialog.close('not-a-perk');
    await after;
  });

  it('falls back to the first offer when the dialog closes without a pick', async () => {
    const modal = new PerkModal(cfg, new ModalController());
    const picked = modal.choose(ids(), {}, 'miniBoss');
    modal.dialog.close('not-a-perk');
    expect(await picked).toBe(ids()[0]);
  });

  it('fails loudly when nothing was offered', async () => {
    const modal = new PerkModal(cfg, new ModalController());
    const picked = modal.choose([], {}, 'miniBoss');
    await vi.waitFor(() => {
      expect(modal.dialog.open).toBe(true);
    });
    modal.dialog.close();
    await expect(picked).rejects.toThrow('No perks were offered');
  });
});
