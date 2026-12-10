/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the leaderboard Worker; empty means offline play. */
  readonly VITE_LEADERBOARD_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
