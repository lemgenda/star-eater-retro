import { beforeEach, describe, expect, it } from 'vitest';
import traits from '../../../data/pilot-traits.json' with { type: 'json' };
import { errorResponseSchema } from '../../../shared/leaderboard-contract.ts';
import { PILOTS_PER_DAY, PORTRAIT_WAIT_MS, pilotStatusSchema, type PilotStatus } from '../../../shared/pilot-contract.ts';
import { drawPilot, pilotTraitsSchema, portraitPrompt } from '../src/accounts/pilot-words.ts';
import { NEURONS_PER_DAY, NEURONS_PER_PICTURE } from '../src/accounts/pilots.ts';
import type { PilotStudio } from '../src/env.ts';
import { cleanup } from '../src/services/cleanup.ts';
import { pilotStudio, type StudioBindings } from '../src/services/pilot-studio.ts';
import { quietly } from './helpers/quietly.ts';
import { harness, PASSWORD, type Harness } from './helpers/account-harness.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

/** A studio that paints the number of the picture and remembers what it was asked for. */
class FakeStudio implements PilotStudio {
  readonly asked: { prompt: string; px: number }[] = [];
  readonly files = new Map<string, ArrayBuffer>();
  /** Runs while a picture is being made. */
  meanwhile: () => Promise<void> = () => Promise.resolve();

  async paint(prompt: string, px: number): Promise<ArrayBuffer> {
    this.asked.push({ prompt, px });
    await this.meanwhile();
    return Uint8Array.of(this.asked.length).buffer;
  }

  keep(userId: string, pictureId: string, picture: ArrayBuffer): Promise<void> {
    this.files.set(`${userId}/${pictureId}`, picture);
    return Promise.resolve();
  }

  read(userId: string, pictureId: string): Promise<ArrayBuffer | null> {
    return Promise.resolve(this.files.get(`${userId}/${pictureId}`) ?? null);
  }

  remove(userId: string, pictureId: string): Promise<void> {
    this.files.delete(`${userId}/${pictureId}`);
    return Promise.resolve();
  }

  clear(userId: string, except: string | null): Promise<void> {
    for (const key of [...this.files.keys()]) {
      if (key.startsWith(`${userId}/`) && key !== `${userId}/${except ?? ''}`) this.files.delete(key);
    }
    return Promise.resolve();
  }
}

let h: Harness;
let studio: FakeStudio;

const status = async (res: Response | Promise<Response>): Promise<PilotStatus> => pilotStatusSchema.parse(await (await res).json());
const refusal = async (res: Response): Promise<string> => `${String(res.status)} ${errorResponseSchema.parse(await res.json()).error}`;
const newPilot = (style = 'retro'): Promise<Response> => h.call('POST', '/me/avatar', { style });
const addPicture = (style: string): Promise<Response> => h.call('POST', '/me/avatar/pictures', { style });
const spent = (): number => Number(h.db.raw.exec('SELECT COALESCE(SUM(neurons), 0) FROM portrait_days')[0]?.values[0]?.[0]);

/** A Pilot Change Token for every account, as if it had been found. */
const giveTokens = (): void => {
  h.db.raw.run('UPDATE profiles SET pilot_tokens = 1');
};

beforeEach(async () => {
  h = await harness();
  studio = new FakeStudio();
  Object.assign(h.deps, { studio });
  await h.signUp();
});

describe('pilot portraits', () => {
  it('starts without a pilot and draws one in the style on show', async () => {
    expect(await status(h.call('GET', '/me/avatar'))).toEqual({ ready: true, left: PILOTS_PER_DAY, tokens: 1, pilot: false, pictures: {} });
    const drawn = await status(newPilot());
    expect(drawn).toMatchObject({ ready: true, left: PILOTS_PER_DAY - 1, tokens: 0, pilot: true });
    expect(Object.keys(drawn.pictures)).toEqual(['retro']);
    expect(studio.asked[0]?.px).toBe(32);
    expect(studio.asked[0]?.prompt).toContain('8-bit pixel art');
    const picture = await h.call('GET', `/me/avatar/pictures/${drawn.pictures.retro ?? ''}`);
    expect(picture.headers.get('content-type')).toBe('image/webp');
    expect(picture.headers.get('cache-control')).toContain('immutable');
    expect(new Uint8Array(await picture.arrayBuffer())).toEqual(Uint8Array.of(1));
  });

  it('paints the same pilot once in another style without costing a new pilot', async () => {
    const first = await status(newPilot());
    const second = await status(addPicture('modern'));
    expect(second.left).toBe(first.left);
    expect(second.pictures.retro).toBe(first.pictures.retro);
    expect(studio.asked[1]).toEqual({ px: 512, prompt: expect.stringContaining('flat vector') as string });
    const pilotOf = (i: number): string => studio.asked[i]?.prompt.split(', ').slice(0, -5).join() ?? '';
    expect(pilotOf(1)).toContain(pilotOf(0).slice(0, 40));
    expect(await status(addPicture('modern'))).toEqual(second);
    expect(studio.asked).toHaveLength(2);
  });

  it('takes the pictures of the old pilot away with a new one', async () => {
    const old = await status(newPilot());
    await addPicture('modern');
    h.deps.clock += DAY_MS;
    giveTokens();
    const next = await status(newPilot());
    expect(Object.keys(next.pictures)).toEqual(['retro']);
    expect(studio.files.size).toBe(1);
    expect(await refusal(await h.call('GET', `/me/avatar/pictures/${old.pictures.retro ?? ''}`))).toBe('404 notFound');
  });

  it('gives one new pilot a day, counted in UTC', async () => {
    for (let i = 0; i < PILOTS_PER_DAY; i++) expect((await newPilot()).status).toBe(200);
    giveTokens();
    const res = await newPilot();
    expect(res.headers.get('retry-after')).toBe(String(12 * 60 * 60));
    expect(await refusal(res)).toBe('429 rateLimited');
    expect((await addPicture('modern')).status).toBe(200);
    h.deps.clock += DAY_MS;
    expect((await status(newPilot())).left).toBe(PILOTS_PER_DAY - 1);
  });

  it('takes a Pilot Change Token for a new pilot, and none for another style', async () => {
    await newPilot();
    h.deps.clock += DAY_MS;
    expect(await refusal(await newPilot())).toBe('409 noToken');
    expect(await status(addPicture('modern'))).toMatchObject({ left: PILOTS_PER_DAY, tokens: 0 });
    expect(studio.asked).toHaveLength(2);
    giveTokens();
    expect(await status(newPilot())).toMatchObject({ left: PILOTS_PER_DAY - 1, tokens: 0 });
  });

  it('keeps the old pilot when the token is gone before the picture is done', async () => {
    studio.meanwhile = () => {
      h.db.raw.run('UPDATE profiles SET pilot_tokens = 0');
      return Promise.resolve();
    };
    expect(await refusal(await newPilot())).toBe('409 conflict');
    expect(studio.files.size).toBe(0);
    expect(await status(h.call('GET', '/me/avatar'))).toMatchObject({ left: PILOTS_PER_DAY, pilot: false });
  });

  it('gives the try and the token back when the picture fails, and frees the place', async () => {
    studio.meanwhile = () => Promise.reject(new Error('model down'));
    await quietly('error', async () => {
      expect(await refusal(await newPilot())).toBe('503 unavailable');
    });
    studio.meanwhile = () => Promise.resolve();
    expect(await status(h.call('GET', '/me/avatar'))).toMatchObject({ left: PILOTS_PER_DAY, tokens: 1, pilot: false });
    // The model may have charged for it, so the neurons stay counted.
    expect(spent()).toBe(NEURONS_PER_PICTURE);
    expect((await newPilot()).status).toBe(200);
  });

  it('never spends more than the free neurons of a day', async () => {
    await newPilot();
    h.db.raw.run('UPDATE portrait_days SET neurons = ?', [NEURONS_PER_DAY - NEURONS_PER_PICTURE]);
    expect((await addPicture('modern')).status).toBe(200);
    expect(spent()).toBe(NEURONS_PER_DAY);
    expect(await status(h.call('GET', '/me/avatar'))).toMatchObject({ ready: false, pilot: true, left: PILOTS_PER_DAY - 1 });
    // Another player, with a try of their own, gets none either.
    await h.signUp('other@example.com', 'Other');
    expect(await refusal(await newPilot())).toBe('503 unavailable');
    expect(studio.asked).toHaveLength(2);
    expect(spent()).toBe(NEURONS_PER_DAY);
    h.deps.clock += DAY_MS;
    expect((await newPilot()).status).toBe(200);
    expect((await cleanup(h.db, h.deps.clock)).portraitDays).toBe(1);
  });

  it('makes one picture at a time for each player', async () => {
    let inside = '';
    studio.meanwhile = async () => {
      inside = await refusal(await newPilot());
    };
    expect((await newPilot()).status).toBe(200);
    expect(inside).toBe('409 conflict');
    expect(studio.asked).toHaveLength(1);
  });

  it('drops a picture that comes after its place was given away', async () => {
    studio.meanwhile = async () => {
      studio.meanwhile = () => Promise.resolve();
      h.deps.clock += PORTRAIT_WAIT_MS;
      expect((await newPilot()).status).toBe(200);
    };
    expect(await refusal(await newPilot())).toBe('409 conflict');
    expect(studio.files.size).toBe(1);
    expect(await status(h.call('GET', '/me/avatar'))).toMatchObject({ left: PILOTS_PER_DAY - 1, pilot: true });
  });

  it('refuses a locked style, words from the player, a missing pilot and a guest', async () => {
    expect(await refusal(await newPilot('futuristic'))).toBe('403 forbidden');
    expect(await refusal(await h.call('POST', '/me/avatar', { style: 'retro', prompt: 'anything' }))).toBe('400 badRequest');
    expect(await refusal(await addPicture('retro'))).toBe('404 notFound');
    h.cookie = '';
    expect(await refusal(await newPilot())).toBe('401 unauthorized');
    expect(studio.asked).toHaveLength(0);
  });

  it('says so when the services are not set up', async () => {
    Object.assign(h.deps, { studio: null });
    expect((await status(h.call('GET', '/me/avatar'))).ready).toBe(false);
    expect(await refusal(await newPilot())).toBe('503 unavailable');
  });

  it('shows a picture to its owner only', async () => {
    const { pictures } = await status(newPilot());
    await h.signUp('other@example.com', 'Other');
    expect(await refusal(await h.call('GET', `/me/avatar/pictures/${pictures.retro ?? ''}`))).toBe('404 notFound');
  });

  it('keeps the new pilot when the old pictures cannot be cleared', async () => {
    studio.clear = () => Promise.reject(new Error('storage down'));
    await quietly('error', async () => {
      expect((await newPilot()).status).toBe(200);
    });
  });

  it('is part of the data export and leaves with the account', async () => {
    await newPilot();
    const data = (await (await h.call('GET', '/me/export')).json()) as { pilot: { words: string }[]; portraits: { style: string; image: string }[] };
    expect(data.pilot[0]?.words).toContain('as a space pilot');
    expect(data.portraits).toEqual([expect.objectContaining({ style: 'retro', image: 'data:image/webp;base64,AQ==' })]);
    expect((await h.call('DELETE', '/me', { password: PASSWORD })).status).toBe(200);
    expect(studio.files.size).toBe(0);
    expect(h.db.raw.exec('SELECT * FROM pilots UNION ALL SELECT user_id, style, pilot_id, 0, 0, 0 FROM pilot_pictures')).toEqual([]);
  });
});

describe('a pilot with the age group and gender of the player', () => {
  const wordsOf = async (): Promise<string> => {
    const { pilot } = (await (await h.call('GET', '/me/export')).json()) as { pilot: { words: string }[] };
    return pilot[0]?.words ?? '';
  };

  it('is painted so only with the tick in the profile', async () => {
    const about = { ageGroup: '35-44', gender: 'woman' } as const;
    // A seed that draws a human with them.
    const seed = Array.from({ length: 500 }, (_, i) => i).find((i) => drawPilot(i, about).includes(' female human in'));
    if (seed === undefined) throw new Error('No such seed');
    Object.assign(h.deps, { seed: () => seed });
    await h.call('PATCH', '/me/profile', about);
    await newPilot();
    expect(await wordsOf()).toBe(drawPilot(seed));
    expect(studio.asked.at(-1)?.prompt).not.toMatch(/late 30s|early 40s/);
    await h.call('PATCH', '/me/profile', { portraitAbout: true });
    giveTokens();
    h.deps.clock += DAY_MS;
    await newPilot();
    expect(await wordsOf()).toMatch(/^mature \w+ female human in their (late 30s|early 40s) as/);
    expect(studio.asked.at(-1)?.prompt).toMatch(/ female human in their (late 30s|early 40s) as/);
  });

  it('keeps the rest of the lot, and is never a robot', () => {
    for (let seed = 0; seed < 500; seed++) {
      const own = drawPilot(seed, { ageGroup: '55+', gender: 'man' });
      expect(own).toMatch(/^old .*\bmale\b.* in their (late 50s|early 60s|late 60s) as/);
      expect(own.split(', ').slice(-4)).toEqual(drawPilot(seed).split(', ').slice(-4));
      expect(drawPilot(seed, { ageGroup: '18-24', gender: 'woman' })).not.toMatch(/beard|mustache|goatee/);
    }
  });

  it('is mostly a robot or an alien while age group or gender is missing', () => {
    const others = (about: Parameters<typeof drawPilot>[1]): number =>
      Array.from({ length: 1000 }, (_, seed) => drawPilot(seed, about)).filter((words) => / (robot|alien)\b.* as a space pilot/.test(words.split(',')[0] ?? '')).length;
    expect(others({ ageGroup: null, gender: null })).toBeGreaterThan(650);
    expect(others({ ageGroup: null, gender: 'woman' })).toBeGreaterThan(650);
    expect(others({ ageGroup: '25-34', gender: null })).toBeGreaterThan(650);
    expect(others({ ageGroup: '25-34', gender: 'woman' })).toBeLessThan(400);
  });
});

describe('drawing a pilot by lot', () => {
  const pilots = Array.from({ length: 3000 }, (_, seed) => drawPilot(seed));
  const of = (race: string): string[] => pilots.filter((p) => p.split(',')[0]?.includes(` ${race} as`));

  it('has valid lists and draws the same pilot for the same seed', () => {
    expect(pilotTraitsSchema.safeParse(traits).success).toBe(true);
    expect(drawPilot(7)).toBe(pilots[7]);
    expect(new Set(pilots).size).toBeGreaterThan(2990);
    for (const race of ['human', 'alien', 'cyborg', 'robot']) expect(of(race).length).toBeGreaterThan(300);
  });

  it('leaves out what does not fit together', () => {
    for (const pilot of pilots) {
      expect(pilot).not.toMatch(/undefined|, ,/);
      expect(pilot).not.toMatch(/(bald|shaved) head \w+ hair/);
      if (pilot.includes('visor down')) expect(pilot).not.toMatch(/ skin| hair\b|beard|mustache|scar |glasses/);
      if (/female|androgynous/.test(pilot)) expect(pilot).not.toMatch(/beard|mustache|goatee|sideburns|clean-shaven/);
    }
    for (const robot of of('robot')) expect(robot).not.toMatch(/ skin| hair\b|beard/);
    for (const human of [...of('human'), ...of('cyborg')]) {
      expect(human).not.toMatch(/horns|tentacles|trunk|(red|green|blue|grey) skin/);
      expect(traits.faceSpecial.filter((special) => human.includes(`, ${special},`)).length).toBeLessThan(2);
    }
  });

  it('asks for each look in its own words, within the length the model takes', () => {
    for (const pilot of pilots.slice(0, 200)) {
      const prompts = (['retro', 'modern', 'futuristic'] as const).map((style) => portraitPrompt(pilot, style));
      expect(new Set(prompts).size).toBe(3);
      for (const prompt of prompts) expect(prompt.length).toBeLessThan(2048);
    }
  });
});

describe('the studio on Cloudflare', () => {
  it('turns the JPEG of the model into a square WebP, and clears page by page', async () => {
    const calls: unknown[] = [];
    const pages: { objects: { key: string }[]; truncated: boolean; cursor?: string }[] = [
      { objects: [{ key: 'u/a.webp' }, { key: 'u/b.webp' }], truncated: true, cursor: 'next' },
      { objects: [{ key: 'u/c.webp' }], truncated: false },
    ];
    let image: string | undefined = btoa('jpeg');
    const made = pilotStudio({
      AI: { run: (model, input) => (calls.push([model, input]), Promise.resolve(image === undefined ? {} : { image })) },
      IMAGES: {
        input: (stream) => {
          expect(stream).toBeInstanceOf(ReadableStream);
          const transformer: ReturnType<StudioBindings['IMAGES']['input']> = {
            transform: (options) => (calls.push(options), transformer),
            output: (options) => (calls.push(options), Promise.resolve({ response: () => new Response('webp') })),
          };
          return transformer;
        },
      },
      PORTRAITS: {
        put: (key, _, options) => (calls.push([key, options]), Promise.resolve(null)),
        get: (key) => Promise.resolve(key === 'u/a.webp' ? new Response('kept') : null),
        delete: (keys) => (calls.push(keys), Promise.resolve()),
        list: (options) => (calls.push(options), Promise.resolve(pages.shift() ?? { objects: [], truncated: false })),
      },
    });

    const picture = await made.paint('a pilot', 32);
    expect(new TextDecoder().decode(picture)).toBe('webp');
    expect(calls.splice(0)).toEqual([
      ['@cf/black-forest-labs/flux-1-schnell', { prompt: 'a pilot', steps: 4 }],
      { width: 32, height: 32, fit: 'cover' },
      { format: 'image/webp', quality: 100 },
    ]);
    await made.keep('u', 'a', picture);
    expect(calls.splice(0)).toEqual([['u/a.webp', { httpMetadata: { contentType: 'image/webp' } }]]);
    expect(new TextDecoder().decode((await made.read('u', 'a')) ?? undefined)).toBe('kept');
    expect(await made.read('u', 'z')).toBeNull();
    await made.remove('u', 'a');
    expect(calls.splice(0)).toEqual(['u/a.webp']);
    await made.clear('u', 'b');
    expect(calls).toEqual([{ prefix: 'u/' }, ['u/a.webp'], { prefix: 'u/', cursor: 'next' }, ['u/c.webp']]);
    image = undefined;
    await expect(made.paint('a pilot', 512)).rejects.toThrow('no picture');
  });
});
