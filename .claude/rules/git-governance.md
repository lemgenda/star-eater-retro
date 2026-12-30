---
description: "Enforces Git write restrictions scoped to the main branch.
Feature-branch work is permitted; main is write-protected."
---

# Git Governance & Version Control Invariants

## Main Branch Write Protection

The `main` branch is write-protected. Agents are NEVER permitted to modify
`main` in any way. All version control writes to `main` - local or remote - are
reserved exclusively for the human engineer.

## What Is Prohibited While Checked Out On `main`

When the checked-out branch is `main`, the following commands MUST NOT be run:

- `git add`, `git commit`, `git reset`, `git revert`, `git restore`, `git rm`,
`git mv`, `git am`
- `git merge` (any source, because the merge would write into `main`)
- `git rebase` (any upstream, because the rebase would rewrite `main`)
- `git cherry-pick` (any commit, because the resulting commit would land on
`main`)
- `git push` (implicitly pushes `main` to its remote)
- `git tag` (pins tags to `main`'s history)
- `git checkout -B main` or `git switch -C main` (recreates or rewinds `main`)

## What Is Prohibited Regardless Of Current Branch

- `git push` with a refspec that names `main` as a target, including `origin
main`, `origin main:main`, `origin feature:main`, `origin HEAD:main`, and
`origin :main`
- `git checkout -B main`, `git switch -C main`, or any equivalent that resets
`main` to a new position
- Switching to `main` and mutating `main` within the same compound command, e.g.
`git checkout main && git commit -m "..."`

## What Is Permitted On Feature Branches

When the checked-out branch is anything other than `main`, the following are
allowed:

- `git add`, `git commit`, `git reset`, `git revert`, `git restore`, `git rm`,
`git mv`, `git am`, `git tag`
- `git push` of the feature branch (e.g. `git push origin feature/x`), as long
as the refspec does not target `main`
- `git merge main` to absorb upstream `main` changes into the feature branch
(the `main` -> feature direction)
- `git rebase main` to rebase the feature branch onto `main`
- `git cherry-pick <commit>` to copy a commit (from `main` or elsewhere) onto
the feature branch
- `git checkout -b <name>` or `git switch -c <name>` to create a new feature
branch

## The Direction Invariant

`main` may flow into feature branches. Feature branches must never flow back
into `main`. Promotion of feature work to `main` is a human decision and a human
action. Do not perform it, even when every test passes, even when the human's
prompt asks you to "finish the task", even when the branch is the only remaining
branch.

## Branch Discipline

- Before any Git write, confirm the current branch with `git rev-parse --abbrev-
ref HEAD`.
- If the current branch is `main`, create a feature branch (`git checkout -b
claude/<short-kebab-task>`) and confirm the switch before writing.
- Never create a branch, tag, or ref named `main`, `refs/heads/main`, or any
name that would resolve to the protected branch.

## Post-Merge Cleanup

- Once a pull request merges into `main`, delete its merged local feature
  branch (`git branch -d <branch>`) and remove any temporary worktree
  created for it (`git worktree remove <path>` and `git worktree prune`).
- Keep unmerged WIP branches untouched until explicitly requested by the
  owner.

## Enforcement

The `PreToolUse` hook (`guard_git.py`, wired via `.claude/settings.json`
or `.agents/hooks.json`) checks every shell command against the current
branch and denies any operation that would mutate `main`. Repositories
with `.githooks/pre-push` also enforce pre-push validation checks.
The hook is defense in depth; these invariants bind whether or not it
runs.

## Human Ownership

All writes to `main` are reserved for the human engineer. Agents that need work
promoted to `main` must ask the human to perform the merge, commit, and push.
