import fs from "node:fs";
import path from "node:path";

import {
  lineCount,
  type LargeFileBlock,
  type LargeFileCounter,
  type LargeFileMeasure,
  type LargeFilesPolicy,
} from "./policy.js";

const OPEN_TAG = /<([A-Za-z][\w-]*)(?=[\s/>])/y;
const CLOSE_TAG = /<\/([A-Za-z][\w-]*)/y;

function openTagAt(text: string, index: number) {
  OPEN_TAG.lastIndex = index;
  return OPEN_TAG.exec(text);
}

function closeTagAt(text: string, index: number) {
  CLOSE_TAG.lastIndex = index;
  return CLOSE_TAG.exec(text);
}

function findTagEnd(text: string, start: number): number {
  let quote = "";
  for (let index = start; index < text.length; index++) {
    const char = text[index]!;
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === ">") {
      return index + 1;
    }
  }
  return -1;
}

/** Index 1-based line number of a character offset. */
function lineAt(text: string, index: number): number {
  let line = 1;
  for (let cursor = 0; cursor < index; cursor++) if (text.charCodeAt(cursor) === 10) line++;
  return line;
}

function blockLineCount(content: string): number {
  if (content.length === 0) return 0;
  const withoutLeading = content.replace(/^\r?\n/, "");
  if (withoutLeading.length === 0) return 0;
  return withoutLeading.replace(/\r?\n$/, "").split(/\r?\n/).length;
}

function findNextOpenTag(text: string, from: number): { index: number; name: string } | undefined {
  let index = from;
  while (index < text.length) {
    const start = text.indexOf("<", index);
    if (start === -1) return undefined;
    if (text.startsWith("<!--", start)) {
      const end = text.indexOf("-->", start + 4);
      if (end === -1) return undefined;
      index = end + 3;
      continue;
    }
    if (text.startsWith("</", start) || text.startsWith("<!", start) || text.startsWith("<?", start)) {
      index = start + 2;
      continue;
    }
    const match = openTagAt(text, start);
    if (!match) {
      index = start + 1;
      continue;
    }
    return { index: start, name: match[1]! };
  }
  return undefined;
}

/** Raw-text blocks (`script`, `style`) end at their first closing tag, as in an HTML tokenizer. */
function findRawClose(text: string, from: number, name: string): { start: number; end: number } | undefined {
  const lower = text.toLowerCase();
  const target = `</${name.toLowerCase()}`;
  let index = from;
  while (index < lower.length) {
    const start = lower.indexOf(target, index);
    if (start === -1) return undefined;
    const next = lower[start + target.length];
    if (next === undefined) return undefined;
    if (!/[\s>]/.test(next)) {
      index = start + 2;
      continue;
    }
    const end = findTagEnd(text, start);
    return end === -1 ? undefined : { start, end };
  }
  return undefined;
}

/** Other blocks (`template` and custom blocks) may nest an element with the same tag name. */
function findPairedClose(text: string, from: number, name: string): { start: number; end: number } | undefined {
  const target = name.toLowerCase();
  let depth = 1;
  let index = from;
  while (index < text.length) {
    const start = text.indexOf("<", index);
    if (start === -1) return undefined;
    if (text.startsWith("<!--", start)) {
      const end = text.indexOf("-->", start + 4);
      if (end === -1) return undefined;
      index = end + 3;
      continue;
    }
    if (text.startsWith("</", start)) {
      const match = closeTagAt(text, start);
      if (!match) {
        index = start + 2;
        continue;
      }
      const end = findTagEnd(text, start);
      if (end === -1) return undefined;
      if (match[1]!.toLowerCase() === target) {
        depth--;
        if (depth === 0) return { start, end };
      }
      index = end;
      continue;
    }
    const match = openTagAt(text, start);
    if (match) {
      const end = findTagEnd(text, start);
      if (end === -1) return undefined;
      if (match[1]!.toLowerCase() === target && !/\/\s*>$/.test(text.slice(start, end))) depth++;
      index = end;
      continue;
    }
    index = start + 1;
  }
  return undefined;
}

/**
 * Parse the top-level blocks of a basic Vue single-file component.
 * Malformed or unclosed trailing blocks are ignored rather than guessed.
 */
export function parseVueBlocks(text: string): LargeFileBlock[] {
  const blocks: LargeFileBlock[] = [];
  let from = 0;
  while (from < text.length) {
    const opened = findNextOpenTag(text, from);
    if (!opened) break;
    const { index, name } = opened;
    const tagEnd = findTagEnd(text, index);
    if (tagEnd === -1) break;
    let attributes = text.slice(index + 1 + name.length, tagEnd - 1);
    const selfClosing = /\/\s*$/.test(attributes);
    if (selfClosing) attributes = attributes.replace(/\/\s*$/, "");
    attributes = attributes.trim();
    const startLine = lineAt(text, index);
    if (selfClosing) {
      blocks.push({
        name: name.toLowerCase(),
        attributes,
        content: "",
        lines: 0,
        startLine,
        endLine: startLine,
      });
      from = tagEnd;
      continue;
    }
    const close = /^(script|style)$/i.test(name)
      ? findRawClose(text, tagEnd, name)
      : findPairedClose(text, tagEnd, name);
    if (!close) break;
    const content = text.slice(tagEnd, close.start);
    blocks.push({
      name: name.toLowerCase(),
      attributes,
      content,
      lines: blockLineCount(content),
      startLine,
      endLine: lineAt(text, close.start),
    });
    from = close.end;
  }
  return blocks;
}

export const isVueFile = (file: string) => path.posix.extname(file).toLowerCase() === ".vue";

const COUNTER_PREFIX = "feod-large-files-count:";
let nextCounterId = 0;
const counterIds = new WeakMap<LargeFileCounter, string>();
const registeredCounters = new Map<string, LargeFileCounter>();
const resolvedCounters = new Map<string, LargeFileCounter>();

/**
 * ESLint flat config clones rule options and rejects functions, while Oxlint
 * serializes them. Store the callback in this process and pass a string token;
 * the source is embedded so a worker process without the registry can still
 * restore a self-contained callback.
 */
export function serializeLargeFileCounter(counter: LargeFileCounter): string {
  let id = counterIds.get(counter);
  if (!id) {
    id = String(++nextCounterId);
    counterIds.set(counter, id);
    registeredCounters.set(id, counter);
  }
  return `${COUNTER_PREFIX}${JSON.stringify({ id, source: counter.toString() })}`;
}

export function serializeLargeFilesPolicy(policy: LargeFilesPolicy): LargeFilesPolicy {
  if (typeof policy.count !== "function") return policy;
  return { ...policy, count: serializeLargeFileCounter(policy.count) as unknown as LargeFileCounter };
}

function restoreLargeFileCounter(source: string): unknown {
  try {
    // Restores a config-provided callback when a linter worker has no shared module registry.
    // oxlint-disable-next-line typescript/no-implied-eval
    return new Function(`"use strict"; return (${source});`)();
  } catch {
    // Shorthand object methods (`count({ blocks }) { ... }`) stringify without `function`.
    // oxlint-disable-next-line typescript/no-implied-eval
    const wrapper = new Function(`"use strict"; return ({ ${source} });`)() as Record<string, unknown>;
    return Object.values(wrapper)[0];
  }
}

function resolveLargeFileCounter(value: string): LargeFileCounter {
  const cached = resolvedCounters.get(value);
  if (cached) return cached;
  if (!value.startsWith(COUNTER_PREFIX)) {
    throw new Error(
      "FEOD: extra.largeFiles.count must be a function; direct rule options cannot receive a non-token string",
    );
  }
  let spec: { id?: unknown; source?: unknown };
  try {
    spec = JSON.parse(value.slice(COUNTER_PREFIX.length)) as { id?: unknown; source?: unknown };
  } catch {
    throw new Error("FEOD: extra.largeFiles.count token is malformed");
  }
  const registered = typeof spec.id === "string" ? registeredCounters.get(spec.id) : undefined;
  let counter: unknown = registered;
  if (!counter) {
    if (typeof spec.source !== "string") throw new Error("FEOD: extra.largeFiles.count token has no function source");
    counter = restoreLargeFileCounter(spec.source);
  }
  if (typeof counter !== "function") throw new Error("FEOD: extra.largeFiles.count must be a function");
  const resolved = counter as LargeFileCounter;
  resolvedCounters.set(value, resolved);
  return resolved;
}

function counterFor(policy: LargeFilesPolicy): LargeFileCounter | undefined {
  const value: unknown = policy.count;
  if (value === undefined) return undefined;
  if (typeof value === "function") return value as LargeFileCounter;
  if (typeof value === "string") return resolveLargeFileCounter(value);
  throw new Error("FEOD: extra.largeFiles.count must be a function");
}

/** True when `text` starts with a top-level SFC tag (after BOM, whitespace and HTML comments). */
function looksLikeVueSfc(text: string): boolean {
  let index = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  while (index < text.length) {
    while (index < text.length && /\s/.test(text[index]!)) index++;
    if (text.startsWith("<!--", index)) {
      const end = text.indexOf("-->", index + 4);
      if (end === -1) return false;
      index = end + 3;
      continue;
    }
    break;
  }
  return openTagAt(text, index) !== null && parseVueBlocks(text).length > 0;
}

/**
 * Oxlint hands JavaScript plugins only a Vue script block; ESLint with
 * vue-eslint-parser hands the whole SFC. Prefer complete SFC text and read the
 * file from disk when the linter supplied only a script block.
 */
export function sourceText(absolute: string, file: string, fallback: string): { text: string; fromDisk: boolean } {
  if (!isVueFile(file) || looksLikeVueSfc(fallback)) return { text: fallback, fromDisk: false };
  try {
    return { text: fs.readFileSync(absolute, "utf8"), fromDisk: true };
  } catch {
    return { text: fallback, fromDisk: false };
  }
}

/**
 * Oxlint invokes JS rules once per `<script>` block in a `.vue` file. When a
 * file has both `<script>` and `<script setup>`, skip reporting on subsequent
 * script blocks so whole-file and per-block findings are reported only once.
 */
export function isSecondaryVueScript(snippet: string, blocks: LargeFileBlock[]): boolean {
  const scripts = blocks.filter(block => block.name === "script" && block.content.trim().length > 0);
  if (scripts.length < 2) return false;
  const trimmed = snippet.trim();
  if (!trimmed || trimmed === scripts[0]!.content.trim()) return false;
  return scripts.slice(1).some(block => block.content.trim() === trimmed);
}

export function measureLargeFile(
  file: string,
  text: string,
  policy: LargeFilesPolicy,
): Pick<LargeFileMeasure, "lines" | "blocks"> {
  const rawLines = lineCount(text);
  const blocks = isVueFile(file) ? parseVueBlocks(text) : [];
  const counter = counterFor(policy);
  const counted = counter ? counter({ file, text, lines: rawLines, blocks }) : rawLines;
  if (typeof counted !== "number" || !Number.isFinite(counted) || counted < 0) {
    throw new Error(
      `FEOD: extra.largeFiles.count for ${file} returned ${String(counted)}; expected a finite non-negative number`,
    );
  }
  return { lines: Math.round(counted), blocks };
}
