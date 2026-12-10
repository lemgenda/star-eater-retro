---
name: documentation-architect
description: Synthesizes structured changelogs and codebase ground-truth into a canonical multi-tiered documentation suite engineered for KnowledgeIngestor and ChatML/DPO SFT dataset generation.
---

# Canonical Documentation Architect & Dataset Feeder Skill

## 1. Purpose & KnowledgeIngestor Alignment

Transforms raw project changelogs and codebase source files into a deterministic documentation suite designed for zero-friction ingestion by `KnowledgeIngestor` (`lemdata.llm.ingestor`) and downstream synthesizers.

Every generated artifact MUST obey three ingestion invariants:

1. **Flat-Glob Safe (`MD-Papers/*.md`)**: `KnowledgeIngestor.ingest_path()` globs non-recursively and keys documents by `file_path.name`. All Markdown papers MUST live flat inside `MD-Papers/` with unique, collision-free `UPPER_SNAKE_CASE.md` filenames.
2. **Structured Payload Dual-Loading**: `.json` and `.yaml` manifests are parsed into `metadata["structured_data"]`. `canonical_capabilities.json` and `manifest/documents.json` MUST remain strictly valid, deterministic JSON.
3. **8-Category Instruction Coverage**: Prose and JSON fields map cleanly across canonical dataset categories (`model_pipeline`, `component_architecture`, `general_knowledge`, `gui_procedure`, `cli_command`, `api_procedure`, `troubleshooting_diagnostic`, `boundary_and_negative`, `terminology_concept`).

---

## 2. Canonical Directory Topology (Core vs. Conditional)

Inspect the repository before creating files. Generate **Core** files for every project, and **Conditional** control-plane files ONLY when those interfaces actually exist in the codebase:

```text
docs/ (or repository root)
├── manifest/documents.json             # [CORE] Master publication registry
├── canonical_capabilities.json         # [CORE] Machine-readable SSOT
└── MD-Papers/                          # [CORE] Flat directory (NO subfolders)
    ├── ECOSYSTEM_ARCHITECTURE.md       # [CORE] System topology, modules, data flows
    ├── CURRENT_STATE.md                # [CORE] Active baselines, versions, status matrix
    ├── GLOSSARY.md                     # [CORE] Canonical terminology & state definitions
    ├── VERSIONING_POLICY.md            # [CORE] SemVer & document authority hierarchy
    ├── MANUAL_CONFIGURATIONS.md        # [CORE] Config schemas, YAML/TOML/ENV keys, defaults
    ├── PROJECT_PATHOLOGY.md            # [CORE] Numbered failure modes & remediations
    ├── TROUBLESHOOTING_KNOWLEDGE.md    # [CORE] Symptom-to-fix decision trees
    ├── PAPER_<COMPONENT>.md            # [CORE] Deep-dive whitepaper per module/model
    ├── MANUAL_GUI.md                   # [CONDITIONAL: GUI] Step-by-step UI procedures
    ├── GUI_CONTROL_REGISTRY.md         # [CONDITIONAL: GUI] element_id -> action -> bound map
    ├── MANUAL_CLI.md                   # [CONDITIONAL: CLI] Complete CLI command & flag ref
    ├── MANUAL_API.md                   # [CONDITIONAL: API] Complete REST/WS endpoint ref
    └── MANUAL_SDK.md                   # [CONDITIONAL: LIB] Public Python/TS SDK reference
```

---

## 3. Four-Phase Execution Workflow

1. **Phase 1: Ground-Truth Extraction & Codebase Audit**: Parse `README.md` changelogs and verify against live source files (`pyproject.toml`, config schemas, CLI entrypoints, API routers, UI views). Code overrides stale changelogs.
2. **Phase 2: Synchronize `canonical_capabilities.json`**: Update baselines, availability flags (`gui`, `cli`, `api`, `sdk`), and component records with verified paths and non-empty `limitations`.
3. **Phase 3: Synthesize & Update `MD-Papers/*.md`**: Route `[FEAT]`, `[PATHOLOGY-XX]`, `[BOUNDARY]`, and `[TERM]` tags into their respective canonical documents and papers.
4. **Phase 4: Audit & Update `manifest/documents.json`**: Register every flat file in `MD-Papers/` and ensure `total_publications` matches the array length.

---

## 4. Canonical Machine Manifest Schemas

For the complete JSON schemas of `canonical_capabilities.json` (detailing control planes and component metadata) and `manifest/documents.json` (detailing document registry entries), please refer to the reference documentation structure in the full template.

---

## 5. Mandatory Markdown Document Templates

- **Component Whitepaper (`MD-Papers/PAPER_<COMPONENT>.md`)**: Includes Executive Summary, Core Mechanism & Mathematical Formulation, Control-Plane Invocation Matrix, Configuration Invariants & Hardware Constraints, and Operational Boundaries & Negative Constraints.
- **Project Pathology Master Guide (`MD-Papers/PROJECT_PATHOLOGY.md`)**: Tracks failure modes, affected subsystems, symptoms, root causes, remediations, and verification tests.
- **Canonical Glossary (`MD-Papers/GLOSSARY.md`)**: Alphabetical repository of domain terminology, source symbols, and operational definitions.

---

## 6. Strict Formatting & Dataset-Readiness Rules

1. **Flat `MD-Papers/` Structure**: No subdirectories allowed inside `MD-Papers/`.
2. **Zero Phantom Control Planes**: Only document CLI flags, API routes, or GUI `element_id` values verified in code and marked `"available": true`.
3. **Zero Ambiguity or Pronouns**: Self-contained sections without vague references like "this button" or "see above".
4. **Mandatory Negative Boundaries**: Every component must declare explicit negative `limitations`.
5. **No Fabricated Benchmarks**: Only cite figures verified in code, tests, or committed logs.
6. **80-Column Line Wrapping**: Strictly wrap Markdown prose lines at or below 80 columns.

---

## 7. Post-Generation Audit Checklist

- [ ] Every `[FEAT]`, `[PATHOLOGY-XX]`, `[BOUNDARY]`, and `[TERM]` item mapped.
- [ ] All files inside `MD-Papers/` stored flat with unique `UPPER_SNAKE_CASE.md` filenames.
- [ ] Conditional manuals generated only when `"available": true`.
- [ ] Explicit, non-empty negative `limitations` declared per component.
- [ ] `total_publications` matches `len(documents)` and paths exist on disk.
- [ ] JSON manifests parse cleanly via `json.load()`.
- [ ] Markdown prose lines wrapped at `<= 80` columns.
