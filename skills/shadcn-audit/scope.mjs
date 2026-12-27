#!/usr/bin/env node
// Prints what one shadcn audit covers: the shadcn/ui catalogue, the project's folders, the base
// commit and the files to review, split into blocks.
// Usage: scope.mjs [all | <path>...] [--exclude <path>]...
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const BLOCK_LINES = 1000;

// ui.shadcn.com answers 403 after a burst of requests, so its source on GitHub comes first.
const CATALOGUE = [
  'https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/public/llms.txt',
  'https://ui.shadcn.com/llms.txt',
];

const run = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};
const lines = (text) => text.split('\n').filter(Boolean);
const git = (...args) => lines(run('git', ['-c', 'core.quotePath=false', ...args]));
const inside = (file, dir) => dir === '.' || file === dir || file.startsWith(`${dir}/`);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const start = process.cwd();
const root = git('rev-parse', '--show-toplevel')[0] ?? fail('Not a git repository.');
process.chdir(root);
const fromRoot = (p) => path.relative(root, path.resolve(start, p)) || '.';

const paths = [];
const excluded = [];
const args = process.argv.slice(2);
while (args.length) {
  const arg = args.shift();
  if (arg === '--exclude') excluded.push(fromRoot(args.shift() ?? fail('--exclude needs a path.')));
  else paths.push(arg);
}
const all = paths.length === 1 && paths[0] === 'all';
const named = all ? [] : paths.map(fromRoot);
for (const p of named) if (!existsSync(p)) fail(`No such file: ${p}`);

const tracked = git('ls-files');
const untracked = git('ls-files', '--others', '--exclude-standard');
const files = [...new Set([...tracked, ...untracked])].filter((f) => existsSync(f));

// A PR can target another branch than the default one, so its own base comes first. In a fork,
// `origin` lacks that branch or has an old copy, so it is fetched from the repo the PR is in.
function prBase() {
  const pr = spawnSync('gh', ['pr', 'view', '--json', 'baseRefName,url'], { encoding: 'utf8' });
  if (pr.status !== 0) {
    if (!/no pull requests found|no git remotes/.test(pr.stderr ?? ''))
      console.log('warning: gh could not check for a PR, so the base is the default branch.');
    return undefined;
  }
  const { baseRefName, url } = JSON.parse(pr.stdout);
  const repoUrl = url.replace(/\/pull\/\d+$/, '');
  const repo = new URL(repoUrl).pathname.slice(1).toLowerCase();
  // The user's own remote for that repo has the credentials that work.
  const remote = git('config', '--get-regexp', '^remote\\..*\\.url$')
    .map((line) => line.match(/^remote\.(.+)\.url (.+)$/))
    .find((m) => m && new RegExp(`[:/]${repo}(\\.git)?/?$`).test(m[2].toLowerCase()))?.[1];
  const source = remote ?? `${repoUrl}.git`;
  const tip = git('ls-remote', source, `refs/heads/${baseRefName}`)[0]?.split('\t')[0];
  if (tip) run('git', ['fetch', '--no-tags', source, `refs/heads/${baseRefName}`]);
  const commit = tip && git('merge-base', 'HEAD', tip)[0];
  return commit
    ? { ref: `${repo}:${baseRefName}`, commit }
    : fail(`Could not get the PR's base, ${baseRefName} in ${repoUrl}. Pass \`all\` or file paths.`);
}

function findBase() {
  const pr = prBase();
  if (pr) return pr;
  const head = run('git', ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']);
  for (const ref of [head, 'origin/main', 'origin/master', 'main', 'master']) {
    const commit = ref && git('merge-base', 'HEAD', ref)[0];
    if (commit) return { ref, commit };
  }
  return fail('No base branch found. Pass `all` or file paths.');
}

function readProject(configFile) {
  const config = JSON.parse(readFileSync(configFile, 'utf8'));
  const dir = path.dirname(configFile);
  // `@/components/ui` -> the folder with that ending that holds the most components.
  const ending = (config.aliases?.ui ?? '@/components/ui').split('/').slice(1).join('/');
  const counts = new Map();
  for (const file of files) {
    const folder = path.dirname(file);
    if (/\.[jt]sx$/.test(file) && (folder === ending || folder.endsWith(`/${ending}`)))
      counts.set(folder, (counts.get(folder) ?? 0) + 1);
  }
  const folders = [...counts].sort((a, b) => b[1] - a[1]).map(([folder]) => folder);
  const ui = folders.find((f) => inside(f, dir)) ?? folders[0];
  const css = path.join(dir, config.tailwind?.css ?? '');
  // The app is the smallest folder that holds both the components and the theme.
  const appRoot = ui && inside(ui, dir) ? commonFolder(ui, path.dirname(css)) : dir;
  return { configFile, dir, ui, appRoot, css, primitives: ui ? primitives(ui) : 'unknown' };
}

function commonFolder(a, b) {
  const [x, y] = [a.split('/'), b.split('/')];
  const end = x.findIndex((part, i) => part !== y[i]);
  return x.slice(0, end === -1 ? x.length : end).join('/') || '.';
}

function primitives(ui) {
  const source = files.filter((f) => inside(f, ui)).map((f) => readFileSync(f, 'utf8')).join('\n');
  if (/from ['"]@base-ui/.test(source)) return 'Base UI';
  if (/from ['"](radix-ui|@radix-ui\/)/.test(source)) return 'Radix';
  if (/from ['"]react-aria/.test(source)) return 'React Aria';
  return 'unknown: read the imports in the UI folder';
}

async function catalogue() {
  for (const url of CATALOGUE) {
    const text = await fetch(url, { signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.text() : ''), () => '');
    const names = [...text.matchAll(/\/docs\/components\/(?:[a-z-]+\/)?([a-z-]+)\)/g)].map((m) => m[1]);
    if (names.length) return [...new Set(names)].sort().join(', ');
  }
  return 'could not be fetched. Get the component list from the shadcn/ui docs before you start the reviewers.';
}

const configs = files.filter((f) => path.basename(f) === 'components.json');
if (!configs.length) fail('No components.json: this project does not use shadcn/ui.');

// Only a branch's own changes have a before. Named files are audited whole.
const base = all || named.length ? undefined : findBase();
const wanted = base
  ? [...git('diff', '--name-only', '--diff-filter=d', base.commit), ...untracked]
  : files.filter((f) => all || named.some((p) => inside(f, p)));

const projects = configs.map(readProject);
let found = 0;
console.log(`repo: ${root}\nbase: ${base ? `${base.commit} (merge base with ${base.ref})` : 'none'}`);
for (const project of projects) {
  const list = [...new Set(wanted)]
    .filter((f) => /\.(tsx|jsx|css)$/.test(f) && !/\.(test|spec|stories)\.[jt]sx$/.test(f))
    .filter((f) => inside(f, project.appRoot) && !(project.ui && inside(f, project.ui)))
    .filter((f) => !excluded.some((p) => inside(f, p)))
    .sort();
  if (!list.length) continue;
  found += list.length;
  const notes = [path.join(project.dir, '.agents/shadcn-audit.md'), '.agents/shadcn-audit.md'].find((f) => existsSync(f));
  console.log(`\nproject: ${project.configFile}\napp: ${project.appRoot}\nui folder: ${project.ui ?? 'none yet'}\ntheme css: ${project.css}\nprimitives: ${project.primitives}\nnotes: ${notes ?? 'none'}`);

  const blocks = [];
  let size = Infinity;
  for (const file of list) {
    const count = readFileSync(file, 'utf8').trimEnd().split('\n').length;
    if (size + count > BLOCK_LINES) {
      blocks.push([]);
      size = 0;
    }
    blocks.at(-1).push(`  ${file} (${count} lines)`);
    size += count;
  }
  blocks.forEach((block, i) => console.log(`block ${i + 1}:\n${block.join('\n')}`));
}
console.log(found ? `\ncatalogue: ${await catalogue()}` : '\nNo UI files to audit.');
