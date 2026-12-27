---
name: agent-text-audit
description: "Manual only. Cut the text agents pile up in a repo (AGENTS.md, skills, rules, docs, code comments): turn what a machine can check into lints, types and tests, delete what restates the code, and prove with a blinded ablation eval which of the rest earns its context."
argument-hint: "[<path>...]"
disable-model-invocation: true
---

Agents write far more text than a repo needs. Audit all of it (AGENTS.md, skills, cursor rules, architecture/spec markdown docs, code comments) and replace as much as possible with executable code, types, lints, and tests. Then prove empirically what text actually earns its context window. With paths as the argument, audit only those.

Work in a new worktree, on a branch from the default branch.

1. Inventory: list every doc, rule, and skill file with its byte size, and the comment lines per source folder, counted with the language's parser by a script you run again at the end. Classify each claim into:
   - Restates code or types, or is no longer true (delete)
   - Mechanically enforceable (convert into a linter, compiler check, typed API, or test, then delete the prose)
   - Irreducible judgment call: a reason, a business rule or a constraint the code cannot show (candidate to keep, only if concise)

2. Prune and enforce, as two commits:
   - The checks first, on top of the old text. Each one must fail on a planted violation and pass without it. If CI filters by path, it must run each check when a file that the check reads changes.
   - Then the prune. Delete the dead prose and comments, and shrink root instructions to only what automated checks cannot catch. Change any instruction that tells agents to write more of this text. Prove that the code is the same as before once comments are removed.

3. Run a blinded ablation eval on the instructions and skills that remain. Skip it when only comments changed, because comments do not load on their own.
   - Pick 1 to 2 representative real tasks from this repo with an objective rubric and stress tests. Try each one once under C first: if it scores 90% or more, pick a harder one.
   - Pre-register in a file before running: the tasks, the rubric, the exact lines each task exercises, and a prune rule (for example: drop the larger text set unless its median beats the smaller set by at least 2 points). When a line asks for an action, such as running the tests, score that action too. Tell the user the number of runs and the model.
   - Run 3 fresh isolated replicates per condition on commits that differ ONLY in the text under test. Leave out of all of them the checks that read that text.
     - A: everything that remains after step 2
     - B: domain-only instructions: what the product does, its data and its rules, with no process, style or tooling
     - C: minimal root instructions only (0 skills/extra docs)
     - O, only when step 2 cut more than half: the original text. Without it, the eval says nothing about that cut.
   - Give each replicate its own agent process and its own repository with a single commit, outside this session's scratchpad. A subagent inherits this session's instructions, a linked worktree can load the main checkout's skills and memory, and the git log shows the old text.
   - Before the real runs, start one probe per condition that lists the instruction files in its context, and fix the setup until each list matches its condition. In Claude Code, start from `claude -p --setting-sources project --strict-mcp-config` with auto memory off.
   - Audit transcripts for leaks (verify which files were actually opened vs just sitting in the system prompt).
   - Grade blinded diffs + built artifacts only (strip branch names, SHAs, and notes) under random IDs, using a separate judge model + automated probe tests.

4. Delete the lines that fail the pre-registered prune rule, and only those that the tasks exercised. Keep a guard against rare or irreversible harm (user data, secrets, releases) that no check replaces. List as untested every guard, and every skill that needs a screen, a device or a manual call. Turn any recurring failure modes into tests or lints, not new prose.

5. Report the scorecard, the before and after sizes, the rules that became checks, which docs/skills were never opened, where extra text hurt or helped, the deleted text a reader could miss, and the limits of the eval. If the result is worth merging, open a PR with it. If not, say so, and remove the worktree and the branch.
