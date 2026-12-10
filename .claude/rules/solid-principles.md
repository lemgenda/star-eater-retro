---
description: "Enforces S.O.L.I.D. architectural and clean code standards across
all modules, classes, and services."
---

# S.O.L.I.D. Architectural & Clean Code Standards

All modules, classes, and services across the workspace must strictly adhere to
S.O.L.I.D. principles:

1. **Single Responsibility Principle (SRP):**
   - Every module, class, and function must have exactly one clear reason to
change and a well-bounded scope of responsibility.
   - Monolithic God objects, dual-purpose scripts, and files exceeding
reasonable cognitive limits (e.g. monolithic validators, multi-thousand line
generators) must be decomposed into cohesive, single-purpose submodules and
strategy patterns.
   - CLI wrappers must only handle argument ingestion and UI presentation; core
orchestration and computation must reside in dedicated service layers.

2. **Open/Closed Principle (OCP):**
   - Core engines, validators, parsers, and format handlers must be open for
extension via pluggable strategy interfaces, registries, or providers, but
closed for modification.
   - Adding a new validator gate, degradation filter, dataset container format,
or model loader must never require editing core execution loops.

3. **Liskov Substitution Principle (LSP):**
   - Subclasses and strategy implementations must strictly satisfy the
contracts, protocols, and invariants of their base abstractions.
   - Callers must be able to substitute any provider without special-case
branching or runtime type sniffing.

4. **Interface Segregation Principle (ISP):**
   - Clients must never be forced to depend on methods or options they do not
use.
   - Prefer fine-grained, purpose-built protocols, abstract base classes, and
typed configuration objects over bloated monolithic interfaces or passing dozens
of loose keyword arguments across function boundaries.

5. **Dependency Inversion Principle (DIP):**
   - High-level orchestration policies must depend on abstractions (protocols,
ABCs, service interfaces), not on concrete low-level implementation details,
external subprocess wrappers, or hardcoded platform paths.
   - External CLI utilities and operating system operations must be abstracted
through typed adapters.
