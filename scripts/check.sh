#!/usr/bin/env bash
# Every skill here is manual-only: Claude Code reads `disable-model-invocation`,
# Codex reads `allow_implicit_invocation`. Fails if a skill can be invoked by a model.
set -euo pipefail
cd "$(dirname "$0")/.."
fail=0
for dir in skills/*/; do
  name=$(basename "$dir")
  skill="$dir/SKILL.md"
  yaml="$dir/agents/openai.yaml"
  err() { echo "$name: $1"; fail=1; }
  [ -f "$skill" ] || { err "missing SKILL.md"; continue; }
  front=$(awk 'NR==1 && /^---$/ {on=1; next} on && /^---$/ {exit} on' "$skill")
  grep -qx "name: $name" <<<"$front" || err "frontmatter name must be '$name'"
  grep -q '^description: "Manual only\. ' <<<"$front" || err "description must start with 'Manual only.'"
  grep -qx 'disable-model-invocation: true' <<<"$front" || err "frontmatter needs 'disable-model-invocation: true'"
  [ -f "$yaml" ] && grep -q '^  allow_implicit_invocation: false$' "$yaml" \
    || err "agents/openai.yaml needs 'policy: allow_implicit_invocation: false'"
done
[ "$fail" = 0 ] && echo "ok: $(ls -d skills/*/ | wc -l | tr -d ' ') skills, all manual-only"
exit "$fail"
