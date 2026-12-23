---
name: setup-desktop-app
description: "Manual only. Start a macOS desktop app (Electron or Tauri) with the setup the user's other apps have: React, Tailwind and shadcn/ui, lint, CI, self-signed signing, release-please, install script, auto-update and review bots. Creates a new app, or adds what an existing one lacks."
argument-hint: "<app-name> electron|tauri, or [<step>...] in an existing app"
disable-model-invocation: true
---

# Set up a desktop app

The user has built several macOS desktop apps without an Apple Developer account, and each one starts with the same setup. This skill builds that setup and stops there: a window that opens, not the app's features. `steps.md`, next to this file, says what each step holds, where to copy it from, and the mistakes those apps already made. Read all of it first.

## Sources

Copy current files, not snippets from memory: the sources keep improving. A local clone can be on another branch or behind, so read what GitHub has:

```sh
git -C ~/Dev/<repo> fetch -q origin                       # once per repo
git -C ~/Dev/<repo> show origin/main:<path>
gh api repos/cmglezpdev/<repo>/contents/<path> --jq .content | base64 -d   # without a clone
```

- `dogear`: Electron. The cleanest copy of most steps.
- `openyap`: Electron. The most complete, plus a Swift helper.
- `reclaim`: Tauri 2 + React + Rust workspace. The source for Tauri and for the CI shape.
- `caffeinate`: Tauri 2, cross-platform, no React.

Replace every name: product name, bundle ID `io.github.cmglezpdev.<app>`, env prefix (`DOGEAR_` → `<APP>_`), repo URL, signing folder `~/.config/<app>-signing`. Leave out what belongs to the source app's own features. When you finish a step, `git grep -i` the source's name: nothing may be left.

## New app

Use this when the user names an app that does not exist yet. Ask once, together, for what the arguments leave out: the product name, Electron or Tauri, one sentence about what it does, and whether to create the GitHub repo now. The install script and the update feed need a public repo. Then run every step that fits the stack without more questions, except the optional ones the user did not ask for.

1. Create it in `~/Dev/<app>` unless the user names another folder. Stop if that folder has files.
2. Commit steps 1 to 3 straight to `main`, one commit each: there is nothing to review them against yet.
3. If the user wants the repo, create it and push `main`. Then run the other steps, one PR each.
4. If not, leave one local branch per step, named and stacked the same way, and give the user the commands that publish it, with the branches filled in:

   ```sh
   git switch main && gh repo create cmglezpdev/<app> --public --source=. --remote=origin --push
   base=main
   for step in ci dev-data signed-build release install updates review-bots verify-skill; do
     git push -u origin "setup/$step" && gh pr create --head "setup/$step" --base "$base" --fill
     base="setup/$step"
   done
   ```

## Existing app

1. Find the stack: Electron or Tauri, package manager, Node and Rust versions. If it is neither, say so and stop.
2. Read its `AGENTS.md`, and follow its rules on branches, commits and PRs.
3. For each step, find out whether the app has it, has part of it, lacks it, or differs on purpose. Look at the GitHub side too: `gh repo view --json visibility,defaultBranchRef`, rulesets, environments and secret names.
4. List the files a step would write that already exist, including untracked and ignored ones (`git status --porcelain --ignored`, `.git/info/exclude`). Merge into those and never overwrite them. If one is untracked on purpose, ask before you commit it.
5. Show a table: step, state, what the PR would add, the manual steps it needs. Ask which steps to run. With steps as the argument, run those, still showing the table first.

## One PR per step

In the order of `steps.md`:

1. Branch `setup/<slug>`, from the branch of the step you ran before it, so the PRs form one line. The first starts from the default branch, freshly fetched.
2. Copy and adapt the files. Nothing from another step.
3. Run the step's "Proof" that this Mac can run, plus lint, typecheck and tests. Fix what fails first.
4. Commit with a conventional commit, push, and open the PR with `gh pr create --base <the branch below it>`. The body says what it adds, where each file came from, how it was proven, and has a checklist of the manual steps and of the proofs that need a merge.
5. Wait for the PR's checks, and fix what fails. Link the PR if the host can (T3 `link_pull_request`).

The default branch takes squash merges only, so merging the lowest PR leaves its old commits in the next one. Move the next one before you merge it:

```sh
git fetch origin
git rebase --onto origin/main <last commit of the merged branch> setup/<next>
git push --force-with-lease
gh pr edit <next> --base main
```

Do the manual steps only when the user says so, one by one: GitHub settings, rulesets, environments, secrets, creating the release certificate. Never print a secret or a certificate password. Pipe them from files into `gh secret set`.

## Report

List what now works, with the commands to run it. Then each PR or branch with its URL, what it adds and its manual steps, the order to merge them, and the steps that were skipped. Repeat the one rule that cannot be undone: do not merge the first version PR until the install and update steps are merged and the secrets are set.
