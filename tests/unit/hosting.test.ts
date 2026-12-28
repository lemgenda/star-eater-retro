import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allowedOrigins } from '../../server/leaderboard/src/services/cors.ts';

const ROOT = join(import.meta.dirname, '../..');
const read = (file: string): string => readFileSync(join(ROOT, file), 'utf8');
const wrangler = read('server/leaderboard/wrangler.toml');
const setting = (name: string): string => new RegExp(`^${name} = "([^"]*)"`, 'm').exec(wrangler)?.[1] ?? '';
const game = new URL(setting('APP_URL'));

/** The address of the game stands in several files; a move has to change all of them. */
describe('the address of the game', () => {
  it('may call the Worker, and so may the copies on GitHub Pages and localhost', () => {
    const origins = allowedOrigins(setting('ALLOWED_ORIGINS'));
    expect(origins).toEqual(expect.arrayContaining([game.origin, 'https://lemgenda.github.io', 'http://localhost:5173']));
  });

  it('has the API on the same site, as links in emails and the dev server expect', () => {
    expect(game.href.endsWith('/')).toBe(true);
    expect(wrangler).toContain(`pattern = "${game.host}${game.pathname}api/*"`);
    expect(read('.env.development')).toContain(`VITE_LEADERBOARD_URL=${game.href}api\n`);
  });

  it('is the folder cPanel copies the build into', () => {
    expect(read('deploy/cpanel.yml')).toContain(`DEPLOYPATH="$HOME/public_html/${game.host}"`);
  });
});
