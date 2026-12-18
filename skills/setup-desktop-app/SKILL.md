---
name: setup-desktop-app
description: "Set up a new macOS desktop app (Electron or Tauri) the way openyap, dogear, reclaim and caffeinate are set up: toolchain, lint, CI, self-signed signing, release-please, install script, auto-update, review bots. Opens one PR per step. Run only when the user asks, with /setup-desktop-app (Claude Code) or $setup-desktop-app (Codex). Optional argument: step numbers to run, e.g. `4 5`."
disable-model-invocation: true
---

# Set up a desktop app

The user has built several macOS desktop apps without an Apple Developer account, and each one needs the same setup. This skill walks a new or half-set-up app through it, one PR per step, copying from the apps that already have each piece. `steps.md`, next to this file, says what each step holds, where to copy it from, and the mistakes those apps already made.

## Sources

Copy current files, not snippets from memory: the sources keep improving. Read a local clone at `~/Dev/<repo>` when it exists, otherwise `gh api repos/cmglezpdev/<repo>/contents/<path> --jq .content | base64 -d`.

- `dogear`: Electron + electron-builder. The cleanest copy of most steps.
- `openyap`: Electron + electron-builder. The most complete, plus a Swift helper.
- `reclaim`: Tauri 2 + React + Rust workspace. The source for Tauri and for CI shape.
- `caffeinate`: Tauri 2, cross-platform, ad-hoc signed.

Replace every name: product name, bundle ID `io.github.cmglezpdev.<app>`, env prefix (`OPENYAP_` → `<APP>_`), repo URL, signing folder `~/.config/<app>-signing`.

## 0. Survey

1. Find the stack: Electron (builder, bundler) or Tauri, package manager, Node and Rust versions. If it is neither, say so and stop.
2. Read the app's `AGENTS.md` if it has one, and follow its rules on branches, commits and PRs.
3. For each step in `steps.md`, check whether the app already has it, has part of it, or lacks it.
4. Show the user a table: step, state, what the PR would add, and the manual steps it needs from them. Ask which steps to run. With step numbers as the argument, run those, still showing the table first.

## 1. One PR per step

For each chosen step, in the order of `steps.md`:

1. Branch from the default branch, freshly fetched: `setup/<step-slug>`. If the step needs an earlier step that is not merged yet, branch from that step's branch and say in the PR body that it is stacked on it.
2. Copy and adapt the files. Keep the step's scope: nothing from another step.
3. Run what the step's "Proof" says, plus the app's lint, typecheck and tests. Fix what fails before opening the PR.
4. Commit with a conventional commit (`chore:`, `ci:`, `build(mac):`, `feat(install):` …), push, and open the PR. The body lists what it adds, where each file came from, how it was proven, and a checklist of the manual steps the user must do.
5. Link the PR if the host can (T3 `link_pull_request`).

Do the manual steps only when the user says so, one by one: GitHub settings, rulesets, environments, secrets, creating a signing certificate. Never print a secret or a certificate password; pipe them from files into `gh secret set`.

## 2. Report

List each PR with its URL, what it adds, what it is stacked on, and its manual steps. Then the order to merge them, and the steps the user chose to skip.
