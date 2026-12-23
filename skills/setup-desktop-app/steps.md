# Steps

In this order. Paths are in the source repos (`dogear`, `openyap`, `reclaim`, `caffeinate`). "Gotchas" are mistakes those apps already made: keep the fix.

`README.md`, `AGENTS.md` and `docs/release.md` grow with the steps. In each one, copy only the sections about what exists by then.

## 1. Scaffold (`scaffold`, `feat`), new apps only

A window that opens and shows the app's name, its version and one shadcn Button. Install current versions with `pnpm add`, not the numbers in the sources, then keep the lockfile. The version is `0.0.0`.

Both:

- Tailwind 4 through `@tailwindcss/vite`. For shadcn, run `pnpm dlx shadcn@latest init -t vite -b base -p nova -n theme --no-monorepo -y` in a temporary folder, and take from it `components.json`, the theme CSS, `lib/utils.ts`, `button.tsx` and the dependencies. Fix the CSS path in `components.json`. After that, `pnpm dlx shadcn@latest add <name>` works in the app.
- If ui.shadcn.com answers 403 or 429, do not work around it. Go on with reclaim's `components.json`, `button.tsx` and `lib/utils.ts`, and `src/index.css` from its commit `78e578b`, and try the CLI again at the end.
- The theme follows the system: `@custom-variant dark (@media (prefers-color-scheme: dark))`, with the `.dark` values in a `:root` inside that media query. The CLI writes a `.dark` class that nothing sets.
- The version reaches the window through one typed call to the main process, so the wiring is there to copy.
- One unit test.

Electron:

- Layout from dogear: `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/index.html`, `src/renderer/src/{main,App}.tsx`, `src/shared/contracts.ts`, `electron.vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`.
- Keep dogear's window settings: `contextIsolation`, `sandbox`, no `nodeIntegration`, navigation blocked, external links opened in the browser, the strict CSP, and the nonce that the dev server needs.
- Keep `externalizeDeps: false` for main and preload, so the packaged app ships no `node_modules` (openyap's asar went from 184 MB to 5.7 MB).
- The Button opens the repo page, which also proves the handler for external links.
- `dogear/src/main/background.ts`, without its icon. Every test sets `<APP>_BACKGROUND=1`, so it never takes the focus, and `<APP>_USER_DATA` to a temporary folder.
- Electron downloads its binary on first use: `install-electron` in the `dev` and `test:e2e` scripts fetches it.
- One Playwright test that opens the built app and finds the version and the Button.

Tauri:

- `pnpm create tauri-app@latest <app> --template react-ts --manager pnpm --identifier io.github.cmglezpdev.<app> --yes`, then remove its demo content and the opener plugin. The page keeps only `core:default`.
- A Cargo workspace as in `reclaim/Cargo.toml`, with `members = ["src-tauri"]` until there is a second crate. The version lives only in `[workspace.package]`: drop it from `tauri.conf.json` and `package.json`.
- The typed call is one command, `app_version`, through tauri-specta as in `reclaim/src-tauri/src/lib.rs`, with its tests for `src/bindings.ts` and the CSP.
- The CSP from `reclaim/src-tauri/tauri.conf.json`, without its `icon:` parts.
- Keep `serde_json` as a normal dependency: `generate_context!` needs it once `tauri.conf.json` has `plugins`.

Proof: the dev run and the built app open, the tests pass, and `shadcn add separator` writes into the UI folder (then remove it).

## 2. Baseline (`baseline`, `chore`)

- Toolchain pins. Node: `.node-version`, `packageManager` and `engines.node` in `package.json`; every workflow reads `node-version-file: .node-version`. Rust: `rust-toolchain.toml` with `clippy` and `rustfmt`, so a new Rust release cannot fail clippy on an unrelated PR.
- MIT `LICENSE` (`openyap/LICENSE`) and a `README.md`: what the app does and the commands.
- `AGENTS.md` with `dogear/AGENTS.md` as the model: checks, UI rules, skills and worktrees, pull requests, commits. Only what lint cannot check, and no Linear rules unless the user uses Linear for this app. `CLAUDE.md` is the single line `@AGENTS.md`.
- Skills: real folders in `.agents/skills/<name>/`, a relative symlink in `.claude/skills/<name>`. `.gitignore` has `.claude/*` and `!.claude/skills/`.
- T3 worktrees: `t3.json` and `scripts/setup-worktree.sh` from dogear, with `FILES=(".claude/settings.json")`.
- Gotcha: `setup-worktree.sh` finds the main checkout through `git rev-parse --git-common-dir`, because `T3CODE_PROJECT_ROOT` is empty when T3 starts tmux.
- Proof: with a `.claude/settings.json` in the main checkout, the script copies it into a fresh worktree.

## 3. Lint and format (`lint`, `chore`)

- Prettier: `dogear/.prettierrc.json`. Linter: oxlint, with `reclaim/.oxlintrc.json` as the base. It has `"categories": { "correctness": "error" }`, without which most rules only warn, and `react/forbid-elements`, which sends raw controls to shadcn. Make each of its messages name a component the app has, or the command that adds it.
- Add openyap's `@stylistic` rules through `jsPlugins`. Electron: also its import rules for `src/main`, `src/preload`, `src/renderer` and `src/shared`.
- Rust: `[workspace.lints.clippy] all = { level = "deny", priority = -1 }`, and `[lints] workspace = true` in every crate, or the crate ignores it. The checks are `cargo fmt --all --check` and `cargo clippy --workspace --all-targets`.
- Scripts: `lint` (oxlint and `prettier --check`), `format`, `typecheck`, `test`.
- `.prettierignore`: the lockfile, build output (Tauri: `target`, `src-tauri/gen`, `src/bindings.ts`), the shadcn UI folder, and `CHANGELOG.md` and `.release-please-manifest.json` from the start, or every version PR fails the format check. In an existing app, check that each ignored folder really is build output (`crates/desktop/dist` in caffeinate is written by hand).
- In an existing app, commit the first `format` run on its own.
- Proof: `lint` passes on a clean tree, and fails on a planted raw `<button>`, on `x === NaN` and on a badly formatted file. Tauri: Clippy fails on a planted error.

## 4. CI (`ci`, `ci`)

- One aggregate job named `check` is the only required check, so adding a job never means editing the ruleset: `reclaim/.github/workflows/ci.yml`. On `workflow_dispatch` it posts `check` as a commit status.
- The jobs run `lint`, `typecheck` and `test` on every change. Tauri adds reclaim's `rust` job.
- Electron: e2e runs on Linux under `xvfb-run` (dogear), and only when dogear's `changes` job says that the change can affect it. The aggregate then needs `changes` to be `success` and every other job to be `success` or `skipped`. Do not copy dogear's own `check`, which leaves out its `updater` job.
- Pin every action to the full SHA of its latest release, with the version as a comment. The pins in the sources can be old. If the latest release is a moving tag such as `v1`, pin the newest `vX.Y.Z` tag.
- `openyap/scripts/check-actions.mjs`, its `.d.mts` and its `.test.ts` go into `lint` and `test`. They need the `yaml` dev dependency, and `scripts/` in `vitest.config.ts` and `tsconfig.json`. `openyap/.github/dependabot.yml` keeps the pins current.
- Gotchas: never put a workflow-level `paths` filter on the workflow with the required check (it stays pending forever). Use `!cancelled()`, not `always()`. Trigger on `pull_request` and `push` to main, not on every push.
- Manual, after merge: squash merges only in the repo settings, and dogear's ruleset (requires `check`, blocks deletion and force push, resolved threads, admin bypass):

  ```sh
  id=$(gh api repos/cmglezpdev/dogear/rulesets --jq '.[0].id')
  gh api "repos/cmglezpdev/dogear/rulesets/$id" --jq '{name,target,enforcement,conditions,rules,bypass_actors}' |
    gh api -X POST repos/<owner>/<repo>/rulesets --input -
  ```

- Proof: `actionlint` passes on every workflow, every `run:` line of the jobs passes in a fresh clone, and the aggregate's script fails for a failed job. On GitHub, the PR shows `check` passed.

## 5. Per-checkout dev data (`dev-data`, `chore`), Electron only

- An unpackaged run keeps its data in `<checkout>/.<app>-dev/` (gitignored): `dogear/src/main/dataFolder.ts`. `<APP>_USER_DATA` still wins.
- Once the app stores something, copy it from the installed app on the first `dev` run, as `dogear/scripts/seed-dev.mjs` does. Skip that script while there is nothing to copy.
- Why: worktrees on branches with different schemas corrupted each other's data and the installed app's.
- Proof: a unit test of the three cases.

## 6. Signed build (`signed-build`, `build(mac)`)

Both: draw a simple `icon.svg` if the user gave none.

Electron: sign with a self-signed certificate, not ad-hoc. macOS ties permissions (microphone, accessibility …) and Squirrel updates to the designated requirement. Ad-hoc gives a `cdhash` that changes every build, so users lose permissions on every update.

- `dogear/scripts/create-signing-cert.sh` and `dogear/scripts/sign-mac.mjs` (the `afterPack` hook). If the app ships extra executables in `Contents/Resources`, add openyap's helper block: `--deep` skips them.
- `dogear/electron-builder.yml`, without `publish`, which step 7 adds. `pnpm-workspace.yaml` needs `allowBuilds: { electron-winstaller: false }`, or `pnpm install` fails with `ERR_PNPM_IGNORED_BUILDS`.
- Script `dist`: `pnpm build && electron-builder --mac --publish never`.
- Icons: `openyap/scripts/build-icons.mjs` from `resources/icon.svg`, without its `tray.svg` part when the app has no menu bar icon. Point `mac.icon` at the file it writes.
- `docs/release.md` from dogear.
- Gotchas: the cert script needs `/usr/bin/openssl` (LibreSSL), because OpenSSL 3 writes a .p12 that `security import` can't read. On macOS 26 codesign finds an identity only in a keychain on the search list, so the hook prepends its temp keychain and deletes it in a `finally`. Never pass the password in args a failure would print.
- Proof, with a throwaway certificate: `scripts/create-signing-cert.sh "$tmp"`, then `<APP>_SIGNING_DIR="$tmp" pnpm dist`. `codesign --verify --deep --strict <App>.app` passes, `codesign -d -r- <App>.app` prints `certificate leaf = H"…"` and no `cdhash`, and the app opens.
- Manual: run `create-signing-cert.sh` once without arguments, note the SHA-1 it prints for step 8, and back up `~/.config/<app>-signing/` in a password manager. A new cert resets every user's permissions.

Tauri:

- Ad-hoc `"signingIdentity": "-"` (reclaim) is fine when the app needs no macOS permissions. If `Info.plist` has a usage string (`NS…UsageDescription`), or the app uses accessibility, adapt the keychain approach and say it is untested for Tauri.
- `pnpm tauri icon src-tauri/icons/icon.svg`, then delete the iOS, Android and Windows Store output.
- Write `docs/release.md` for Tauri. dogear's text is about the certificate.
- Proof: `codesign --verify --deep --strict` passes, `codesign -dv` prints `Signature=adhoc`, and the app opens.

## 7. Release (`release`, `ci(release)`)

Both:

- `release-please-config.json` from dogear, manifest `{ ".": "0.0.0" }`, so the first release is 0.1.0. Tauri: reclaim's, with `release-type: simple` and one `extra-files` entry for `Cargo.toml` and for each crate in `Cargo.lock`. Keep the package at `"."`: a subfolder namespaces every output (caffeinate).
- `reclaim/.github/workflows/release-please.yml`: dispatches `release.yml` at the new tag, then `ci.yml` on the version PR, in that order, so a CI failure never blocks a release.
- `release.yml` signs with the release secrets on a tag, and with a throwaway cert or key on a PR, so PRs never see secrets. Give its build job openyap's `environment: ${{ startsWith(github.ref, 'refs/tags/') && 'release' || '' }}`, or the secrets below arrive empty. Remove from its `paths` what the app does not have.
- Gotchas: tags and PRs made with `GITHUB_TOKEN` start no workflows, hence the dispatches, and a dispatched run is not a PR check, hence CI posting `check` as a status. With a landing site, `feat(site)` commits must not release the app: `exclude-paths` plus a separate site lockfile.
- Gotcha: do not merge the version PR until steps 8 and 9 are merged. A version without an updater can never update itself (dogear 0.1.0).
- Manual, before merge: Settings → Actions → "Allow GitHub Actions to create and approve pull requests" (check with `gh api repos/<owner>/<repo>/actions/permissions/workflow`). A `release` environment limited to tags `v*`, with the secrets the workflow reads: `base64 -i certificate.p12 | gh secret set <APP>_SIGNING_CERTIFICATE --env release` and `gh secret set <APP>_SIGNING_PASSWORD --env release < password`, or `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` for Tauri.
- Proof: `actionlint`, and every `run:` block of the build job run here in order as a non-tag build. The tag-only blocks stop on a wrong tag and on empty secrets. On GitHub, the PR's release run is green; after merge, a version PR opens and gets `check`.

Electron:

- `dogear/.github/workflows/release.yml` with `dogear/scripts/release-notes.mjs` and its test, and `publish` in `electron-builder.yml` (`provider: generic`, `url: https://github.com/<owner>/<repo>/releases/latest/download`), because the workflow needs the `latest-mac.yml` it writes.
- Run the app's own e2e test on the packaged app.
- Leave until step 8 the `install.sh` check and its `paths` entry, and until step 9 the part of the release notes test that imports `updateState.ts`.

Tauri:

- `reclaim/.github/workflows/release.yml` with its updater config in `tauri.conf.json`, `create-updater-key.sh`, `updater-manifest.mjs`, `verify-update-signature.mjs` and `release-notes.mjs`.
- Do not copy `createUpdaterArtifacts` into `tauri.conf.json`: a local `pnpm tauri build` then fails without the key. Pass `--config '{"bundle":{"createUpdaterArtifacts":true}}'` in `release.yml`.
- For `pubkey`, commit the public half of a throwaway key, delete its private half, and say so in `docs/release.md`. The tag build refuses to release until the user creates the real key and replaces it. Put that in the checklist.
- Keep `TAURI_BUNDLER_DMG_IGNORE_CI: "true"`, or the dmg opens as a plain folder.

## 8. Install script (`install`, `feat(install)`)

Downloads by `curl` carry no quarantine flag, so the app opens without Gatekeeper.

- Electron: `dogear/install.sh` pins the cert's SHA-1 and refuses any other signature. The pin is the SHA-1 that `create-signing-cert.sh` printed for this app. Ask the user for it, and never read the signing folder or keep dogear's hash. Until they give it, write 40 zeros, which no certificate matches, and put it in the checklist.
- Tauri: `reclaim/install.sh`, which checks only the bundle identifier, because ad-hoc signatures have no certificate. It refuses while the app runs. When quitting the app is safe, take `running_copies` and the quit loop from `dogear/install.sh` instead.
- `install.yml` from dogear, for both: it installs a throwaway build from the branch through a fake `curl` into a temporary folder. Do not use reclaim's, which downloads the published release and fails before there is one.
- Electron: add dogear's `release.yml` step "Check that install.sh accepts the release certificate", and `install.sh` to its `paths`.
- README: `curl -fsSL https://raw.githubusercontent.com/<owner>/<repo>/main/install.sh | sh`, and for browser downloads `xattr -dr com.apple.quarantine /Applications/<App>.app` or Open Anyway.
- Gotcha: update the pin and both secrets together if the cert ever changes.
- Proof: `shellcheck install.sh`, and the `run:` blocks of `install.yml` run here with a temporary `<APP>_INSTALL_DIR`: a wrong certificate (Tauri: a damaged app) is refused, then install, reinstall over a running copy, no quarantine flag. The script opens the app, so for Electron put a fake `open` first in `PATH` that runs `/usr/bin/open -g --env <APP>_USER_DATA=<temp> --env <APP>_BACKGROUND=1 "$@"`, and stop the last copy at the end.

## 9. Auto-update (`updates`, `feat(updates)`)

Until there is a Settings page, the update button goes at the top right of the window.

Electron:

- `electron-updater`, with dogear's `src/main/updater.ts`, `src/main/updateState.ts`, `src/main/clock.ts` (only `Clock` and `systemClock`), the update types in `src/shared/contracts.ts`, the IPC and preload wiring, and the UI in `src/renderer/src/updates/`. Keep `autoDownload` and `autoInstallOnAppQuit` off, and differential download off. `electron-builder.yml` has `ElectronSquirrelPreventDowngrades: true`.
- dogear's UI uses Radix. With Base UI, `asChild` becomes `render`, and `PopoverTitle` holds the text `<App> update`, because it names the dialog and `verify-updater.mjs` looks for that name.
- `dogear/scripts/verify-updater.mjs` as `pnpm verify:updater`, in a macOS CI job that the aggregate `check` needs. It waits until the app opens `dogear.db`. If the app has no database, wait for any open file in the data folder.
- Proof: `pnpm verify:updater`: an old signed build updates from a local feed, and a foreign certificate, a downgrade and a damaged zip are refused.

Tauri:

- The updater plugin with reclaim's `src-tauri/src/updates/`, its commands, `src/hooks/use-update.ts`, `src/lib/update.ts` and its button. Leave out its `Cleanups` lock and the `Waiting` state, which belong to reclaim's deletions.
- Gotcha: Tauri only warns when the signing key does not match `pubkey`, and every installed copy then refuses the update, so `release.yml` must check it.
- Proof, by hand: build the old version with `--features update-feed-override`, and version 0.1.0 signed once with the right key and once with another. Serve `latest.json` on localhost, start the old copy with `<APP>_UPDATE_FEED`, and click the update button. The right one installs and restarts, and the other is refused.

## 10. Review bots (`review-bots`, `ci(review)`)

- `dogear/.coderabbit.yaml` with its `path_instructions` rewritten: no draft or incremental reviews (the free plan allows about one review an hour), no summary, no poem.
- `openyap/.github/workflows/claude.yml` (`@claude` from owners and collaborators) and `dogear/.github/workflows/claude-review.yml` (skips drafts, bots and forks), with the security `focus` rewritten for this app.
- Gotcha: a PR that changes `claude-review.yml` gets no Claude review until the file matches main.
- Manual: give the Claude and CodeRabbit GitHub apps access to the repo. `claude setup-token`, then `gh secret set CLAUDE_CODE_OAUTH_TOKEN`.
- Proof: `actionlint`.

## 11. Verify skill (`verify-skill`, `chore(skills)`), Electron only

- `.agents/skills/verify-<app>/` from `dogear/.agents/skills/verify-dogear/`: a control script that launches the built app on a throwaway data folder, without the commands for dogear's own features, and a `features/` folder with one file, for opening the app. The others come with the features, and hold only what the app and `help` do not show.
- Proof: follow that file.

## 12. Landing site (`site`, `feat(site)`), optional

- `site/` as an Astro app with its own lockfile, outside the pnpm workspace. `site/vercel.json` runs `openyap/site/scripts/vercel-ignore.sh`, which already handles Vercel's shallow clone with no `origin`. Add a `site` job to CI.
