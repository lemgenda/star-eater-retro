/**
 * Style selection and access (D-01, D-14, Stage 8): the rights
 * per tier, the device setting, and the presenter that checks the wanted
 * style against the tier on every load and change.
 */
import { describe, expect, it } from 'vitest';
import { TIERS, can, permittedStyle, stylesFor, type Tier } from '../../shared/accounts-contract.ts';
import { DEFAULT_VISUAL_STYLE, type VisualStyleId } from '../../shared/visual-styles.ts';
import { AccountsError } from '../../js/modules/accounts/api-transport.ts';
import { StylePresenter } from '../../js/modules/app/style-presenter.ts';
import { defaultSettings, loadSettings, saveSettings, type Settings } from '../../js/modules/persistence/settings.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { logRecords } from '../setup.ts';

describe('style rights per tier', () => {
  it('opens Retro to everyone, Modern from Pilot and Futuristic from Ace', () => {
    const table = Object.fromEntries(TIERS.map((tier) => [tier, stylesFor(tier)]));
    expect(table).toEqual({
      tourist: ['retro'],
      pilot: ['retro', 'modern'],
      ace: ['retro', 'modern', 'futuristic'],
      moderator: ['retro', 'modern', 'futuristic'],
      admin: ['retro', 'modern', 'futuristic'],
    });
    expect(can('pilot', 'styleModern')).toBe(true);
    expect(can('pilot', 'styleFuturistic')).toBe(false);
  });

  it('falls back to the highest style the tier permits', () => {
    expect(permittedStyle('tourist', 'futuristic')).toBe('retro');
    expect(permittedStyle('pilot', 'futuristic')).toBe('modern');
    expect(permittedStyle('pilot', 'retro')).toBe('retro');
    expect(permittedStyle('ace', 'futuristic')).toBe('futuristic');
  });
});

describe('the device setting', () => {
  const storage = (): VersionedStorage => new VersionedStorage(new MemoryStore());

  it('defaults to the configured style and keeps a saved style', () => {
    const s = storage();
    expect(loadSettings(s).visualStyle).toBe(DEFAULT_VISUAL_STYLE);
    saveSettings(s, { ...defaultSettings(), visualStyle: 'modern' });
    expect(loadSettings(s).visualStyle).toBe('modern');
  });

  it('reads an unknown or missing saved style as the default, keeping the other settings', () => {
    const s = storage();
    const older: Partial<Settings> = { ...defaultSettings(), musicVolume: 0.2 };
    delete older.visualStyle;
    s.write(STORAGE_KEYS.settings, older);
    expect(loadSettings(s)).toMatchObject({ visualStyle: DEFAULT_VISUAL_STYLE, musicVolume: 0.2 });
    s.write(STORAGE_KEYS.settings, { ...older, visualStyle: 'vaporwave' });
    expect(loadSettings(s)).toMatchObject({ visualStyle: DEFAULT_VISUAL_STYLE, musicVolume: 0.2 });
  });
});

interface Rig {
  readonly styles: StylePresenter;
  readonly root: { dataset: Record<string, string> };
  readonly loads: VisualStyleId[];
  readonly profileSaves: VisualStyleId[];
  device: VisualStyleId;
}

function rig(device: VisualStyleId, saveProfile?: (style: VisualStyleId) => Promise<void>): Rig {
  const loads: VisualStyleId[] = [];
  const profileSaves: VisualStyleId[] = [];
  const root = { dataset: {} as Record<string, string> };
  const sprites = {
    style: DEFAULT_VISUAL_STYLE,
    load(style: VisualStyleId = DEFAULT_VISUAL_STYLE): Promise<void> {
      loads.push(style);
      this.style = style;
      return Promise.resolve();
    },
  };
  const r: Rig = {
    root,
    loads,
    profileSaves,
    device,
    styles: new StylePresenter({
      sprites,
      root: root as unknown as HTMLElement,
      device: () => r.device,
      saveDevice: (style) => {
        r.device = style;
      },
      saveProfile:
        saveProfile ??
        ((style) => {
          profileSaves.push(style);
          return Promise.resolve();
        }),
    }),
  };
  return r;
}

const fallbacks = (): unknown[] => logRecords.filter((r) => r.event === 'style.fallback').map((r) => r.context);

describe('StylePresenter', () => {
  it('shows a Tourist Retro whatever the device saved, and says why', async () => {
    const r = rig('futuristic');
    await r.styles.account('tourist', false);
    expect(r.root.dataset['style']).toBe('retro');
    expect(fallbacks()).toEqual([{ wanted: 'futuristic', style: 'retro', tier: 'tourist' }]);
  });

  it('says it once, though the account and its profile both ask', async () => {
    const r = rig('futuristic');
    await r.styles.account('tourist', false);
    await r.styles.profile(null);
    await r.styles.account('tourist', false);
    expect(fallbacks()).toHaveLength(1);
    await r.styles.account('ace', true);
    await r.styles.account('tourist', false);
    expect(fallbacks()).toHaveLength(2);
  });

  it('keeps a saved style the tier permits, for Pilot, Ace and moderator', async () => {
    const cases: [Tier, VisualStyleId][] = [
      ['pilot', 'modern'],
      ['ace', 'futuristic'],
      ['moderator', 'futuristic'],
    ];
    for (const [tier, style] of cases) {
      const r = rig(style);
      await r.styles.account(tier, true);
      expect(r.root.dataset['style']).toBe(style);
    }
    expect(fallbacks()).toEqual([]);
  });

  it('prefers the profile choice when signed in and ignores it signed out', async () => {
    const r = rig('retro');
    await r.styles.account('ace', true);
    await r.styles.profile('futuristic');
    expect(r.root.dataset['style']).toBe('futuristic');
    await r.styles.account('tourist', false);
    expect(r.root.dataset['style']).toBe('retro');
    expect(r.styles.wanted).toBe('retro');
  });

  it('falls back to the highest permitted style when access is revoked, and back again when it returns', async () => {
    const r = rig('futuristic');
    await r.styles.account('ace', true);
    expect(r.root.dataset['style']).toBe('futuristic');
    await r.styles.account('pilot', true);
    expect(r.root.dataset['style']).toBe('modern');
    expect(fallbacks()).toEqual([{ wanted: 'futuristic', style: 'modern', tier: 'pilot' }]);
    expect(r.device).toBe('futuristic');
    await r.styles.account('ace', true);
    expect(r.root.dataset['style']).toBe('futuristic');
  });

  it('shows Retro offline, with no session, and loads each style once', async () => {
    const r = rig('modern');
    await r.styles.account('tourist', false);
    await r.styles.show();
    expect(r.root.dataset['style']).toBe('retro');
    expect(r.loads).toEqual(['retro']);
  });

  it('shows a style only when the ship of the player is ready for it too', async () => {
    let ready = (): void => undefined;
    const root = { dataset: {} as Record<string, string> };
    const styles = new StylePresenter({
      sprites: { style: 'retro', load: () => Promise.resolve() },
      root: root as unknown as HTMLElement,
      device: () => 'futuristic',
      saveDevice: () => undefined,
      saveProfile: () => Promise.resolve(),
      prepare: () => new Promise((resolve) => { ready = resolve; }),
    });
    const shown = styles.account('ace', true);
    await Promise.resolve();
    await Promise.resolve();
    expect(root.dataset['style']).toBeUndefined();
    ready();
    await shown;
    expect(root.dataset['style']).toBe('futuristic');
  });

  it('stores a chosen style on the device and in the profile, and refuses one above the tier', async () => {
    const r = rig('retro');
    await r.styles.account('pilot', true);
    await r.styles.choose('futuristic');
    expect(r.device).toBe('retro');
    expect(logRecords.some((l) => l.event === 'style.refused')).toBe(true);
    await r.styles.choose('modern');
    expect(r.device).toBe('modern');
    expect(r.profileSaves).toEqual(['modern']);
    expect(r.root.dataset['style']).toBe('modern');
    expect(r.loads).toEqual(['retro', 'modern']);
  });

  it('keeps a signed-out choice on the device only', async () => {
    const r = rig('retro');
    await r.styles.account('tourist', false);
    await r.styles.choose('retro');
    expect(r.profileSaves).toEqual([]);
  });

  it('still shows the choice when the profile cannot be saved', async () => {
    const r = rig('retro', () => Promise.reject(new AccountsError('offline')));
    await r.styles.account('ace', true);
    await r.styles.choose('futuristic');
    expect(r.root.dataset['style']).toBe('futuristic');
    expect(logRecords.some((l) => l.event === 'style.profileSaveFailed')).toBe(true);
  });

  it('logs a failed load and still loads the next style', async () => {
    const root = { dataset: {} as Record<string, string> };
    let fail = true;
    const styles = new StylePresenter({
      sprites: {
        style: 'retro',
        load: () => (fail ? Promise.reject(new TypeError('import failed')) : Promise.resolve()),
      },
      root: root as unknown as HTMLElement,
      device: () => 'modern',
      saveDevice: () => undefined,
      saveProfile: () => Promise.resolve(),
    });
    await styles.account('pilot', true);
    expect(logRecords.some((l) => l.event === 'style.loadFailed')).toBe(true);
    expect(root.dataset['style']).toBeUndefined();
    fail = false;
    await styles.show();
    expect(root.dataset['style']).toBe('modern');
  });
});
