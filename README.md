# fleet

Skills I run by hand in Claude Code, Codex and other agents. They are prompts, so no skill here lets a model invoke it on its own: each one sets `disable-model-invocation: true` (Claude Code) and `allow_implicit_invocation: false` in `agents/openai.yaml` (Codex). `scripts/check.sh` fails CI if one does not.

| Skill | What it does |
| --- | --- |
| [`agent-text-audit`](skills/agent-text-audit/SKILL.md) | Cuts the text agents pile up (AGENTS.md, skills, docs, code comments): what a machine can check becomes lints, types and tests, and a blinded ablation eval decides what else stays. |
| [`shadcn-audit`](skills/shadcn-audit/SKILL.md) | Two independent reviewers find hand-made UI that a shadcn/ui component should replace. Project specifics go in the project's `.agents/shadcn-audit.md`. |

## Install

```sh
npx skills@latest add cmglezpdev/fleet -g
```

Or clone and link, so edits in the clone show up everywhere:

```sh
git clone git@github.com:cmglezpdev/fleet.git ~/Dev/fleet
~/Dev/fleet/scripts/link.sh   # links into ~/.claude/skills and ~/.agents/skills
```

Run one with `/agent-text-audit` (Claude Code) or `$agent-text-audit` (Codex).
