/**
 * W3C conformance gate: validates the built site (`dist/`) with the Nu
 * Html Checker (vnu-jar), the checker behind validator.w3.org. Pages are
 * served by `vite preview` and checked over HTTP, so the Content Security
 * Policy's 'self' resolves as it does for players; every stylesheet is
 * checked as CSS. Warnings fail the gate (--Werror). Needs Java 11+ and a
 * prior `npm run build`.
 */
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { preview } from 'vite';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const vnuJar = join(root, 'node_modules', 'vnu-jar', 'build', 'dist', 'vnu.jar');
if (!existsSync(dist)) throw new Error('dist/ is missing: run npm run build first.');

const built = readdirSync(dist, { recursive: true, encoding: 'utf8' }).map((file) => join(dist, file));
const pages = built.filter((file) => file.endsWith('.html'));
const sheets = built.filter((file) => file.endsWith('.css'));

/** Run the checker; resolves to its exit status. Async, so the preview server keeps answering. */
function vnu(args: readonly string[]): Promise<number> {
  // vnu refuses loopback hosts by default (a server-side request guard);
  // the pages under test are served on localhost by vite preview.
  const java = ['-Dnu.validator.servlet.allow-forbidden-hosts=true', '-jar', vnuJar];
  return new Promise((resolve, reject) => {
    const run = spawn('java', [...java, '--Werror', '--format', 'gnu', ...args], { stdio: 'inherit' });
    run.on('error', (error) => {
      reject(new Error(`Java is needed for the W3C checker: ${error.message}`));
    });
    run.on('close', (status) => {
      resolve(status ?? 1);
    });
  });
}

const server = await preview({ root, logLevel: 'error', preview: { host: '127.0.0.1', port: 0, strictPort: false, open: false } });
try {
  const origin = server.resolvedUrls?.local[0];
  if (origin === undefined) throw new Error('vite preview did not report a local URL.');
  const urls = pages.map((page) => new URL(relative(dist, page).split(sep).join('/'), origin).href);
  const html = await vnu(['--also-check-css', ...urls]);
  const css = await vnu(['--css', ...sheets]);
  process.exitCode = html === 0 && css === 0 ? 0 : 1;
} finally {
  await server.close();
}
