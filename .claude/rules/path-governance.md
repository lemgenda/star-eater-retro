# Relative Paths Only

- **No absolute paths** (`C:\...`, `file:///...`, `/home/...`,
  `/Users/...`) in any file: TypeScript, HTML, CSS, JSON, YAML, Markdown,
  shell scripts, SQL or hook commands.
- **Pages and assets.** The site is built with Vite `base: './'` and is
  served from a subfolder (GitHub Pages, and a folder on the cPanel host),
  so every URL in HTML and CSS is relative (`assets/...`, `css/...`), and
  a URL to an asset in TypeScript uses
  `new URL('../relative/path', import.meta.url)` so Vite fingerprints it.
- **API origin.** The leaderboard and accounts origin comes only from
  `VITE_LEADERBOARD_URL` at build time; never hard-code a host. The dev server
  reads it from `.env.development`.
- **Config and scripts.** Resolve from the file's own location
  (`import.meta.dirname` in `vite.config.ts` and `eslint.config.ts`,
  `$(dirname "$0")` in shell). Claude Code hooks run from
  `$CLAUDE_PROJECT_DIR`.
- **Server-side paths** on the cPanel host are built from `$HOME`
  (`deploy/cpanel.yml`), never spelled out.
