---
description: "Apply whenever functionality, capabilities, or code changes.
Enforces mandatory updates to READMEs, canonical registries, and documentation
hubs."
---

# Documentation Synchronization Policy

Whenever any functionality changes, the following documents must be updated and
kept 100% synchronized word-for-word:

- `README.md` (within every project folder individual changelog - MANDATORY:
must record the version release notes for any modified code or configuration
without requiring reminders)
- Manifests and Registries (MANDATORY: whenever capabilities, options, or papers
change, `lemgendary-docs/canonical_capabilities.json`, `lemgendary-
docs/canonical_capabilities.yaml`, and `lemgendary-docs/manifest/documents.json`
MUST be updated in the same turn)
- Whitepapers and Manuals (MD versions in `.\lemgendary-docs\MD-Papers\` and
HTML versions in `.\lemgendary-docs\papers\`)
- API and CLI Documentation (MD and HTML equivalents)
- LemGendary AI Documentation Hub starting index (`.\lemgendary-
docs\index.html`)
- All Markdown documents must pass `markdownlint` without warnings.
- All HTML documents must pass 100% W3C HTML compliance using the approved
structural template (`<!DOCTYPE html>`, `html`, `head`, `body`, `header`,
`nav.toc-sidebar`, `section`, `footer`).
