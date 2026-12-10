---
description: "Enforces strict path portability. Prevents the use of absolute
paths anywhere in the codebase."
---

# Strict Relative Paths Governance

- **Zero Hardcoded Absolute Paths Invariant:** Hardcoded absolute paths (e.g.
C:\..., File:///C:/..., /home/..., /Users/...) are permanently and strictly
forbidden across all files in the workspace (Python, TypeScript, Markdown, HTML,
JSON, YAML, shell scripts, notebooks).
- **Dynamic Portability Resolution:** All internal references, dataset
locations, file assets, dependencies, and inter-project links must resolve
relative to `Path(__file__)`, project root variables, or standard portable
relative URLs (`./`, `../`). Code and documentation must remain 100% portable
across machines, operating systems, and directory mount roots.
