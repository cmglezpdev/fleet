---
name: shadcn-audit
description: "Audit changed UI files for hand-made UI that a shadcn/ui component should replace, and for components repainted outside `components/ui`. The project's lint checks what is mechanical, and two Sonnet reviewers read each block of files independently. Run only when the user asks, with /shadcn-audit (Claude Code) or $shadcn-audit (Codex). Optional argument: `all` for every UI file, or file paths."
disable-model-invocation: true
---

# shadcn audit

The aim is one way to build each control: the component in `components/ui`. It starts as a shadcn/ui component and the project edits it freely, so it holds its own look, motion, variants and sizes. Screens use it and never repaint it, and colours come from the tokens in the theme CSS. Then a new look is one edit in one file. The report must hold no false positives: every finding in it comes from lint, from two independent reviewers, or from one reviewer whose evidence you checked.

You orchestrate. Do not read the audited files yourself, except the lines a single reviewer cites (step 5). Do not edit files.

## 0. Project

Read `components.json` at the repo root. If there is none, say the project does not use shadcn/ui and stop.

- UI folder: `aliases.ui`, resolved through the `paths` in `tsconfig.json` (`@/components/ui` with `@/*` → `src/renderer/app/*` is `src/renderer/app/components/ui`). If that fails, `git ls-files '*components/ui/*'`.
- App root: the folder that holds `components/` (`src/renderer/app` in that example). Every `.tsx` and `.css` file under it, except the UI folder, is in scope.
- Theme CSS: `tailwind.css`.
- Primitives: a `style` that starts with `base-` uses Base UI (a trigger takes `render={<Button />}`, state shows as `data-pressed`, `data-checked`, `data-open`). Any other style uses Radix (`asChild`, `data-state`).

Then read `.agents/shadcn-audit.md` if it exists. It holds this project's notes: paths out of scope, which kinds its lint already checks, the project's own drawing, accepted design choices, and how to screenshot the app. Where it disagrees with this file, it wins.

The files in the UI folder are the project's own. What they look like, and how they differ from what the shadcn CLI writes, is out of scope.

## 1. Scope

With no argument, audit the in-scope files this branch changes against `main`, including uncommitted and untracked files:

```sh
base=$(git merge-base HEAD origin/main 2>/dev/null || git merge-base HEAD main)
{ git diff --name-only --diff-filter=d "$base"; git ls-files --others --exclude-standard; } \
  | sort -u | grep -E "^$app_root/.*\.(tsx|css)$" | grep -v "^$ui_folder/"
```

With `all`, audit every in-scope file from `git ls-files`, and set the base to `none`. With paths, audit those files and keep the base. If the list is empty, say so and stop.

## 2. Lint

Run the project's lint script (`lint` in `package.json`, with the project's package manager). List every error in an audited file first: the branch cannot merge with them. Reviewers do not report what lint reports.

## 3. Blocks

Only the `.tsx` files go to reviewers. A reviewer greps the CSS when a class needs it.

Count the lines of each file (`wc -l`). Reviewers read whole files, so size the blocks by file length:

- Total of 1000 lines or less: one block with every file.
- More: sort the files by path, so files in the same folder stay together, and fill blocks of at most 1000 lines in that order. Never split a file. A file longer than 1000 lines is a block of its own.

## 4. Two reviewers per block

For every block, start two reviewers with the same prompt. Neither knows about the other. Start every reviewer of every block at once, in one message, and wait for all of them.

The prompt is: "Read `<absolute path of reviewer.md next to this file>` and follow it." Then add the UI folder, the theme CSS, the primitives (Base UI or Radix), the path of `.agents/shadcn-audit.md` or `none`, the base commit (`$base` or `none`), and the block's file list, one path per line.

Model: Claude Sonnet at high effort.

- Claude Code: the `Agent` tool with `subagent_type: "general-purpose"`, `model: "sonnet"`, `effort: "high"`, `run_in_background: false`.
- Codex: T3 `delegate_task` with `target.providerInstanceId` `claudeAgent`, `target.model` `claude-sonnet-5-5`, `target.options.effort` `high`. Start them all, then follow the `next` value T3 returns.
- If neither tool is available, run the reviewers on the session model and say so in one line of the report.

## 5. Consensus

Each reviewer returns finding lines (format in `reviewer.md`). Two findings from the two reviewers of a block match when they name the same file, the same kind and the same component, and their line ranges overlap or lie within 3 lines of each other.

- Both reviewers report it: confirmed. If they suggest different fixes, read the cited lines and keep the fix whose evidence holds.
- One reviewer reports it: check it yourself. Read the cited lines of the audited file, of the theme CSS and of the UI folder, and apply the rules in `reviewer.md` and the project notes, including what is not a finding. Keep it only if the evidence holds exactly as written. Otherwise drop it.
- Neither reports it: it does not exist. Do not look for more.

## 6. Report

Write in the user's language. Group by file, and group `control-css` findings by component so that a migration can take one component at a time:

```
src/app/Example.tsx
- :42 [broken-composition] A gap on the ToggleGroup leaves its items with square corners. Evidence: toggle-group.tsx:71 `data-[spacing=0]:rounded-none`. Fix: set spacing={1} and drop gap-1.
```

Order: lint errors, findings confirmed by both reviewers, then findings that one reviewer reported and you verified (mark these `(verified)`). Put `already-there` findings in one short list at the end. Then the counts: lint errors, confirmed findings, single-reviewer findings kept and dropped, files clean. List clean files.

Finish with: "Reply `apply` to migrate these findings, or name the ones to leave as they are." When the user keeps a finding as a design choice, add it to the accepted list in `.agents/shadcn-audit.md` in the same change (create the file if needed): the file, what stays, and why. Never write project facts into this skill's own files.

## Applying

Migrate one component at a time. Compare screenshots before and after, the way the project notes say, or by running the app. Move a look to the place that owns it, in this order: a token, the base of the component, a variant or size of the component, a new component in the UI folder. Prefer one shared look over a new variant, and say which pixels change. Delete the CSS rule in the same change, because CSS outside a layer overrides every Tailwind class.
