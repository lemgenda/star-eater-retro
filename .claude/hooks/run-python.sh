#!/bin/sh
# Runs a hook script with the first working Python 3: the project venv
# (Windows or POSIX layout), then python3, then python. The hook payload on
# stdin passes straight through. With no interpreter the call is denied
# (exit 2) with a reason, so the guard never fails open in silence.
set -eu
root=${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}
script=$1
for py in "$root/.venv/Scripts/python.exe" "$root/.venv/bin/python" python3 python; do
  if "$py" -c 'import sys; sys.exit(sys.version_info < (3, 9))' > /dev/null 2>&1; then
    exec "$py" "$root/$script"
  fi
done
echo "No Python 3.9+ found to run $script; install Python 3 to use the git guard." >&2
exit 2
