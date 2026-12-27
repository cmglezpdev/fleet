---
name: shadcn-audit
description: "Manual only. Check the UI files a PR changes for hand-made UI that a shadcn/ui component already covers, installed or not, and for colours, radii and shadows that skip the theme's tokens."
argument-hint: "[all | <path>...]"
disable-model-invocation: true
---

# shadcn audit

Agents rebuild components that shadcn/ui already has, and write colours by hand. The aim is one place for each: a control or a divider comes from the UI folder, a colour comes from a token in the theme CSS, and a new look is one edit in one file. This holds for a component as small as Separator, and for one the project has not installed yet.

The report must hold no false positives: every finding in it comes from lint, from two independent reviewers, or from one reviewer whose evidence you checked.

You orchestrate. Do not audit the files yourself. Read only what you need to check a finding or to choose its fix (step 4). Do not edit files before the user replies to the report.

## 1. Scope

From the repo, run `node <folder of this file>/scope.mjs`. With no argument it covers what this branch changes against its PR's base, or against the default branch when it has no PR, including uncommitted files. Pass `all` or paths through when the user gave them. It prints the app folder, the UI folder, the theme CSS, the primitives, the notes file, the base commit, the files in blocks and the shadcn/ui catalogue. With `all` or paths the base is `none`, because the files are audited whole. If it stops with a message or finds no files, tell the user and stop. If it prints a warning, put it in the report.

Read the notes file (`.agents/shadcn-audit.md`) if there is one: paths out of scope, what the project's lint already checks, the project's own drawing, the findings the user chose to keep, and how to take screenshots. Where it disagrees with this file, it wins. If it puts paths out of scope, run the script again with `--exclude <path>` for each.

## 2. Lint

Run the project's lint script. List every error in an audited file first in the report. Reviewers do not report what lint reports.

## 3. Two reviewers per block

For every block, start two reviewers with the same prompt. Neither knows about the other. Start every reviewer of every block at once, in one message, and wait for all of them.

The prompt is: "Read `<absolute path of reviewer.md next to this file>` and follow it." Then add the repo path, the UI folder, the theme CSS, the primitives, the notes file or `none`, the base commit or `none`, the catalogue, and the block's files, one per line.

Model: Claude Sonnet at high effort.

- Claude Code: the `Agent` tool with `subagent_type: "general-purpose"`, `model: "sonnet"`, `effort: "high"`, `run_in_background: false`.
- Codex: T3 `delegate_task` to the Claude provider, with the newest Sonnet that `orchestrator_capabilities` lists. Start them all, then follow the `next` value T3 returns.
- If neither tool is available, run the reviewers on the session model and say so in the report.

## 4. Consensus

Two findings match when two reviewers name the same element, or the same cause, and the same kind. The lines they cite may differ, and they may come from different blocks.

- Both report it: confirmed.
- One reports it: check it yourself. Read what its evidence needs, and apply `reviewer.md` and the notes. Keep it only if the evidence holds exactly as written.
- Neither reports it: do not look for more.

Merge findings with one cause into one entry with every line it hits. When one fix makes another unnecessary, say so. When reviewers suggest different fixes, prefer the one that looks the same as now. If no component or token can keep the look, say what changes on screen.

## 5. Report

Write in the user's language, grouped by file:

```
src/app/Example.tsx
- :42 [broken-composition] A gap on the ToggleGroup leaves its items with square corners. Evidence: toggle-group.tsx:71 `data-[spacing=0]:rounded-none`. Fix: set spacing={1} and drop gap-1.
```

Order: lint errors, the findings, then the `already-there` ones, which this branch did not add, in one short list. Mark with `(verified)` a finding that one reviewer reported and you checked. End with the counts: entries, how many of them are `(verified)`, single-reviewer findings you dropped, and files with none.

Finish by asking which findings to apply and which to keep as they are.

## 6. Keep a finding

When the user keeps a finding, because it is wrong or because the look is deliberate, record it with the reason so that no later audit reports it:

- From lint: in the lint's own exception list if the notes name one, otherwise a disable comment with the reason on that line.
- From a reviewer: under `## Accepted` in the project's `.agents/shadcn-audit.md` (create it if needed). Name the file, the element and the kind, not the line number. If the same wrong finding would come back in other files, write one rule that covers them all.

Never write project facts into this skill's own files.

## 7. Apply

Migrate one component at a time, and compare screenshots before and after. Install a missing component with the shadcn CLI. Move a look to the place that owns it, in this order: a token, the base of the component, a variant or size of the component, a new component in the UI folder. Prefer one shared look over a new variant, and say which pixels change. Delete the CSS rule in the same change, because CSS outside a layer overrides every Tailwind class.
