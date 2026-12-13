---
paths:
  - "js/modules/ui/**"
  - "*.html"
  - "src/docs/**"
  - "server/leaderboard/src/accounts/email-templates.ts"
---

# Localisation (English and Croatian)

- The interface languages are `LOCALES` in `shared/locales.ts`. Adding a
  language means a new string table, page pairs and email templates.
- Every UI string is a key in `js/modules/ui/strings-en.ts`;
  `strings-hr.ts` is typed against it, so a missing Croatian string fails
  the type check. Never hard-code visible text in TypeScript; use `t(key)`.
- Static text in HTML carries `data-i18n` (text), `data-i18n-label`
  (`aria-label`) or `data-i18n-href` (per-language page links) and is
  filled by `applyStaticText`. Text written at run time removes or replaces
  the node's `data-i18n` key so a language change cannot overwrite it.
- Page pairs (`manual`, `legal`, `game-spec`) change together and keep the
  same sections and ids.
- Croatian copy uses correct diacritics (č, ć, đ, š, ž) and the same tone
  as the English.
