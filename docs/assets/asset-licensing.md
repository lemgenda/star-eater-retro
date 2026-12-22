<!-- markdownlint-disable MD013 -->

# Asset Licensing

Current manifest-based clearance snapshot: 2026-12-22. Where source or licence evidence is not recorded, this document says so; repository presence or a contributor commit does not establish authorship or redistribution rights.

## Summary

| Licence / status | Files |
| --- | ---: |
| Not recorded; owner review required | 267 |
| Project-owned | 84 |
| CC-BY-4.0 | 44 |
| OFL-1.1 | 9 |

The 267 files with no recorded licence have `license: null` and `replacementStatus: needs-licence` in the manifest. A further 141 files are marked `usageStatus: needs_review` (57 Modern and 84 Futuristic); usage disposition and rights clearance are separate review dimensions. This is an evidence/clearance status, not a conclusion that the files infringe third-party rights.

## Font Awesome Free

The 44 Font Awesome Free files retain their CC BY 4.0 headers and legal-page attribution. Keep the header comments in derived files and preserve the existing attribution.

## Project-owned assets

The 84 files marked project-owned are identified individually in the manifest. Do not extend that ownership finding to files marked with an unrecorded licence.

## Audio and achievement icons

The 75 legacy recorded sound files (25 stems in three formats) have been removed from the current asset tree. Active sound effects now use original project-authored Web Audio synthesis; no external recordings are loaded. The 32 SVG achievement badge icons under `assets/images/badge-icons/` remain separate from the ten project-owned in-game achievement emblems and still require source/licence confirmation or replacement.

## Futuristic asset pack

All 161 files under `assets/images/styles/futuristic/` have unrecorded original source/licence evidence. This includes the 77 assets with verified runtime mappings and the 84 still under runtime review. A file being integrated into the game does not clear its licence. Obtain source/creator and licence evidence, retain the evidence, and add required attribution; otherwise decide whether to replace affected assets before release.

## Owner actions

1. Identify the source and licence for the 32 achievement badge icons.
2. Establish provenance/licence for all 161 Futuristic assets.
3. Establish provenance/licence for the 74 Modern assets, including the 57 still under runtime review.
4. Review the remaining unverified files listed in the manifest.
5. Update the manifest and legal attribution only when evidence is available. Do not mark an asset cleared based solely on repository history or owner upload.
