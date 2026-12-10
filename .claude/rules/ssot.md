---
description: "Enforces Single Source of Truth for all configurations,
inventories, and CLI/API sharing."
---

# Single Source of Truth (SSOT) Governance

- **Canonical Registries:** Every configuration item, project inventory,
hardware mapping, preset schema, and parameter default must be defined in
exactly one authoritative location.
- **Zero Duplicate Inventories:** The list of workspace projects, supported
models, formats, and container definitions must never be duplicated or hardcoded
across multiple scripts. All tools must query the centralized registry.
- **CLI and In-Process Unification:** CLI entry points and internal programmatic
APIs must share the identical underlying service layer. CLI tools must never
shell out via `subprocess` to parallel Python scripts in the same workspace when
in-process invocation or typed service dispatch is available.
