#!/usr/bin/env bash
# Symlink every skill in this repo into the global skill folders, so edits here
# show up everywhere. Safe to re-run. Never replaces a real folder.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
targets=("$HOME/.claude/skills" "$HOME/.agents/skills")
for dir in "$repo"/skills/*/; do
  name=$(basename "$dir")
  for target in "${targets[@]}"; do
    mkdir -p "$target"
    link="$target/$name"
    if [ -L "$link" ]; then
      ln -sfn "${dir%/}" "$link"
    elif [ -e "$link" ]; then
      echo "skip $link: a real folder is there"; continue
    else
      ln -s "${dir%/}" "$link"
    fi
    echo "$link -> ${dir%/}"
  done
done
