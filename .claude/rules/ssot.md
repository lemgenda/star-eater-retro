# Single Source of Truth

Every list, key, limit and default is defined once. Import it; never
retype its values, not even as a literal type such as `'en' | 'hr'` or a
regex repeating a number. When two definitions are found, keep the
canonical one below and delete the other in the same change.

## Canonical Homes

- **Game content** (enemies, bosses, mini bosses, levels, arsenal, endless, sounds,
  music, achievements, ship colours): `data/*.json`.
- **Threat of enemies and bosses, score of the player:**
  `data/difficulty.json` (schema in
  `js/modules/config/difficulty-schema.ts`).
- **Ids derived from content** (`BOSS_IDS`, `SOUND_IDS`, `MUSIC_IDS`,
  `REWARD_IDS`, ...) and the content schemas:
  `js/modules/config/schemas.ts`.
- **Interface languages** (`LOCALES`, `Locale`): `shared/locales.ts`.
- **UI strings** (the key set): `js/modules/ui/strings-en.ts`;
  `strings-hr.ts` mirrors it.
- **Local storage keys and envelope version:**
  `js/modules/persistence/storage-keys.ts`.
- **Settings shape, defaults, actions and key bindings:**
  `js/modules/persistence/settings.ts`.
- **Leaderboard API, boards, player name length and pattern:**
  `shared/leaderboard-contract.ts`.
- **Accounts API, roles, rights, tiers, account limits:**
  `shared/accounts-contract.ts`.
- **Save slots, tokens, mastery counters, progress limits:**
  `shared/progress-contract.ts`.
- **Statistics keys, kill causes, showcase size:**
  `shared/stats-contract.ts`.
- **Difficulty settings admins may publish, and their limits:**
  `shared/difficulty-settings.ts`; versions of anything published:
  `shared/version-list.ts`.
- **Pilot portraits** (tries a day, picture sizes): `shared/pilot-contract.ts`;
  the lists of traits: `data/pilot-traits.json`.
- **Score plausibility bounds:** `shared/score-bounds.ts` (computed from
  `data/`).
- **Levels of Survival with bosses, end of the campaign:**
  `shared/survival-levels.ts`; **right of a save slot:**
  `shared/save-rights.ts`.
- **Lengths of a minute, an hour and a day:** `shared/durations.ts`.
- **Game version:** `package.json` (`GAME_VERSION` reads it).
- **Asset inventory:** `docs/assets/asset-manifest.json` (schema in
  `tooling/asset-manifest.ts`); presentation style ids:
  `shared/visual-styles.ts`.
- **Database schema:** `server/leaderboard/migrations/*.sql`.
- **Fairness rules F1 to F11:** `docs/game-design-spec.md`, section 15.

## Rules

- The game and the Worker share one contract module per API under
  `shared/`; neither side keeps a private copy of a shape or a limit.
- Data-derived numbers (score bounds, capacities) are computed from
  `data/*.json`, never copied out of it.
- A module that needs a schema-free constant early (the boot script) gets
  a schema-free module for it, as `storage-keys.ts` and `locales.ts` do,
  instead of a duplicate.
- Scripts and tests call the same service code the app uses; tests build
  worlds through `tests/helpers/` rather than hand-assembling state.
