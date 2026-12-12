#!/bin/sh
# Pulls the deploy branch and, when it moved, runs the .cpanel.yml copy.
# Run by a cPanel cron job (docs/hosting-lemgenda.md, section 5).
set -eu
cd "$(dirname "$0")"
old=$(git rev-parse HEAD)
git pull --ff-only --quiet
if [ "$(git rev-parse HEAD)" != "$old" ]; then
  uapi VersionControlDeployment create repository_root="$(pwd)" > /dev/null
fi
