---
name: changelog-architect
description: Enforces structured, deterministic pre-commit changelog entries in README.md so entries can be programmatically parsed into Architecture/Features Whitepapers, Pathology Master Guides, Machine Capability Manifests, and LLM SFT Datasets. Trigger this skill before any git commit or when updating project changelogs.
---

# Changelog Architect & Whitepaper Feeder Skill

## 1. Purpose & Ecosystem Governance

Every Git commit in this ecosystem is gated by a mandatory pre-commit check
requiring an updated changelog in `README.md`. Furthermore, changelog entries
serve as the **Single Source of Truth (SSOT)** for downstream generation of:

1. **Technical Whitepapers & Manuals (Features & Control Planes)**: Chronological
   feature additions, formulas, schemas, GUI/CLI/API procedures, and
   implementation status (`ACTIVE`, `INACTIVE (Unwired)`, `DEPRECATED`).
2. **Pathology Master Guides (Bug Fixes & Edge Cases)**: Numbered pathologies
   documenting root causes, recognition metrics/symptoms, and concrete
   remediations.
3. **Machine Capability Manifests (`canonical_capabilities.json`)**: Structured
   model, route, hardware constraint, and negative-boundary schemas used to
   synthesize LLM helper training datasets (`boundary_and_negative`,
   `gui_procedure`, `cli_command`, `api_procedure`, `terminology_concept`).

You MUST format every changelog entry according to the strict schema below
before authorizing or executing a `git commit`.

---

## 2. Pre-Commit Execution Workflow

Whenever asked to prepare a commit, stage changes, or update the changelog:

1. **Inspect Diff**: Run `git diff --staged` (or `git diff` if unstaged) and
   check the current version in `pyproject.toml` or `README.md`.
2. **Classify Changes**: Separate every logical change into one of four
   deterministic categories:
   - **FEATURE (`[FEAT]`)**: New capability, architectural upgrade, schema
     change, control-plane addition, or refactor.
   - **PATHOLOGY (`[PATHOLOGY-XX]`)**: Bug fix, crash prevention, hardware
     bottleneck remediation, or numerical stability fix.
   - **BOUNDARY (`[BOUNDARY]`)**: Hard operational constraint, unsupported
     input format, VRAM floor, deprecated path, or safety lock.
   - **TERMINOLOGY (`[TERM]`)**: New canonical domain term, state enum,
     metric name, or architectural acronym.
3. **Draft Entry**: Write the structured entry under `## Changelog` at the top
   of the version history in `README.md`.
4. **Enforce Hygiene Rules**:
   - Strictly wrap all Markdown lines at **<= 80 columns** (excluding tables
     and code blocks) to prevent pre-commit line-length blocks
     (`lem-env check-lines --staged`).
   - Never cite unverified or fabricated benchmark numbers.
   - Explicitly flag dead/unwired code paths as `INACTIVE (Unwired)` or
     `NOT_IMPLEMENTED`.

---

## 3. Canonical Changelog Entry Schema

Every version block in `README.md` MUST follow this exact structural template:

```markdown
### [vX.Y.Z] - YYYY-MM-DD

#### Features & Architecture
- **[FEAT] <Subsystem/Component>: <Concise Title>** (`path/to/file.py`)
  - **Mechanism**: <1-2 sentences explaining how it works, key classes/functions, or mathematical formulas>.
  - **Control Planes**: <GUI `element_id` | CLI command | API `METHOD /route` (or `None - Internal`)>.
  - **Invariants & Config**: <Keys read from config/registry, CLI flags, API routes, or schemas enforced>.
  - **Status**: `ACTIVE` | `INACTIVE (Unwired)` | `DEPRECATED`

#### Pathologies & Remediations
- **[PATHOLOGY-<ID|NEW>] <Failure Name>** (`path/to/file.py`)
  - **Symptom / Recognition**: <Exact error message, log string, hardware bottleneck, or metric divergence>.
  - **Root Cause**: <Technical reason why the failure occurred (e.g., VRAM fragmentation, race condition, dtype overflow)>.
  - **Remediation**: <Exact fix implemented and how it prevents recurrence>.
  - **Verification**: <Unit test path or hardware gate used to verify>.

#### Boundaries & Negative Constraints
- **[BOUNDARY] <Subsystem/Component>: <Constraint Title>** (`path/to/file.py`)
  - **Limitation**: <What is explicitly unsupported, forbidden, or gated (e.g., resolution cap, VRAM floor, input type)>.
  - **Enforcement**: <Exact exception raised, HTTP status code, CLI exit code, or GUI lock behavior>.

#### Terminology & Glossary
- **[TERM] <Canonical Term>**: <1-sentence definition and subsystem context>.
```

*(Note: Omit any `####` subsection if a commit contains zero items of that
type, but NEVER omit the version header or required bullet metadata fields.)*

---

## 4. Strict Formatting & Extraction Rules

1. **Tag Prefixes Are Mandatory**:
   - Every feature bullet MUST start with `- **[FEAT]` so whitepaper parsers
     can extract architectural entries.
   - Every bug/stability fix MUST start with `- **[PATHOLOGY-NEW]**` (or
     `- **[PATHOLOGY-XX]**` if updating an existing numbered pathology) so
     pathology parsers can extract diagnostic entries.
   - Every hard constraint or deprecation MUST start with `- **[BOUNDARY]**`
     so dataset generators can synthesize negative/refusal training pairs.
   - Every new domain definition MUST start with `- **[TERM]**` so glossary
     parsers can update `GLOSSARY.md`.
2. **Inline Code & Math Grounding**:
   - Wrap all file paths, function names, config keys, GUI IDs, and CLI
     commands in backticks (e.g., `training/ratchet.py`, `sample_fraction`).
   - Use standard LaTeX (`$ ... $` or `$$ ... $$`) for loss formulations,
     memory complexity bounds, and threshold invariants.
3. **No Hand-Waving or Filler**:
   - Forbidden phrases: *"Improved performance"*, *"Fixed various bugs"*,
     *"Updated logic"*, *"Refactored code for cleanliness"*.
   - Required specificity: State exact thresholds, tensor shapes, parameter
     counts, HTTP status codes, or latency deltas (e.g., *"Reduced shard open
     time from 100.7 s to 10.6 s via byte-offset lookup"*).
4. **80-Column Line Wrapping**:
   - Wrap prose lines cleanly at or before 80 characters. Do not break inline
     URLs or markdown table rows.

---

## 5. Examples of Valid Entries

### Good Feature Entry

```markdown
- **[FEAT] Governance: Bounded Epoch Budget & Honoured Early Stop**
  (`training/epoch_budget.py`)
  - **Mechanism**: Replaces the open-ended `while True` training loop with
    `EpochBudgetPolicy`, evaluating convergence, governor `early_stop`, and
    hard epoch ceilings (\(E_{\text{trained}} \le E + E_{\max}\)) after each epoch.
  - **Control Planes**: GUI `train-input-extension-epochs` | CLI
    `lemtrain train --epochs` | API `POST /api/training/train`
  - **Invariants & Config**: Reads `training_budget.extension_epochs` (default
    `10`) and `training_budget.max_extension_epochs` (default `0`). Records stop
    reasons (`converged`, `early_stop`, `budget_reached`, `extension_limit`) in
    `TrainingSummary.stop_reason`.
  - **Status**: `ACTIVE`
```

### Good Pathology Entry

```markdown
- **[PATHOLOGY-70] Distributed Rank Asymmetry in Intra-Epoch Save Cadence**
  (`training/checkpoint/lifecycle.py`)
  - **Symptom / Recognition**: Under multi-GPU DDP, Rank 0 triggers unintended
    `progress.pth` disk writes every 25 batches (~6–10 s), causing severe I/O
    thrashing and log flooding.
  - **Root Cause**: Non-zero worker ranks exited `save_progress_now()` before
    updating `self.tracking.last_progress_save_time`, causing `any_rank()` all-reduce
    consensus gates to evaluate `elapsed >= min_progress_interval_sec` as `True`
    on every subsequent check.
  - **Remediation**: Moved `self.tracking.last_progress_save_time = now` above
    the `dist.get_rank() != 0` early return so all ranks synchronize save
    timestamps identically.
  - **Verification**: `tests/unit/test_ddp_cadence.py`
```

### Good Boundary Entry

```markdown
- **[BOUNDARY] Restoration: UPN v2 1080p Tiling Floor on 6GB VRAM**
  (`LemGendaryModels/upn_v2/model.py`)
  - **Limitation**: Un-tiled full-frame inference on inputs exceeding
    `1920x1080` is unsupported on GPUs with `<= 6.0 GB` VRAM.
  - **Enforcement**: Raises `VRAMBudgetExceededError` unless `tile_size > 0` is
    passed via CLI `--tile-size` or GUI `restore-toggle-auto-tile`.
```

### Good Terminology Entry

```markdown
- **[TERM] Model Soup**: Weight-space linear interpolation across multiple
  fine-tuned donor checkpoints sharing identical architecture topology via
  `lemtrain soup`.
```

---

## 6. Post-Draft Checklist Before Committing

Before finishing your response or running `git commit`:

- [ ] Does every bullet begin with `**[FEAT]**`, `**[PATHOLOGY-...]]**`,
      `**[BOUNDARY]**`, or `**[TERM]**`?
- [ ] Are all required sub-bullets populated with concrete technical details?
- [ ] Are all prose lines <= 80 columns?
- [ ] Is the version header aligned with `pyproject.toml`?
