#!/bin/bash
# Commits paths from this shared folder: ./save.sh "message" path [path...]
# The history is a git bundle, because a live .git folder is fragile on a network mount.
# If someone else saves at the same moment, this starts again from their version.
set -euo pipefail
[ $# -ge 2 ] || { echo 'Usage: ./save.sh "message" path [path...]' >&2; exit 1; }
message=$1; shift
root=$(cd "$(dirname "$0")" && pwd -P); bundle=$root/git/econ-sim.bundle
mkdir -p "$root/git"; work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
sum() { [ -f "$bundle" ] && sha256sum < "$bundle" || echo none; }
for try in 1 2 3 4 5; do
  rm -rf "$work"/*; before=$(sum)
  if [ -f "$bundle" ]; then cp "$bundle" "$work/old"; git clone -q --bare -b main "$work/old" "$work/repo"
  else git init -q --bare -b main "$work/repo"; fi
  g() { git --git-dir="$work/repo" --work-tree="$root" "$@"; }
  g config core.bare false
  cd "$root"
  g rev-parse -q --verify HEAD > /dev/null && g reset -q
  g add -A -- "$@"
  if g diff --cached --quiet; then echo "Nothing to save"; exit 0; fi
  g commit -q -m "$message"; commit=$(g rev-parse HEAD)
  g bundle create -q "$work/new" HEAD main
  g bundle verify -q "$work/new"
  [ "$(sum)" = "$before" ] || continue
  cp "$work/new" "$bundle.$$"; mv "$bundle.$$" "$bundle"
  sleep 10 # the mount can take a moment to settle, and another save may have landed
  cp "$bundle" "$work/check"
  if git clone -q --bare -b main "$work/check" "$work/verify" 2> /dev/null && git --git-dir="$work/verify" merge-base --is-ancestor "$commit" main 2> /dev/null; then
    g log -1 --format='Saved %h %s'; exit 0
  fi
done
echo "Could not save after 5 tries. Your files are untouched." >&2; exit 1
