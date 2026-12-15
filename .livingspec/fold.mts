#!/usr/bin/env node
// Living Spec fold. Managed file: replaced on update, do not edit in a project.
//
//   node .livingspec/fold.mts [--dry-run] [--root <dir>]
//
// Moves every decision that still has its own file into a log, gives it the next
// number, deletes the file, and repoints links to it. Pull requests add decisions
// as files so they never conflict. Only this script writes the logs. The Living Spec
// workflow runs it after each merge, and spec-audit and spec-adopt run it too.
// It also converts files in the format before 0.2.0, once.
// It needs check.mts beside it, uses only Node built-ins, and runs on Node 22.18 or newer.

import { mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DECISIONS_DIR,
  LINK,
  MANAGED,
  Repo,
  decisionAnchor,
  decisionFileKind,
  fencedLines,
  findFoldedDecision,
  loadConfig,
  matchAny,
  readDecisions,
  renderDecisionEntry,
} from './check.mts';
import type { Decision } from './check.mts';

export type FoldReport = {
  /** Each decision that moved: the file it was in, its number and the log it is in now. */
  folded: { from: string; number: string; log: string }[];
  /** Old-format files that couldn't keep their number and were given a new one. */
  renumbered: { from: string; was: string; number: string }[];
  /** Files whose links now point into a log. */
  relinked: string[];
  /** Files that aren't markdown and still name a folded file. */
  mentions: string[];
  errors: string[];
};

const LEGACY_LABELS: Record<string, string> = { 'alternatives rejected': 'Rejected' };

/** One labelled bullet. Short content goes on the label's line, and anything longer is nested under it as written. */
function labelledBullet(label: string, content: string[]): string[] {
  const lines = [...content];
  while (lines.length > 0 && lines[0]!.trim() === '') lines.shift();
  while (lines.length > 0 && lines.at(-1)!.trim() === '') lines.pop();
  const fenced = fencedLines(lines);
  const item = (line: string) => /^\s*(?:[-*+]|\d+[.)])\s/.test(line);
  // The opening paragraph, if there is one, joins the label.
  let at = 0;
  while (at < lines.length && lines[at]!.trim() !== '' && !fenced[at] && !item(lines[at]!)) at++;
  const lead = lines.slice(0, at).map((line) => line.trim()).join(' ');
  let rest = lines.slice(at);
  // A list keeps its items and loses the blank lines between them. Anything else is kept as written.
  const restFenced = fenced.slice(at);
  const plainList = rest.every(
    (line, i) => !restFenced[i] && (line.trim() === '' || item(line) || (i > 0 && rest[i - 1]!.trim() !== '')),
  );
  if (plainList) rest = rest.filter((line) => line.trim() !== '');
  const only = rest.length === 1 && !lead ? rest[0]!.match(/^[-*+]\s+(.+)$/) : null;
  if (only) return [`- **${label}.** ${only[1]!.trim()}`];
  return [
    `- **${label}.**${lead ? ` ${lead}` : ''}`,
    ...rest.map((line) => (line.trim() === '' ? '' : `  ${line.trimEnd()}`)),
  ];
}

/**
 * A decision in the format before 0.2.0, converted. Each section becomes a labelled bullet with its
 * text nested under it, so the layout changes and the words don't.
 */
export function parseLegacyDecision(text: string): Decision | undefined {
  const lines = text.split('\n');
  const fenced = fencedLines(lines);
  const top = lines.findIndex((line, i) => !fenced[i] && /^# \d{4}\. .+$/.test(line));
  if (top === -1) return undefined;
  const heading = lines[top]!.match(/^# (\d{4})\. (.+)$/)!;
  const starts = lines.flatMap((line, i) => (i > top && !fenced[i] && /^## \S/.test(line) ? [i] : []));

  // Above the first section: the four fields, and whatever else was written there.
  const fields = new Map<string, string>();
  const extra: string[] = [];
  const note: string[] = [];
  for (const line of lines.slice(top + 1, starts[0] ?? lines.length)) {
    const field = line.match(/^- ([^:]+): (.+)$/);
    const name = field?.[1]!.trim().toLowerCase();
    if (field && name && ['date', 'decided by', 'kind', 'status'].includes(name)) fields.set(name, field[2]!.trim());
    else if (field) extra.push(`- **${field[1]!.trim()}.** ${field[2]!.trim()}`);
    else note.push(line);
  }
  const date = fields.get('date');
  const by = fields.get('decided by');
  const kind = fields.get('kind')?.toLowerCase();
  const status = fields.get('status')?.replace(/^(Accepted|Superseded by)\b/, (word) => word.toLowerCase());
  if (!date || !by || !kind || !status) return undefined;

  const bullets = [...extra];
  if (note.some((line) => line.trim() !== '')) bullets.push(...labelledBullet('Note', note));
  starts.forEach((start, i) => {
    const name = lines[start]!.slice(3).trim();
    const label = LEGACY_LABELS[name.toLowerCase()] ?? name;
    bullets.push(...labelledBullet(label, lines.slice(start + 1, starts[i + 1] ?? lines.length)));
  });
  return { number: heading[1]!, title: heading[2]!.trim(), date, by, kind, status, body: bullets.join('\n') };
}

function logHeader(period: string): string {
  return [
    `# Decisions, ${period}`,
    '',
    "One entry per decision. Entries are append-only: only the status on an entry's second line may change. A new decision is added as its own file in this folder, and the fold moves it here.",
    '',
  ].join('\n');
}

export function fold(root: string, options: { dryRun?: boolean } = {}): FoldReport {
  const repo = new Repo(root);
  const files = repo.files();
  const existing = readDecisions(repo, files);
  const period = loadConfig(repo).decisionLog === 'month' ? 7 : 4;
  const report: FoldReport = { folded: [], renumbered: [], relinked: [], mentions: [], errors: [] };

  type Item = { path: string; decision: Decision };
  const byDate = (a: Item, b: Item) =>
    a.decision.date.localeCompare(b.decision.date) || a.path.localeCompare(b.path);
  const old: Item[] = [];
  const pending: Item[] = [];
  const unreadable = (path: string) =>
    report.errors.push(`${path}: can't be read as a decision. Fix it to match the decision template.`);
  for (const [path, decision] of existing.files) {
    if (decision) pending.push({ path, decision });
    else unreadable(path);
  }
  for (const path of existing.legacy) {
    const decision = parseLegacyDecision(repo.read(path) ?? '');
    if (decision) old.push({ path, decision });
    else unreadable(path);
  }
  if (report.errors.length > 0) return report;

  // An old-format file keeps its number. When two share one, the earlier keeps it and the other gets a
  // new one. So does a file numbered below the end of a log, because a log's numbers only go up.
  const taken = new Set<string>(existing.entries.keys());
  const logged = [...taken].sort().at(-1) ?? '';
  const legacy: Item[] = [];
  const clashing: Item[] = [];
  for (const item of old.sort((a, b) => a.decision.number!.localeCompare(b.decision.number!) || byDate(a, b))) {
    if (taken.has(item.decision.number!) || item.decision.number! <= logged) clashing.push(item);
    else {
      taken.add(item.decision.number!);
      legacy.push(item);
    }
  }
  let next = Math.max(0, ...[...taken].map(Number)) + 1;
  const number = () => String(next++).padStart(4, '0');
  const renumbered = new Map<string, string>();
  for (const item of clashing) {
    const was = item.decision.number!;
    item.decision = { ...item.decision, number: number() };
    renumbered.set(item.path, was);
    report.renumbered.push({ from: item.path, was, number: item.decision.number! });
  }
  pending.sort(byDate);
  for (const item of pending) item.decision = { ...item.decision, number: number() };

  // Append each decision to the log for its year or month.
  const written = new Map<string, string>();
  const moved = new Map<string, { decision: Decision; path: string }>();
  for (const { path, decision } of [...legacy, ...clashing, ...pending]) {
    const log = `${DECISIONS_DIR}${decision.date.slice(0, period)}.md`;
    const text = written.get(log) ?? repo.read(log) ?? logHeader(decision.date.slice(0, period));
    written.set(log, `${text.trimEnd()}\n\n${renderDecisionEntry(decision)}`);
    moved.set(path, { decision, path: log });
    report.folded.push({ from: path, number: decision.number!, log });
  }

  // Repoint links: to the files folded now, and to files folded earlier that something still links to.
  const entries = [...existing.entries.values(), ...moved.values()];
  const decisionPath = (from: string, raw: string): string | undefined => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('#') || raw.startsWith('/')) return undefined;
    let clean = raw.split('#')[0]!.split('?')[0]!;
    try {
      clean = decodeURIComponent(clean);
    } catch {
      // Not percent-encoded after all: use it as written.
    }
    if (!clean) return undefined;
    const resolved = posix.normalize(posix.join(posix.dirname(from), clean));
    return resolved.startsWith(DECISIONS_DIR) ? resolved : undefined;
  };
  const target = (from: string, raw: string): string | undefined => {
    const resolved = decisionPath(from, raw);
    if (!resolved) return undefined;
    const entry =
      moved.get(resolved) ??
      (repo.exists(resolved)
        ? undefined
        : findFoldedDecision(resolved.slice(DECISIONS_DIR.length), entries));
    if (!entry) return undefined;
    const anchor = decisionAnchor(entry.decision.number!, entry.decision.title);
    return `${posix.relative(posix.dirname(from), entry.path)}#${anchor}`;
  };
  // A link whose text names the old number of a decision that just got a new one: the text gets it too.
  const relabel = (from: string, label: string, raw: string): string => {
    const resolved = decisionPath(from, raw);
    const was = resolved ? renumbered.get(resolved) : undefined;
    if (!resolved || !was) return label;
    return label.replace(new RegExp(`\\b${was}\\b`, 'g'), moved.get(resolved)!.decision.number!);
  };

  const markdown = files.filter(
    (path) => path.endsWith('.md') && !matchAny(path, MANAGED) && !moved.has(path),
  );
  for (const log of written.keys()) if (!markdown.includes(log)) markdown.push(log);
  for (const path of markdown) {
    const before = written.get(path) ?? repo.read(path) ?? '';
    let after = before.replace(
      /\[([^[\]]*)\](?=\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\))/g,
      (_whole: string, label: string, raw: string) => `[${relabel(path, label, raw)}]`,
    );
    after = after.replace(LINK, (whole: string, raw: string) => {
      const to = target(path, raw);
      return to ? whole.replace(raw, to) : whole;
    });
    after = after.replace(/^(\s*\[[^\]]+\]:\s*)(\S+)/gm, (whole: string, lead: string, raw: string) => {
      const to = target(path, raw);
      return to ? `${lead}${to}` : whole;
    });
    // A path written out in prose or in backticks, not as a link. This and the passes above also run on
    // decisions themselves, and the check's fingerprint of a decision leaves out exactly what they change.
    for (const [old, entry] of moved) {
      const anchor = decisionAnchor(entry.decision.number!, entry.decision.title);
      after = after.replaceAll(old, `${entry.path}#${anchor}`);
    }
    if (after === before) continue;
    written.set(path, after);
    if (!path.startsWith(DECISIONS_DIR) || decisionFileKind(path.slice(DECISIONS_DIR.length)) !== 'log') {
      report.relinked.push(path);
    }
  }

  if (moved.size > 0) {
    const names = [...moved.keys()].flatMap((path) => ['-e', path.slice(DECISIONS_DIR.length)]);
    const found = repo.tryGit(['grep', '-l', '-F', ...names, '--', '.', ':(exclude)*.md']) ?? '';
    report.mentions = found.split('\n').filter((path) => path && !matchAny(path, MANAGED));
  }

  if (!options.dryRun) {
    for (const [path, text] of written) {
      const full = resolve(repo.root, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, text);
    }
    for (const path of moved.keys()) rmSync(resolve(repo.root, path));
  }
  return report;
}

export function formatFoldReport(report: FoldReport, dryRun = false): string {
  if (report.errors.length > 0) {
    return ['Nothing was folded:', ...report.errors.map((line) => `  ${line}`)].join('\n');
  }
  const lines: string[] = [];
  if (report.folded.length === 0) {
    lines.push('No decisions to fold.');
  } else {
    const logs = [...new Set(report.folded.map((item) => item.log))];
    const numbers = report.folded.map((item) => item.number).sort();
    const range = numbers.length === 1 ? numbers[0] : `${numbers[0]} to ${numbers.at(-1)}`;
    lines.push(
      `${dryRun ? 'Would fold' : 'Folded'} ${report.folded.length} decision(s), ${range}, into ${logs.join(', ')}.`,
    );
  }
  for (const item of report.renumbered) {
    lines.push(
      `${item.from} could not keep number ${item.was}: another decision has it, or the log is past it. It is ${item.number} now. Links to it say so. Fix any other text that calls it ${item.was}.`,
    );
  }
  if (report.relinked.length > 0) {
    lines.push(`${dryRun ? 'Would repoint' : 'Repointed'} links in ${report.relinked.length} file(s):`);
    for (const path of report.relinked) lines.push(`  ${path}`);
  }
  if (report.mentions.length > 0) {
    lines.push('These files name a folded decision and are not markdown. Fix them by hand:');
    for (const path of report.mentions) lines.push(`  ${path}`);
  }
  return lines.join('\n');
}

function main(): void {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node fold.mts [--dry-run] [--root <dir>]');
    process.exit(0);
  }
  const dryRun = args.includes('--dry-run');
  const rootAt = args.indexOf('--root');
  const root = rootAt !== -1 && args[rootAt + 1] ? args[rootAt + 1]! : process.cwd();
  const report = fold(root, { dryRun });
  console.log(formatFoldReport(report, dryRun));
  process.exit(report.errors.length > 0 ? 1 : 0);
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
