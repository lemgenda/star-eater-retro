"""PreToolUse hook: deny Git writes that target the main branch.

Enforces .claude/rules/git-governance.md under the Claude Code hook protocol.
Feature-branch work is permitted; main is write-protected.
"""

from __future__ import annotations

import json
import logging
import re
import subprocess
import sys
from pathlib import Path

logger = logging.getLogger("agents.hooks.guard_git")

_PROTECTED_BRANCH = "main"

# Command boundary: start of line, or a shell separator, or a subshell open.
_SEP = r"(?:^|[;&|\n(])\s*"
# A git invocation, allowing global options (-C <dir>, -c <k=v>, --flag[=value]).
_GIT_PREFIX = _SEP + r"\bgit(?:\s+(?:-C\s+\S+|-c\s+\S+|--[\w-]+(?:=\S+)?))*"

# Subcommands that mutate the checked-out branch's staging area, working tree,
# history, or tags. Any of these while on main is a write to main.
_GIT_BRANCH_MUTATION = re.compile(
    _GIT_PREFIX
    + r"\s+(?:add|commit|reset|revert|am|rm|mv|restore|tag|merge|rebase|cherry-pick)\b",
    re.IGNORECASE,
)

# Push, with everything after it on the same line captured for refspec inspection.
_GIT_PUSH = re.compile(
    _GIT_PREFIX + r"\s+push\b(?P<rest>[^;&|\n]*)",
    re.IGNORECASE,
)

# A refspec (or bare branch token) that names main as a source or target.
_PUSH_TARGETS_MAIN = re.compile(
    r"(?:^|\s)(?:[\w./-]*:)?main(?:\s|$)",
    re.IGNORECASE,
)

# Bare switch to main (no -b/-c); used for compound-command detection.
_SWITCH_TO_MAIN = re.compile(
    _GIT_PREFIX
    + r"\s+(?:checkout|switch)\s+(?:--\s+)?(?:refs/heads/)?main(?:\s|$)",
    re.IGNORECASE,
)

# Branch (re)creation that targets main explicitly, e.g. checkout -B main, switch -c main.
_RECREATE_MAIN = re.compile(
    _GIT_PREFIX
    + r"\s+(?:checkout|switch)\s+-[bBcC]\s+(?:refs/heads/)?main(?:\s|$)",
    re.IGNORECASE,
)

_DENY_REASON = (
    "The main branch is write-protected. Feature-branch writes are permitted; "
    "promotion of work to main is a human action (.claude/rules/git-governance.md)."
)


def _current_branch(cwd: Path) -> str:
    """Return the checked-out branch name, or an empty string if unavailable."""
    try:
        result = subprocess.run(
            ["git", "rev-parse", "--abbrev-ref", "HEAD"],
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
    except (subprocess.SubprocessError, OSError) as exc:
        logger.error("Could not resolve current branch: %s", exc)
        return ""
    if result.returncode != 0:
        logger.warning(
            "git rev-parse exited with %s: %s",
            result.returncode,
            result.stderr.strip(),
        )
        return ""
    return result.stdout.strip()


def _deny() -> dict:
    return {
        "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": _DENY_REASON,
        }
    }


def _command_line(payload: dict) -> str:
    if str(payload.get("tool_name", "")) != "Bash":
        return ""
    tool_input = payload.get("tool_input")
    if not isinstance(tool_input, dict):
        return ""
    command = tool_input.get("command")
    return command if isinstance(command, str) else ""


def _cwd(payload: dict) -> Path:
    candidate = payload.get("cwd")
    if isinstance(candidate, str) and candidate:
        return Path(candidate)
    return Path.cwd()


def _compound_checkout_main_then_mutation(command_line: str) -> bool:
    """True if the command switches to main and mutates within the same line."""
    for match in _SWITCH_TO_MAIN.finditer(command_line):
        after = command_line[match.end():]
        if _GIT_BRANCH_MUTATION.search(after):
            return True
    return False


def _pushes_to_main(command_line: str) -> bool:
    """True if any push in the command targets main via refspec."""
    for match in _GIT_PUSH.finditer(command_line):
        if _PUSH_TARGETS_MAIN.search(match.group("rest")):
            return True
    return False


def _implicit_push_from_main(command_line: str, current_branch: str) -> bool:
    """True if a push would implicitly push main because no refspec is given."""
    if current_branch != _PROTECTED_BRANCH:
        return False
    for match in _GIT_PUSH.finditer(command_line):
        rest = match.group("rest").strip()
        positionals = [token for token in rest.split() if not token.startswith("-")]
        # positionals: [] | [remote] | [remote, refspec, ...]
        # A bare push (<= 1 positional) implicitly pushes the current branch.
        if len(positionals) <= 1:
            return True
    return False


def decide(payload: dict, current_branch: str) -> dict:
    """Return the Claude Code permission decision for one tool call payload."""
    command_line = _command_line(payload)
    if not command_line:
        return {}

    if _RECREATE_MAIN.search(command_line):
        return _deny()
    if _pushes_to_main(command_line):
        return _deny()
    if _compound_checkout_main_then_mutation(command_line):
        return _deny()
    if _implicit_push_from_main(command_line, current_branch):
        return _deny()
    if current_branch == _PROTECTED_BRANCH and _GIT_BRANCH_MUTATION.search(command_line):
        return _deny()
    return {}


def main() -> int:
    """Read the payload from stdin and write the decision to stdout."""
    raw = sys.stdin.read()
    if not raw.strip():
        return 0
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        logger.error("Unreadable hook payload, allowing the call: %s", exc)
        return 0
    decision = decide(payload, _current_branch(_cwd(payload)))
    if decision:
        json.dump(decision, sys.stdout)
    return 0


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, stream=sys.stderr)
    sys.exit(main())