---
description: "Enforces zero-tolerance for warning suppression, error swallowing,
and bypassing linter/compiler diagnostics."
---

# Error and Warning Resolution Governance

- **Zero Tolerance for Error/Warning Suppression:** It is strictly forbidden to
ignore, suppress, silence, `except pass`, silent pass, or dismiss any warning or
error instead of finding the root cause and fixing the issue properly. This
policy applies universally across all languages, runtimes, frameworks, and tools
in the workspace (Python, TypeScript, JavaScript, Rust, HTML, CSS, Markdown,
YAML, JSON, PowerShell).
- **Zero Inline Diagnostic Suppressions:** No inline silencing directives are
permitted under any circumstance:
  - Python: Strictly no `# type: ignore`, `# noqa`, `# pylint: disable`, `#
pragma: no cover` (used to bypass tests), or Ruff/Flake8 comment exemptions.
  - TypeScript / JavaScript: Strictly no `// @ts-ignore`, `// @ts-expect-error`,
`// @ts-nocheck`, `/* eslint-disable */`, `// eslint-disable-next-line`, or
rule-level disable comments.
  - Rust: Strictly no unapproved `#[allow(...)]` attributes hiding warnings.
- **Zero Configuration-Based Warning / Diagnostic Suppressions:** It is strictly
forbidden to alter linter, compiler, bundler, or parser configuration files to
hide, ignore, or downgrade diagnostics, errors, or version incompatibilities.
Flags such as `warnOnUnsupportedTypeScriptVersion: false`, `--ignore-errors`,
`ignoreBuildErrors: true`, `failOnError: false`, or `-Wno-*` are strictly
prohibited. Tools must run with full diagnostic reporting enabled.
- **Zero Programmatic Warning Suppressions:** Calls to
`warnings.filterwarnings()`, `warnings.simplefilter("ignore")`, overriding
`sys.excepthook` to hide traces, silencing `process.on('warning')`, or patching
`console.warn` / `console.error` to empty no-ops are strictly forbidden.
- **Zero Silent Crashes & Error Swallowing:** Every exception block must catch
specific, expected exception types, execute appropriate recovery or cleanup, and
emit structured diagnostic logging (`logger.debug`, `logger.warning`,
`logger.error`). Bare `except:`, `except Exception: pass`, empty `catch (e) {}`,
unhandled promise rejections, or ignoring process exit codes without structured
handling is an absolute violation.
- **Validation and Linting Standards:** Rules are identical for all linting,
static analysis, type checking, or syntax errors and warnings found during
compilation, validation, linting, packaging, or test runs.
- **Mandatory Root Cause Resolution:** Absolutely no avoiding, bypassing, or
ignoring any warning or error of any kind. The only permitted resolution for any
conflict, diagnostic warning, version incompatibility, or runtime failure is
finding and fixing the root cause at the source (e.g. updating toolchains,
resolving dependency version matrices, correcting types, refactoring logic).
Never work around an issue by silencing the tool that caught it.
