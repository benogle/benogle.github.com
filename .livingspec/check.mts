#!/usr/bin/env node
// Living Spec PR check. Managed file: replaced on update, do not edit in a project.
//
//   node .livingspec/check.mts [--base <ref>] [--pr-body-file <path>] [--root <dir>]
//   node .livingspec/check.mts --fix     spaces spec statements and turns an areas table into a list, then checks
//
// With --base it also checks what changed since the merge base with that ref.
// It uses only Node built-ins and runs on Node 22.18 or newer.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Level = 'error' | 'warn';

export type Finding = {
  level: Level;
  rule: string;
  file?: string;
  message: string;
};

export type Config = {
  defaultBranch: string;
  specPaths: string[];
  behaviorPaths: string[];
  behaviorIgnore: string[];
  notes: string[];
  docsIgnore: string[];
  capSpecArea: number;
  capNote: number;
  capDecision: number;
  /** One decision log per year, or per month. */
  decisionLog: 'year' | 'month';
  placeholders: string[];
};

export type Change = { status: 'A' | 'M' | 'D'; path: string };

export type Options = {
  root: string;
  base?: string;
  prBody?: string;
  fix?: boolean;
};

const CONFIG_PATH = 'docs/livingspec.md';
const MANIFEST_PATH = '.livingspec/MANIFEST.json';
const MAP_PATH = 'docs/README.md';
export const DECISIONS_DIR = 'docs/decisions/';
const BLOCK_START = '<!-- living-spec:start -->';
const BLOCK_END = '<!-- living-spec:end -->';
const ID = /[A-Z][A-Z0-9]*-\d+/g;
const STATEMENT = /^\s*[-*]\s+\*\*([A-Z][A-Z0-9]*-\d+)\*\*/;
const ROOT_DOCS = new Set([
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  'LICENSE.md',
]);
export const MANAGED = ['.livingspec/**', '.claude/**', '.github/**'];

// ---------- small helpers ----------

export function parseFrontmatter(text: string): {
  data: Record<string, string | string[]>;
  body: string;
} {
  const data: Record<string, string | string[]> = {};
  const lines = text.split(/\r?\n/);
  if (lines[0]?.trim() !== '---') return { data, body: text };
  const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
  if (end === -1) return { data, body: text };
  let listKey: string | undefined;
  for (const raw of lines.slice(1, end)) {
    const line = raw.replace(/\s+#.*$/, '');
    if (!line.trim()) continue;
    const item = line.match(/^\s*-\s+(.*)$/);
    if (item && listKey) {
      (data[listKey] as string[]).push(unquote(item[1]!));
      continue;
    }
    const pair = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!pair) continue;
    const key = pair[1]!;
    const value = pair[2]!.trim();
    const flow = value.match(/^\[(.*)\]$/);
    if (value === '') {
      data[key] = [];
      listKey = key;
    } else if (flow) {
      data[key] = flow[1]!.split(',').map(unquote).filter(Boolean);
      listKey = undefined;
    } else {
      data[key] = unquote(value);
      listKey = undefined;
    }
  }
  return { data, body: lines.slice(end + 1).join('\n') };
}

function unquote(value: string): string {
  const trimmed = value.trim();
  const quoted = trimmed.match(/^(["'])(.*)\1$/);
  return quoted ? quoted[2]! : trimmed;
}

export function globToRegExp(glob: string): RegExp {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i]!;
    if (char === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') {
          out += '(?:.*/)?';
          i += 2;
        } else {
          out += '.*';
          i += 1;
        }
      } else {
        out += '[^/]*';
      }
    } else if (char === '?') {
      out += '[^/]';
    } else {
      out += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${out}$`);
}

export function matchAny(path: string, globs: string[]): boolean {
  return globs.some((glob) => globToRegExp(glob).test(path));
}

/** Checked-out files and pull request bodies can use CRLF. Everything here works on LF. */
function normalizeEol(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

/** Lines with text. Blank lines don't count toward a size cap. */
function countLines(text: string): number {
  return text.split('\n').filter((line) => line.trim() !== '').length;
}

/** For each line, whether it is part of a fenced code block. The fence lines count. */
export function fencedLines(lines: string[]): boolean[] {
  const out: boolean[] = [];
  let open: string | undefined;
  for (const line of lines) {
    const fence = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
    if (open === undefined) {
      // A backtick fence can't have a backtick after it: "```js x```" on one line is inline code.
      if (fence && !(fence[1]!.startsWith('`') && fence[2]!.includes('`'))) open = fence[1]!;
      out.push(open !== undefined);
    } else {
      out.push(true);
      const closes =
        fence && fence[1]![0] === open[0] && fence[1]!.length >= open.length && fence[2]!.trim() === '';
      if (closes) open = undefined;
    }
  }
  return out;
}

/** The text with every line of a fenced code block emptied. Line numbers stay the same. */
function stripFences(text: string): string {
  const lines = text.split('\n');
  const fenced = fencedLines(lines);
  return lines.map((line, i) => (fenced[i] ? '' : line)).join('\n');
}

function stripCode(text: string): string {
  return stripFences(text).replace(/`[^`\n]*`/g, '');
}

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function asList(value: string | string[] | undefined, fallback: string[]): string[] {
  if (value === undefined) return fallback;
  return Array.isArray(value) ? value : [value];
}

function asNumber(value: string | string[] | undefined, fallback: number): number {
  const parsed = typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

// ---------- repo access ----------

export class Repo {
  root: string;

  constructor(root: string) {
    this.root = resolve(root);
  }

  git(args: string[]): string {
    return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
      cwd: this.root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    });
  }

  tryGit(args: string[]): string | undefined {
    try {
      return this.git(args);
    } catch {
      return undefined;
    }
  }

  read(path: string): string | undefined {
    const full = resolve(this.root, path);
    return existsSync(full) ? normalizeEol(readFileSync(full, 'utf8')) : undefined;
  }

  exists(path: string): boolean {
    return existsSync(resolve(this.root, path));
  }

  /** Tracked and untracked files that exist and aren't ignored. */
  files(): string[] {
    const out = this.git(['ls-files', '--cached', '--others', '--exclude-standard']);
    return [...new Set(out.split('\n').filter(Boolean))].filter((path) => this.exists(path));
  }

  mergeBase(base: string): string | undefined {
    return this.tryGit(['merge-base', base, 'HEAD'])?.trim();
  }

  /** Everything that differs from the merge base, including uncommitted and untracked files. */
  changes(mergeBase: string): Change[] {
    const changes = new Map<string, Change>();
    const diff = this.git(['diff', '--name-status', '--no-renames', mergeBase]);
    for (const line of diff.split('\n').filter(Boolean)) {
      const [status, path] = line.split('\t');
      if (!path || !status) continue;
      const letter = status[0] === 'A' || status[0] === 'D' ? status[0] : 'M';
      changes.set(path, { status: letter, path });
    }
    const untracked = this.git(['ls-files', '--others', '--exclude-standard']);
    for (const path of untracked.split('\n').filter(Boolean)) {
      changes.set(path, { status: 'A', path });
    }
    return [...changes.values()];
  }

  /** The files under a folder as they were at a ref. */
  filesAt(ref: string, dir: string): string[] {
    const out = this.tryGit(['ls-tree', '-r', '--name-only', ref, '--', dir]) ?? '';
    return out.split('\n').filter(Boolean);
  }

  readAt(ref: string, path: string): string | undefined {
    const text = this.tryGit(['show', `${ref}:${path}`]);
    return text === undefined ? undefined : normalizeEol(text);
  }
}

export function loadConfig(repo: Repo): Config {
  const text = repo.read(CONFIG_PATH) ?? '';
  const { data } = parseFrontmatter(text);
  const placeholders = Object.entries(data)
    .filter(([, value]) => typeof value === 'string' && value.startsWith('TODO'))
    .map(([key]) => key);
  return {
    defaultBranch: typeof data.default_branch === 'string' ? data.default_branch : 'main',
    specPaths: asList(data.spec_paths, ['docs/spec/**']),
    behaviorPaths: asList(data.behavior_paths, ['src/**']),
    behaviorIgnore: asList(data.behavior_ignore, []),
    notes: asList(data.notes, []),
    docsIgnore: asList(data.docs_ignore, ['node_modules/**']),
    capSpecArea: asNumber(data.cap_spec_area, 150),
    capNote: asNumber(data.cap_note, 80),
    capDecision: asNumber(data.cap_decision, 15),
    decisionLog: data.decision_log === 'month' ? 'month' : 'year',
    placeholders,
  };
}

// ---------- spec ----------

export type SpecIds = { active: string[]; retired: string[] };

export function readSpecIds(text: string): SpecIds {
  const active: string[] = [];
  const retired: string[] = [];
  let inRetired = false;
  for (const line of stripFences(text).split('\n')) {
    if (/^#+\s/.test(line)) {
      inRetired = /^#+\s*Retired ids:?\s*$/i.test(line);
      continue;
    }
    if (inRetired) {
      retired.push(...(line.match(ID) ?? []));
      continue;
    }
    const statement = line.match(STATEMENT);
    if (statement) active.push(statement[1]!);
  }
  return { active, retired };
}

function isSpecArea(path: string, config: Config): boolean {
  return (
    path.endsWith('.md') &&
    posix.basename(path) !== 'README.md' &&
    matchAny(path, config.specPaths)
  );
}

/** The ids of statements that follow another line with no blank line between. */
export function tightStatements(text: string): string[] {
  const lines = text.split('\n');
  const fenced = fencedLines(lines);
  const ids: string[] = [];
  for (let i = 1; i < lines.length; i++) {
    const match = fenced[i] ? null : lines[i]!.match(STATEMENT);
    if (match && lines[i - 1]!.trim() !== '') ids.push(match[1]!);
  }
  return ids;
}

/** The text with a blank line put before every statement that lacks one. */
export function spaceStatements(text: string): string {
  const lines = text.split('\n');
  const fenced = fencedLines(lines);
  const out: string[] = [];
  lines.forEach((line, i) => {
    if (!fenced[i] && STATEMENT.test(line) && i > 0 && lines[i - 1]!.trim() !== '') {
      // Keep the file's own line endings.
      out.push(line.endsWith('\r') ? '\r' : '');
    }
    out.push(line);
  });
  return out.join('\n');
}

/**
 * The text with an areas table turned into a list, one line per area. Only a table with the columns
 * Area, File, Prefix and What it covers is converted, which is the one the first template started.
 * Any other table, or one with a row that doesn't fit, is left as it is.
 */
export function listAreas(text: string): string {
  if (text.includes('\r\n')) {
    const unix = text.replace(/\r\n/g, '\n');
    const listed = listAreas(unix);
    return listed === unix ? text : listed.replace(/\n/g, '\r\n');
  }
  const lines = text.split('\n');
  const fenced = fencedLines(lines);
  const cells = (line: string) =>
    line
      .trim()
      .replace(/^\||(?<!\\)\|$/g, '')
      .split(/(?<!\\)\|/)
      .map((cell) => cell.trim().replace(/\\\|/g, '|'));
  // A table that starts its line. An indented one belongs to something else, such as a list item.
  const isRow = (at: number) => at < lines.length && !fenced[at] && lines[at]!.startsWith('|');
  const out: string[] = [];
  let converted = false;
  for (let i = 0; i < lines.length; i++) {
    const header = isRow(i) ? cells(lines[i]!).map((cell) => cell.toLowerCase()) : [];
    const divider = isRow(i + 1) && cells(lines[i + 1]!).every((cell) => /^:?-+:?$/.test(cell));
    if (header.join('|') !== 'area|file|prefix|what it covers' || !divider) {
      out.push(lines[i]!);
      continue;
    }
    let end = i + 2;
    const items: string[] = [];
    let fits = true;
    for (; isRow(end); end++) {
      const [area = '', file = '', prefix = '', covers = '', ...more] = cells(lines[end]!);
      // The file cell is a link to the file, or its name with or without backticks.
      const named = file.match(/^(?:\[[^\]]*\]\(([^()\s]+\.md)\)|`?([^\s`()[\]]+\.md)`?)$/);
      const to = named?.[1] ?? named?.[2];
      if (more.length > 0 || !area || /[[\]]/.test(area) || !to || !prefix || !covers) fits = false;
      else items.push(`- [${area}](${to}) (${prefix.replace(/`/g, '')}): ${covers}`);
    }
    out.push(...(fits ? items : lines.slice(i, end)));
    converted ||= fits;
    i = end - 1;
  }
  if (!converted) return text;
  return out
    .join('\n')
    .replace(
      'Every area file has a row here, with a link to it.',
      'Every area file has a line here, with a link to it. Keep this a list and not a table, so that one area changing touches one line.',
    );
}

/** Applies the fixes that need no judgment. Returns the files it changed. */
export function fixFormat(root: string): string[] {
  const repo = new Repo(root);
  const config = loadConfig(repo);
  const areas = repo.files().filter((file) => isSpecArea(file, config));
  const fixes = new Map<string, (text: string) => string>();
  for (const path of areas) {
    fixes.set(path, spaceStatements);
    const index = posix.join(posix.dirname(path), 'README.md');
    if (repo.exists(index)) fixes.set(index, listAreas);
  }
  const changed: string[] = [];
  for (const [path, fix] of fixes) {
    const before = readFileSync(resolve(repo.root, path), 'utf8');
    const after = fix(before);
    if (after === before) continue;
    writeFileSync(resolve(repo.root, path), after);
    changed.push(path);
  }
  return changed.sort();
}

function checkSpec(repo: Repo, config: Config, files: string[], mergeBase?: string): Finding[] {
  const findings: Finding[] = [];
  const tabled = new Set<string>();
  const areas = files.filter((path) => isSpecArea(path, config));
  const owner = new Map<string, string>();
  const retiredNow = new Set<string>();
  const activeNow = new Set<string>();

  for (const path of areas) {
    const text = repo.read(path) ?? '';
    const { data } = parseFrontmatter(text);
    const prefix = typeof data.prefix === 'string' ? data.prefix : undefined;
    const ids = readSpecIds(text);

    for (const id of ids.active) {
      const seenIn = owner.get(id);
      if (seenIn) {
        findings.push({
          level: 'error',
          rule: 'spec-ids',
          file: path,
          message:
            seenIn === path
              ? `${id} appears twice. Give the second statement the next unused number.`
              : `${id} is also used in ${seenIn}. Ids are unique across the spec.`,
        });
      }
      owner.set(id, path);
      activeNow.add(id);
      if (prefix && !id.startsWith(`${prefix}-`)) {
        findings.push({
          level: 'error',
          rule: 'spec-ids',
          file: path,
          message: `${id} doesn't use this area's prefix "${prefix}".`,
        });
      }
    }
    for (const id of ids.retired) retiredNow.add(id);

    const tight = tightStatements(text);
    if (tight.length > 0) {
      const more = tight.length > 1 ? ` and ${tight.length - 1} more` : '';
      findings.push({
        level: 'error',
        rule: 'spec-format',
        file: path,
        message: `${tight[0]}${more}: put a blank line before each statement, or run the check with --fix. Two pull requests that edit neighboring statements then merge without a conflict.`,
      });
    }

    const lines = countLines(text);
    if (lines > config.capSpecArea) {
      findings.push({
        level: 'error',
        rule: 'size-cap',
        file: path,
        message: `${lines} lines, over the cap of ${config.capSpecArea}. Split the area in two.`,
      });
    }

    const index = posix.join(posix.dirname(path), 'README.md');
    const indexText = repo.read(index);
    if (indexText === undefined) {
      findings.push({
        level: 'error',
        rule: 'spec-index',
        file: path,
        message: `There is no ${index} to list this area in.`,
      });
    } else if (!indexText.includes(posix.basename(path))) {
      findings.push({
        level: 'error',
        rule: 'spec-index',
        file: path,
        message: `Not listed in ${index}. Add a line for it.`,
      });
    } else if (
      !tabled.has(index) &&
      indexText.split('\n').some((line) => line.trimStart().startsWith('|') && line.includes(posix.basename(path)))
    ) {
      tabled.add(index);
      findings.push({
        level: 'warn',
        rule: 'spec-index',
        file: index,
        message:
          'The areas are listed in a table. Make them a list, one line each: a formatter re-pads every row of a table when one cell changes, and that conflicts with every other pull request that touches it. Running the check with --fix converts a table with the columns Area, File, Prefix and What it covers.',
      });
    }
  }

  for (const id of activeNow) {
    if (retiredNow.has(id)) {
      findings.push({
        level: 'error',
        rule: 'spec-ids',
        file: owner.get(id),
        message: `${id} is retired and can't be reused. Give the statement a new number.`,
      });
    }
  }

  if (mergeBase) {
    const before = repo
      .tryGit(['ls-tree', '-r', '--name-only', mergeBase])
      ?.split('\n')
      .filter((path) => isSpecArea(path, config));
    for (const path of before ?? []) {
      const ids = readSpecIds(repo.readAt(mergeBase, path) ?? '');
      for (const id of ids.active) {
        if (!activeNow.has(id) && !retiredNow.has(id)) {
          findings.push({
            level: 'error',
            rule: 'spec-ids',
            file: path,
            message: `${id} was removed without being retired. Add it to the "Retired ids" line.`,
          });
        }
      }
      for (const id of ids.retired) {
        if (!retiredNow.has(id)) {
          findings.push({
            level: 'error',
            rule: 'spec-ids',
            file: path,
            message: `${id} was dropped from "Retired ids". Retired ids stay listed for good.`,
          });
        }
      }
    }
  }
  return findings;
}

// ---------- spec impact ----------

export function specImpactReason(prBody: string): string | undefined {
  const visible = normalizeEol(prBody).replace(/<!--[\s\S]*?-->/g, '');
  for (const line of visible.split('\n')) {
    const match = line.match(/^\s*(?:[-*]\s*)?(?:\*\*)?Spec impact:?(?:\*\*)?:?\s*none\b(.*)$/i);
    if (!match) continue;
    const reason = match[1]!.replace(/^[\s\-—–:,.(]+/, '').replace(/[\s)]+$/, '');
    if (reason.length >= 3 && !/^<?reason>?$/i.test(reason)) return reason;
  }
  return undefined;
}

function checkSpecImpact(config: Config, changes: Change[], prBody?: string): Finding[] {
  const behavior = changes.filter(
    (change) =>
      matchAny(change.path, config.behaviorPaths) && !matchAny(change.path, config.behaviorIgnore),
  );
  if (behavior.length === 0) return [];
  if (changes.some((change) => matchAny(change.path, config.specPaths))) return [];

  const sample = behavior
    .slice(0, 3)
    .map((change) => change.path)
    .join(', ');
  const more = behavior.length > 3 ? ` and ${behavior.length - 3} more` : '';
  const what = `${sample}${more} changed, but the spec didn't.`;
  const fix =
    'Edit the spec in this PR, or add a line to the PR body with a real reason: "Spec impact: none — <reason>".';

  if (prBody === undefined) {
    return [{ level: 'warn', rule: 'spec-impact', message: `${what} ${fix}` }];
  }
  if (specImpactReason(prBody)) return [];
  return [{ level: 'error', rule: 'spec-impact', message: `${what} ${fix}` }];
}

// ---------- decisions ----------
//
// A new decision is its own file, docs/decisions/YYYY-MM-DD-title.md, so that
// pull requests never touch the same lines. The fold (fold.mts) later moves
// each one into a log, docs/decisions/YYYY.md or YYYY-MM.md, and numbers it.
// Files named NNNN-title.md are the format before 0.2.0. Only the fold reads that format: it converts
// them once, and the check knows them by name alone.

export type Decision = {
  /** Four digits. Set once the decision is in a log, or for a file in the old format. */
  number?: string;
  title: string;
  date: string;
  by: string;
  kind: string;
  status: string;
  body: string;
};

export type DecisionFileKind = 'log' | 'pending' | 'legacy' | 'other';

const META = /^(\d{4}-\d{2}-\d{2}) · (.+) · (product|technical) · (accepted|superseded by \S.*)$/;
export const LINK = /\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\)/g;

/** The anchor GitHub gives a heading: lower case, punctuation dropped, spaces to hyphens. */
export function slug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replace(/ /g, '-');
}

/** The name a new decision's file must have. */
export function decisionFileName(date: string, title: string): string {
  const words = slug(title).replace(/-+/g, '-').replace(/^-|-$/g, '');
  return `${date}-${words}.md`;
}

export function decisionAnchor(number: string, title: string): string {
  return slug(`${number}. ${title}`);
}

/** What a file name in the decisions folder says the file is. */
export function decisionFileKind(name: string): DecisionFileKind {
  if (/^\d{4}(?:-\d{2})?\.md$/.test(name)) return 'log';
  const dated = name.match(/^(\d{4})-(\d{2})-(\d{2})-.+\.md$/);
  if (dated && Number(dated[1]) >= 1900 && Number(dated[2]) <= 12 && Number(dated[3]) <= 31) {
    return 'pending';
  }
  if (/^\d{4}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(name)) return 'legacy';
  return 'other';
}

function parseMeta(line: string): Pick<Decision, 'date' | 'by' | 'kind' | 'status'> | undefined {
  const match = line.trim().match(META);
  if (!match) return undefined;
  return { date: match[1]!, by: match[2]!.trim(), kind: match[3]!, status: match[4]!.trim() };
}

/** Splits "meta line, blank, body" into its parts. The meta line is the first line with text. */
function parseMetaAndBody(lines: string[]): { meta?: ReturnType<typeof parseMeta>; body: string } {
  const first = lines.findIndex((line) => line.trim() !== '');
  if (first === -1) return { body: '' };
  return { meta: parseMeta(lines[first]!), body: lines.slice(first + 1).join('\n').trim() };
}

/** A decision in its own file: "# Title", the meta line, then the body. */
export function parsePendingDecision(text: string): Decision | undefined {
  // The template opens with a comment on how to name the file. It may still be there.
  const lines = text.replace(/^\s*<!--[\s\S]*?-->/, '').split('\n');
  const first = lines.findIndex((line) => line.trim() !== '');
  const heading = first === -1 ? undefined : lines[first]!.match(/^# (.+)$/);
  if (!heading) return undefined;
  const { meta, body } = parseMetaAndBody(lines.slice(first + 1));
  if (!meta) return undefined;
  return { title: heading[1]!.trim(), ...meta, body };
}

/** The entries of a log file. A malformed entry comes back with no date. */
export function parseDecisionLog(text: string): Decision[] {
  const entries: Decision[] = [];
  const lines = text.split('\n');
  const fenced = fencedLines(lines);
  let start = -1;
  const close = (end: number) => {
    if (start === -1) return;
    const heading = lines[start]!.match(/^## (\d{4})\. (.+)$/)!;
    const { meta, body } = parseMetaAndBody(lines.slice(start + 1, end));
    entries.push({
      number: heading[1]!,
      title: heading[2]!.trim(),
      date: meta?.date ?? '',
      by: meta?.by ?? '',
      kind: meta?.kind ?? '',
      status: meta?.status ?? '',
      body,
    });
  };
  for (let i = 0; i < lines.length; i++) {
    if (!fenced[i] && /^## \d{4}\. .+$/.test(lines[i]!)) {
      close(i);
      start = i;
    }
  }
  close(lines.length);
  return entries;
}

/** What a log says above its first decision. */
function logPreamble(text: string): string {
  const lines = text.split('\n');
  const first = lines.findIndex((line) => /^## \d{4}\. .+$/.test(line));
  return lines.slice(0, first === -1 ? lines.length : first).join('\n').trim();
}

export function renderDecisionEntry(decision: Decision): string {
  const meta = `${decision.date} · ${decision.by} · ${decision.kind} · ${decision.status}`;
  return `## ${decision.number}. ${decision.title}\n\n${meta}\n\n${decision.body}\n`;
}

/**
 * What must never change about a decision: everything but its status and where its links point.
 * Inside a decision's text the fold repoints links, link definitions and written-out paths to other
 * decisions, and corrects a decision number in a link's text. All four are left out here. Change this
 * and the fold together.
 */
function fingerprint(decision: Decision): string {
  const body = decision.body
    .replace(/\[([^[\]]*)\](?=\()/g, (_whole: string, label: string) => `[${label.replace(/\b\d{4}\b/g, '')}]`)
    .replace(LINK, (whole: string, raw: string) => whole.replace(raw, ''))
    .replace(/^(\s*\[[^\]]+\]:\s*)\S+/gm, '$1')
    .replace(/docs\/decisions\/[\p{L}\p{M}\p{N}\p{Pc}.-]+?\.md(?:#[\p{L}\p{M}\p{N}\p{Pc}-]*)?/gu, DECISIONS_DIR)
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
  return [decision.title, decision.date, decision.by, decision.kind, body].join('\n');
}

/** The text of a decision's "Rejected" bullet, with anything nested under it. */
function rejectedText(body: string): string {
  const lines = body.split('\n');
  const at = lines.findIndex((line) => /^[-*] \*\*Rejected\.\*\*/.test(line));
  if (at === -1) return '';
  const out = [lines[at]!.replace(/^[-*] \*\*Rejected\.\*\*/, '')];
  for (const line of lines.slice(at + 1)) {
    if (/^\S/.test(line)) break;
    out.push(line.replace(/^\s*[-*]\s*/, ''));
  }
  return out.join(' ').trim();
}

export type DecisionSet = {
  /** Log entries by number, with the log each is in. */
  entries: Map<string, { decision: Decision; path: string }>;
  /** Decisions still in their own file, by path. Undefined when the file doesn't parse. */
  files: Map<string, Decision | undefined>;
  /** Files in the format before 0.2.0, which only the fold reads. */
  legacy: string[];
  hasLog: boolean;
};

function readDecisionSet(paths: string[], read: (path: string) => string | undefined): DecisionSet {
  const set: DecisionSet = { entries: new Map(), files: new Map(), legacy: [], hasLog: false };
  for (const path of paths) {
    if (!path.startsWith(DECISIONS_DIR) || !path.endsWith('.md')) continue;
    const kind = decisionFileKind(path.slice(DECISIONS_DIR.length));
    const text = read(path) ?? '';
    if (kind === 'log') {
      set.hasLog = true;
      for (const decision of parseDecisionLog(text)) {
        if (!set.entries.has(decision.number!)) set.entries.set(decision.number!, { decision, path });
      }
    } else if (kind === 'pending') {
      set.files.set(path, parsePendingDecision(text));
    } else if (kind === 'legacy') {
      set.legacy.push(path);
    }
  }
  return set;
}

/** The log entry that a decision file with this name was folded into, if there is one. */
export function findFoldedDecision(
  name: string,
  entries: Iterable<{ decision: Decision; path: string }>,
): { decision: Decision; path: string } | undefined {
  for (const entry of entries) {
    if (decisionFileName(entry.decision.date, entry.decision.title) === name) return entry;
  }
  return undefined;
}

export function readDecisions(repo: Repo, files: string[]): DecisionSet {
  return readDecisionSet(files, (path) => repo.read(path));
}

function checkDecisions(
  repo: Repo,
  config: Config,
  files: string[],
  changes: Change[],
  mergeBase?: string,
): Finding[] {
  const findings: Finding[] = [];
  const error = (file: string, message: string, rule = 'decisions') =>
    findings.push({ level: 'error', rule, file, message });
  const added = new Set(changes.filter((change) => change.status === 'A').map((change) => change.path));
  const numbers = new Map<string, string>();

  for (const path of files.filter((file) => file.startsWith(DECISIONS_DIR) && file.endsWith('.md'))) {
    const name = path.slice(DECISIONS_DIR.length);
    const kind = decisionFileKind(name);
    const text = repo.read(path) ?? '';

    if (kind === 'other') {
      error(path, 'Name a new decision YYYY-MM-DD-title.md. See the decision template.');
    } else if (kind === 'legacy') {
      findings.push({
        level: added.has(path) ? 'error' : 'warn',
        rule: 'decisions',
        file: path,
        message: added.has(path)
          ? 'This is the old format. Write a new decision as YYYY-MM-DD-title.md from the decision template.'
          : 'This is the old format. Run the fold to move it into the log.',
      });
    } else if (kind === 'log') {
      let last = '';
      for (const entry of parseDecisionLog(text)) {
        const number = entry.number!;
        const other = numbers.get(number);
        if (other) error(path, `Number ${number} is already used in ${other}.`);
        numbers.set(number, path);
        if (number <= last) error(path, `Decision ${number} is out of order. Numbers only go up.`);
        last = number;
        if (!entry.date) {
          error(path, `Decision ${number} has no line like "YYYY-MM-DD · who decided · product · accepted".`);
        }
      }
    } else {
      const decision = parsePendingDecision(text);
      if (!decision) {
        error(
          path,
          'Start with "# Title", then a line like "YYYY-MM-DD · who decided · product · accepted". See the decision template.',
        );
        continue;
      }
      const expected = decisionFileName(decision.date, decision.title);
      if (name !== expected) error(path, `Name this file ${expected}, after its date and title.`);
      if (/[[\]*]|(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/u.test(decision.title)) {
        error(path, 'Keep the title plain text, with no link or emphasis. Links to this decision are built from it.');
      }
      if (/^#{1,6} /m.test(stripFences(decision.body))) {
        error(path, 'A decision has one heading, its title. Use labelled lines below it.');
      }
      if (!/^[-*] \*\*Why\.\*\*\s*\S/m.test(decision.body)) {
        error(path, 'No "- **Why.**" line. Say why this beat the alternatives.');
      }
      const rejected = rejectedText(decision.body);
      if (rejected.length < 3 || /^(none|nothing|n\/a)\b/i.test(rejected)) {
        error(
          path,
          'No "- **Rejected.**" line that names an alternative. A choice with no rejected alternative is a fact: put it in the spec with its reason.',
        );
      }
      const lines = countLines(text);
      if (lines > config.capDecision) {
        error(path, `${lines} lines, over the cap of ${config.capDecision}.`, 'size-cap');
      }
    }
  }

  if (!mergeBase) return findings;

  const before = readDecisionSet(repo.filesAt(mergeBase, DECISIONS_DIR), (path) => repo.readAt(mergeBase, path));
  const after = readDecisionSet(files, (path) => repo.read(path));
  const appendOnly =
    'Decisions are append-only: only the status may change. Add a new decision that supersedes this one.';

  // Every entry that was in a log is still there, unchanged.
  for (const [number, was] of before.entries) {
    const now = after.entries.get(number);
    if (!now) error(was.path, `Decision ${number} was removed. Decisions are never deleted.`);
    else if (fingerprint(now.decision) !== fingerprint(was.decision)) {
      error(now.path, `Decision ${number} was edited. ${appendOnly}`);
    }
  }

  // The text above a log's first decision is not a place to write.
  for (const path of repo.filesAt(mergeBase, DECISIONS_DIR)) {
    if (decisionFileKind(path.slice(DECISIONS_DIR.length)) !== 'log' || !files.includes(path)) continue;
    if (logPreamble(repo.read(path) ?? '') !== logPreamble(repo.readAt(mergeBase, path) ?? '')) {
      error(path, 'The text above the first decision was edited. Only the fold writes a log.');
    }
  }

  // Every decision that was in its own file is unchanged, or was folded into a log intact.
  const folded = new Set<string>();
  for (const [path, was] of before.files) {
    if (after.files.has(path)) {
      const now = after.files.get(path);
      if (was && now && fingerprint(now) !== fingerprint(was)) error(path, appendOnly);
      continue;
    }
    const entry = findFoldedDecision(path.slice(DECISIONS_DIR.length), after.entries.values());
    if (!entry) {
      error(path, 'Decisions are never deleted. Only the fold removes this file, by moving it into the log.');
    } else if (was && fingerprint(entry.decision) !== fingerprint(was)) {
      error(entry.path, `Decision ${entry.decision.number} doesn't match ${path}, which it replaced. ${appendOnly}`);
    } else {
      folded.add(entry.decision.number!);
    }
  }

  // A file in the old format is unchanged apart from its status, or the fold converted it. The check
  // doesn't read that format, so it counts the conversions and leaves their text to the fold.
  let converted = 0;
  const fixed = (text: string) => text.replace(/^- Status:.*$/m, '').trim();
  for (const path of before.legacy) {
    const now = repo.read(path);
    if (now !== undefined) {
      if (fixed(now) !== fixed(repo.readAt(mergeBase, path) ?? '')) error(path, appendOnly);
    } else if (after.hasLog) {
      converted++;
    } else {
      error(path, 'Decisions are never deleted. Only the fold removes this file, by moving it into the log.');
    }
  }

  // Only the fold adds to a log. Before the first log exists, adoption may write one.
  if (before.hasLog) {
    const highest = [...before.entries.keys()].sort().at(-1) ?? '';
    for (const [number, entry] of after.entries) {
      if (before.entries.has(number)) continue;
      if (!folded.has(number) && converted-- <= 0) {
        error(
          entry.path,
          `Decision ${number} was written straight into the log. Add it as its own file, YYYY-MM-DD-title.md. Only the fold writes the log.`,
        );
      } else if (number <= highest) {
        error(entry.path, `Decision ${number} is new but not above ${highest}. Numbers only go up.`);
      }
    }
  }
  return findings;
}

/**
 * Code that cites a decision by its number or its file. A new decision has no number until it is folded,
 * its file moves when it is, and the fold repoints links in docs only. Nothing keeps either right in code.
 */
function checkCites(repo: Repo, config: Config): Finding[] {
  // The word "decision" or "decisions", then a four-digit number, with a space, a "#" or a hyphen between.
  // A date after the word is not a number: its year is followed by a hyphen.
  // Or a file in the decisions folder: an old file, a dated file or a log.
  const pattern =
    '(^|[^[:alnum:]_])decisions?[ \t#-]+[0-9]{4}([^0-9-]|$)|decisions[/\\][0-9]{4}[-.]';
  // With -z the path ends at a NUL, so a colon or a quote in a file name can't be misread.
  const found = repo.tryGit(['grep', '-z', '-n', '-I', '-i', '-E', '--untracked', pattern]) ?? '';
  const lines = new Map<string, string[]>();
  for (const hit of found.split('\n')) {
    const [path, line] = hit.split('\0');
    if (!path || !line || path.endsWith('.md') || !matchAny(path, config.behaviorPaths)) continue;
    lines.set(path, [...(lines.get(path) ?? []), line]);
  }
  return [...lines].map(([path, at]) => {
    const shown = at.length > 5 ? `${at.slice(0, 5).join(', ')} and ${at.length - 5} more` : at.join(', ');
    return {
      level: 'warn' as const,
      rule: 'decision-cites',
      file: path,
      message: `Line ${shown} cites a decision by its number or its file. Cite its title: nothing keeps a number or a path right in code.`,
    };
  });
}

// ---------- notes, links, strays, managed files ----------

function checkNotes(repo: Repo, config: Config, files: string[]): Finding[] {
  const findings: Finding[] = [];
  for (const path of files.filter((file) => matchAny(file, config.notes))) {
    const lines = countLines(repo.read(path) ?? '');
    if (lines > config.capNote) {
      findings.push({
        level: 'error',
        rule: 'size-cap',
        file: path,
        message: `${lines} lines, over the cap of ${config.capNote}. Cut what the code already says.`,
      });
    }
  }
  return findings;
}

function checkLinks(repo: Repo, config: Config, files: string[]): Finding[] {
  const findings: Finding[] = [];
  const decisions = readDecisions(repo, files);
  const anchors = new Map<string, Set<string>>();
  for (const { decision, path } of decisions.entries.values()) {
    if (!anchors.has(path)) anchors.set(path, new Set());
    anchors.get(path)!.add(decisionAnchor(decision.number!, decision.title));
  }
  const docs = files.filter(
    (path) =>
      path.endsWith('.md') &&
      !matchAny(path, MANAGED) &&
      !matchAny(path, config.docsIgnore) &&
      (path.startsWith('docs/') || matchAny(path, config.notes) || matchAny(path, config.specPaths)),
  );
  for (const path of docs) {
    const text = stripCode(repo.read(path) ?? '');
    for (const match of text.matchAll(/\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\)/g)) {
      const target = match[1]!;
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#') || target.startsWith('/')) {
        continue;
      }
      const raw = target.split('#')[0]!.split('?')[0]!;
      let clean = raw;
      try {
        clean = decodeURIComponent(raw);
      } catch {
        // Not percent-encoded after all: use it as written.
      }
      if (!clean) continue;
      const resolved = posix.normalize(posix.join(posix.dirname(path), clean));
      let fragment = target.includes('#') ? target.slice(target.indexOf('#') + 1) : '';
      try {
        fragment = decodeURIComponent(fragment);
      } catch {
        // Not percent-encoded after all: use it as written.
      }
      if (repo.exists(resolved)) {
        const known = anchors.get(resolved);
        if (known && fragment && !known.has(fragment)) {
          findings.push({
            level: 'error',
            rule: 'links',
            file: path,
            message: `Link to ${target}: ${resolved} has no decision with that anchor.`,
          });
        }
        // A link whose text names one decision number and whose target is another: one of the two is wrong.
        const label = text.slice(0, match.index).match(/\[([^[\]]*)$/)?.[1] ?? '';
        const said = label.match(/(?:\bdecision\s+|^)(\d{4})\b/i)?.[1];
        const pointed = fragment.match(/^(\d{4})-/)?.[1];
        if (known?.has(fragment) && said && pointed && said !== pointed) {
          findings.push({
            level: 'warn',
            rule: 'links',
            file: path,
            message: `A link's text says decision ${said} and the link goes to decision ${pointed}. Fix whichever is wrong.`,
          });
        }
        continue;
      }
      // A decision that the fold moved into a log after this link was written.
      const name = resolved.startsWith(DECISIONS_DIR) ? resolved.slice(DECISIONS_DIR.length) : '';
      const moved = name ? findFoldedDecision(name, decisions.entries.values()) : undefined;
      const old = decisions.hasLog && decisionFileKind(name) === 'legacy';
      findings.push({
        level: moved ? 'warn' : 'error',
        rule: 'links',
        file: path,
        message: moved
          ? `Link to ${target}: that decision is now ${moved.decision.number} in ${moved.path}. The next fold repoints this link.`
          : old
            ? `Link to ${target}: decisions in that format were folded into a log. Point this link at the decision's entry there.`
            : `Link to ${target} doesn't resolve.`,
      });
    }
  }
  return findings;
}

function isKnownDoc(path: string, config: Config): boolean {
  if (!path.includes('/') && ROOT_DOCS.has(path)) return true;
  if (matchAny(path, MANAGED) || matchAny(path, config.docsIgnore)) return true;
  if (matchAny(path, config.specPaths) || matchAny(path, config.notes)) return true;
  if (path === MAP_PATH || path === CONFIG_PATH) return true;
  if (path.startsWith(DECISIONS_DIR)) return true;
  if (path.startsWith('docs/projects/')) return true;
  return false;
}

function checkStrays(
  repo: Repo,
  config: Config,
  files: string[],
  changes: Change[] | undefined,
): Finding[] {
  const map = repo.read(MAP_PATH) ?? '';
  const added = changes
    ? new Set(changes.filter((change) => change.status === 'A').map((change) => change.path))
    : undefined;
  const findings: Finding[] = [];
  for (const path of files) {
    if (!path.endsWith('.md') || isKnownDoc(path, config) || map.includes(path)) continue;
    const isNew = added?.has(path) ?? false;
    findings.push({
      level: isNew ? 'error' : 'warn',
      rule: 'stray-doc',
      file: path,
      message: `Not one of the five doc kinds and not on the map (${MAP_PATH}). Move its content to its home, or add it to the map.`,
    });
  }
  return findings;
}

export type Manifest = {
  version: string;
  files: Record<string, string>;
  agentsBlock?: string;
};

export function readBlock(text: string): string | undefined {
  const start = text.indexOf(BLOCK_START);
  const end = text.indexOf(BLOCK_END);
  if (start === -1 || end === -1 || end < start) return undefined;
  return text.slice(start + BLOCK_START.length, end).trim();
}

function checkManaged(repo: Repo): Finding[] {
  const raw = repo.read(MANIFEST_PATH);
  if (raw === undefined) return [];
  let manifest: Manifest;
  try {
    manifest = JSON.parse(raw) as Manifest;
  } catch {
    return [{ level: 'error', rule: 'managed', file: MANIFEST_PATH, message: 'Not valid JSON.' }];
  }
  const findings: Finding[] = [];
  const fix = 'Managed files are replaced on update. Run the Living Spec installer again.';
  for (const [path, hash] of Object.entries(manifest.files)) {
    const text = repo.read(path);
    if (text === undefined) {
      findings.push({ level: 'error', rule: 'managed', file: path, message: `Missing. ${fix}` });
    } else if (sha256(text) !== hash) {
      findings.push({ level: 'error', rule: 'managed', file: path, message: `Edited by hand. ${fix}` });
    }
  }
  if (manifest.agentsBlock) {
    const block = readBlock(repo.read('AGENTS.md') ?? '');
    if (block === undefined || sha256(block) !== manifest.agentsBlock) {
      findings.push({
        level: 'error',
        rule: 'managed',
        file: 'AGENTS.md',
        message: `The Living Spec block is missing or was edited by hand. ${fix}`,
      });
    }
  }
  return findings;
}

// ---------- entry points ----------

export function runCheck(options: Options): Finding[] {
  const repo = new Repo(options.root);
  const findings: Finding[] = [];

  if (!repo.exists(CONFIG_PATH)) {
    return [
      {
        level: 'error',
        rule: 'config',
        file: CONFIG_PATH,
        message: 'Missing. Run the Living Spec installer to create it.',
      },
    ];
  }
  const config = loadConfig(repo);
  for (const key of config.placeholders) {
    findings.push({
      level: 'warn',
      rule: 'config',
      file: CONFIG_PATH,
      message: `"${key}" is still a TODO placeholder.`,
    });
  }

  const files = repo.files();
  let mergeBase: string | undefined;
  let changes: Change[] | undefined;
  if (options.base) {
    mergeBase = repo.mergeBase(options.base);
    if (!mergeBase) {
      findings.push({
        level: 'error',
        rule: 'config',
        message: `Can't find a merge base with ${options.base}. Fetch it, or check out with full history.`,
      });
    } else {
      changes = repo.changes(mergeBase);
      findings.push(...checkSpecImpact(config, changes, options.prBody));
    }
  }

  findings.push(...checkSpec(repo, config, files, mergeBase));
  findings.push(...checkDecisions(repo, config, files, changes ?? [], mergeBase));
  findings.push(...checkCites(repo, config));
  findings.push(...checkNotes(repo, config, files));
  findings.push(...checkLinks(repo, config, files));
  findings.push(...checkStrays(repo, config, files, changes));
  findings.push(...checkManaged(repo));
  return findings;
}

export function formatFindings(findings: Finding[]): string {
  if (findings.length === 0) return 'Living Spec check passed.';
  const lines: string[] = [];
  for (const level of ['error', 'warn'] as const) {
    for (const finding of findings.filter((item) => item.level === level)) {
      const where = finding.file ? `${finding.file}: ` : '';
      lines.push(`${level === 'error' ? 'ERROR' : 'warn '} [${finding.rule}] ${where}${finding.message}`);
    }
  }
  const errors = findings.filter((item) => item.level === 'error').length;
  const warnings = findings.length - errors;
  lines.push('');
  lines.push(
    errors > 0
      ? `Living Spec check failed: ${errors} error(s), ${warnings} warning(s).`
      : `Living Spec check passed with ${warnings} warning(s).`,
  );
  return lines.join('\n');
}

function parseArgs(argv: string[]): Options {
  const options: Options = { root: process.cwd() };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = argv[i + 1];
    if (arg === '--base' && value) {
      options.base = value;
      i++;
    } else if (arg === '--pr-body-file' && value) {
      options.prBody = existsSync(value) ? readFileSync(value, 'utf8') : '';
      i++;
    } else if (arg === '--root' && value) {
      options.root = value;
      i++;
    } else if (arg === '--fix') {
      options.fix = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node check.mts [--base <ref>] [--pr-body-file <path>] [--root <dir>] [--fix]');
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  return options;
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const repo = new Repo(options.root);
  if (!options.base && repo.exists(CONFIG_PATH)) {
    // Default to comparing against the default branch when it can be found.
    const branch = loadConfig(repo).defaultBranch;
    for (const ref of [`origin/${branch}`, branch]) {
      if (repo.tryGit(['rev-parse', '--verify', '--quiet', ref])) {
        options.base = ref;
        break;
      }
    }
  }
  if (options.fix && repo.exists(CONFIG_PATH)) {
    for (const path of fixFormat(options.root)) console.log(`Fixed ${path}`);
  }
  const findings = runCheck(options);
  console.log(formatFindings(findings));
  process.exit(findings.some((finding) => finding.level === 'error') ? 1 : 0);
}

function isMain(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) main();
