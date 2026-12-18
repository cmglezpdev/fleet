# Steps

One PR each, in this order. Paths are in the source repos (`dogear`, `openyap`, `reclaim`, `caffeinate`). "Gotchas" are mistakes those apps already made: keep the fix.

## 1. Baseline (`chore`)

- Toolchain pins. Node: `.node-version`, `packageManager` and `engines.node` in `package.json`; every workflow reads `node-version-file: .node-version`. Rust: `rust-toolchain.toml` with `clippy` and `rustfmt`, so a new Rust release cannot fail clippy on an unrelated PR.
- pnpm: `allowBuilds` in `pnpm-workspace.yaml` must allow `electron`, or its postinstall is blocked.
- Tauri: the version lives only in `Cargo.toml` `[workspace.package]`; drop it from `tauri.conf.json` and `package.json`.
- MIT `LICENSE` (`openyap/LICENSE`).
- `AGENTS.md` (`dogear/AGENTS.md` as the model: checks, skills and worktrees, pull requests, commits) and `CLAUDE.md` with the single line `@AGENTS.md`.
- Skills: real folders in `.agents/skills/<name>/`, a relative symlink in `.claude/skills/<name>`.
- T3 worktrees: `caffeinate/t3.json` and `dogear/scripts/setup-worktree.sh` with `FILES=(".claude/settings.json")`. `.gitignore` has `.claude/*` and `!.claude/skills/`.
- Gotcha: `t3.json` must run the script through `git rev-parse --git-common-dir`, because `T3CODE_PROJECT_ROOT` is empty when T3 starts tmux.
- Proof: a fresh worktree gets `.claude/settings.json`.

## 2. Lint and format (`style` or `chore`)

- Prettier: `dogear/.prettierrc.json`. Linter: oxlint with `@stylistic` as a jsPlugin (`openyap/.oxlintrc.json`). Rust: `[workspace.lints.clippy] all = { level = "deny", priority = -1 }`.
- Scripts: `lint`, `format`, `typecheck`, `test` (copy from `openyap/package.json`, without app-specific checks).
- Gotcha: `.prettierignore` lists `CHANGELOG.md` and `.release-please-manifest.json` from the start, or every version PR fails the format check. Also ignore the lockfile, build output and the shadcn `components/ui` folder.
- Proof: `lint` passes on a clean tree and fails on a planted error.

## 3. CI (`ci`)

- `reclaim/.github/workflows/ci.yml`: jobs feed one aggregate job named `check`, so adding a job never means editing the ruleset. On `workflow_dispatch` it posts `check` as a commit status. Add `openyap`'s `changes` job when there are expensive macOS jobs.
- Pin every action to a full SHA with the version as a comment, look up the current SHAs, and copy `openyap/scripts/check-actions.mjs` with its test into `lint`. `openyap/.github/dependabot.yml` keeps them current.
- Electron: `ELECTRON_SKIP_BINARY_DOWNLOAD: '1'` on jobs that don't launch it. e2e can run on Linux under `xvfb-run` (dogear), faster than macOS runners.
- Gotchas: never put a workflow-level `paths` filter on the workflow with the required check (it stays pending forever); use `!cancelled()`, not `always()`; trigger on `pull_request` and `push` to main only, not every push.
- Manual, after merge: a ruleset on the default branch that requires `check`, blocks deletion and force push, squash-only merges, resolved review threads, and admin bypass. Squash-only in repo settings.
- Proof: a docs-only PR shows `check` passed and is mergeable.

## 4. Signed build (`build(mac)`)

Electron: sign with a self-signed certificate, not ad-hoc. macOS ties permissions (microphone, accessibility …) and Squirrel updates to the designated requirement; ad-hoc gives a `cdhash` that changes every build, so users lose permissions on every update.

- `dogear/scripts/create-signing-cert.sh` and `dogear/scripts/sign-mac.mjs` (the `afterPack` hook). If the app ships extra executables in `Contents/Resources`, add openyap's helper block: `--deep` skips them.
- `electron-builder.yml` mac section from dogear: `identity: null`, `hardenedRuntime: false`, `notarize: false`, `afterPack`, `extendInfo.ElectronSquirrelPreventDowngrades: true`, arm64 dmg and zip, `artifactName: ${productName}-${version}-${arch}.${ext}`.
- `externalizeDeps: false` for main and preload in `electron.vite.config.ts`, so the app ships no `node_modules` (openyap's asar went from 184 MB to 5.7 MB).
- Icons: `openyap/scripts/build-icons.mjs` from `resources/icon.svg`. Tauri: `pnpm tauri icon`.
- `docs/release.md` from dogear.
- Gotchas: the cert script needs `/usr/bin/openssl` (LibreSSL), because OpenSSL 3 writes a .p12 that `security import` can't read. On macOS 26 codesign finds an identity only in a keychain on the search list, so the hook prepends its temp keychain and deletes it in a `finally`. Never pass the password in args a failure would print.
- Tauri: ad-hoc `"signingIdentity": "-"` (reclaim, caffeinate) is fine when the app needs no permissions; macOS then offers Open Anyway. If it needs stable permissions, adapt the keychain approach and say it is untested for Tauri.
- Manual: run `create-signing-cert.sh` once and back up `~/.config/<app>-signing/` in a password manager. A new cert resets every user's permissions.
- Proof: `codesign --verify --deep --strict <App>.app`, and `codesign -d -r- <App>.app` prints `certificate leaf = H"…"` and no `cdhash`.

## 5. Release (`ci(release)`)

Needs 3 and 4.

- `release-please-config.json` from dogear (`release-type: node`, `draft: true`, `force-tag-creation: true`, `exclude-paths: ["site"]`), manifest `{ ".": "0.0.0" }` so the first release is 0.1.0. Tauri/Rust: `release-type: simple` with `extra-files` for `Cargo.toml` and each crate in `Cargo.lock` (reclaim). Keep the package at `"."`; a subfolder namespaces every output (caffeinate).
- `reclaim/.github/workflows/release-please.yml`: dispatches `release.yml` at the new tag, then `ci.yml` on the version PR, in that order so a CI failure never blocks a release.
- `openyap/.github/workflows/release.yml` without the Swift and PostHog parts, plus dogear's tag/version mismatch message and packaged-app e2e. On a tag it restores the cert from secrets; on a PR it makes a throwaway cert, so PRs never see secrets. Publish job: upload assets, then un-draft; exit 0 if already published, so reruns are safe. Tauri: reclaim's build steps, with `TAURI_BUNDLER_DMG_IGNORE_CI: "true"` or the dmg opens as a plain folder.
- Gotchas: tags and PRs made with `GITHUB_TOKEN` start no workflows, hence the dispatches, and a dispatched run is not a PR check, hence CI posting `check` as a status. `feat(site)` commits must not release the app: `exclude-paths` plus a separate site lockfile. Trigger `release.yml` on PRs that touch release files, lockfiles and native code, so a broken build shows before a tag.
- Manual: Settings → Actions → "Allow GitHub Actions to create and approve pull requests" (check with `gh api repos/<owner>/<repo>/actions/permissions/workflow`). A `release` environment limited to tags `v*` holding `<APP>_SIGNING_CERTIFICATE` (`base64 -i certificate.p12`) and `<APP>_SIGNING_PASSWORD`.
- Proof: the PR's release run builds and verifies a signed app; after merge, a version PR opens and gets `check`.

## 6. Install script (`feat(install)`)

Needs 5. Downloads by `curl` carry no quarantine flag, so the app opens without Gatekeeper.

- `dogear/install.sh`: pins the cert SHA-1 (`<APP>_CERTIFICATE` override for tests), checks Apple Silicon with `sysctl -n hw.optional.arm64`, resolves the latest release, verifies the signature against the pinned requirement, quits running copies by bundle ID, swaps with a rename on the same volume, rolls back on failure. If quitting mid-task is dangerous, refuse while the app runs instead (reclaim).
- `dogear/.github/workflows/install.yml`: builds with a throwaway cert, stubs `curl`, proves an install with the wrong cert is refused, then install, reinstall over a running copy, and no quarantine flag.
- `release.yml` fails on a tag if it signed with a cert `install.sh` would refuse.
- README: `curl -fsSL https://raw.githubusercontent.com/cmglezpdev/<app>/main/install.sh | sh`, and for browser downloads `xattr -dr com.apple.quarantine /Applications/<App>.app` or Open Anyway.
- Gotcha: an install script that accepts any valid signature installs an ad-hoc re-signed app. Pin the cert, and update the pin and both secrets together if the cert ever changes.

## 7. Auto-update (`feat(updates)`)

Needs 4 and 5.

- Electron: `publish: { provider: generic, url: https://github.com/cmglezpdev/<app>/releases/latest/download }`, `electron-updater`, the updater module from `dogear/src/main/updater.ts` (`autoDownload` and `autoInstallOnAppQuit` off, differential download off, unsupported when not packaged), release notes from `dogear/scripts/release-notes.mjs` (or openyap's, which adds a changelog line).
- Proof: `dogear/scripts/verify-updater.mjs` as `pnpm verify:updater` in a macOS CI job: an old signed build updates from a local feed, and a differently signed update is refused.
- Tauri: updater plugin with `pubkey` and the `latest.json` endpoint, `createUpdaterArtifacts: true`, `reclaim/scripts/create-updater-key.sh`, `updater-manifest.mjs`, `verify-update-signature.mjs`. Gotcha: Tauri only warns when the signing key does not match the pubkey, and every installed copy then refuses the update, so CI must check it.
- Manual (Tauri): `TAURI_SIGNING_PRIVATE_KEY` and its password as release secrets.

## 8. Review bots (`ci(review)`)

- `dogear/.coderabbit.yaml` with its `path_instructions` rewritten: no draft or incremental reviews (the free plan allows about one review an hour), no summary, no poem.
- `openyap/.github/workflows/claude.yml` (`@claude` from owners and collaborators) and `dogear/.github/workflows/claude-review.yml` (skips drafts, bots and forks).
- Gotcha: a PR that changes `claude-review.yml` gets no Claude review until the file matches main.
- Manual: `claude setup-token`, then `gh secret set CLAUDE_CODE_OAUTH_TOKEN`.

## 9. Per-checkout dev data (`chore(dev)`, Electron)

- An unpackaged run keeps its data in `<checkout>/.<app>-dev/` (gitignored), seeded from the installed app on first run (`dogear/src/main/dataFolder.ts`, `dogear/scripts/seed-dev.mjs`). The `dev` script also installs the Electron binary, which a fresh worktree lacks.
- Why: worktrees on branches with different schemas corrupted each other's data and the installed app's.

## 10. Verify skill (`chore(skills)`)

- Scaffold `.agents/skills/verify-<app>/` from `dogear/.agents/skills/verify-dogear/`: a control script that launches the built app on a throwaway data dir, and a `features/` folder of recipes. The recipes are the app's own; leave them for the user.

## 11. Landing site (`feat(site)`, optional)

- `site/` as an Astro app with its own lockfile, outside the pnpm workspace. `site/vercel.json` runs `openyap/site/scripts/vercel-ignore.sh`, which already handles Vercel's shallow clone with no `origin`. A `site` job in CI.
