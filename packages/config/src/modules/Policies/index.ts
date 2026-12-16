/** Types and small constants of the portable FEOD configuration; no rule logic lives here. */

export type SubmodulePolicy = {
  visibility?: "public" | "parent-only";
  parentImports?: "public" | "implementation";
  childImportsParent?: "public" | "implementation";
};

export type ImportPolicy = {
  computed?: "ignore" | "forbid";
  unresolved?: "ignore" | "forbid";
  paths?: "any" | "respectful";
};

export type GlobalFilesPolicy = {
  allowedFiles?: string[];
  localImports?: "allow" | "type-only" | "forbid";
};
export type ModuleNamesPolicy = { forbiddenNames?: string[] };
export type ModulePolicy = ModuleNamesPolicy & {
  publicEntries?: string[];
  requirePublicEntry?: boolean;
};

export type InventoryPolicy = {
  uncovered?: boolean;
};

export type CyclesPolicy = {
  /** Detect value-import cycles between module owners (Projector-style module graph). */
  modules?: boolean;
  /** Detect value-import cycles between source files across FEOD layers. */
  files?: boolean;
  /** `include`: module cycles also count type-only imports (except into an ancestor module). */
  types?: "ignore" | "include";
};

export type LayerDirs = {
  app?: string;
  pages?: string;
  modules?: string;
  common?: string;
  global?: string;
};

export type LayerAliases = Record<string, string>;

export type LargeFileEntry = {
  /** Highest accepted line count; it only goes down. */
  ceiling: number;
  /** How the file is going to be split. */
  plan: string;
};
export type LargeFileBlock = {
  /** Lower-case tag name (`template`, `script`, `style`, or a custom SFC block). */
  name: string;
  /** Opening-tag attributes without the tag name and brackets. */
  attributes: string;
  /** Raw content between the opening and closing tags. */
  content: string;
  /** Content lines; opening and closing tag lines are not counted. */
  lines: number;
  /** 1-based line of the opening tag. */
  startLine: number;
  /** 1-based line of the closing tag (same as startLine for a self-closing block). */
  endLine: number;
};
export type LargeFileMeasure = {
  /** Project-relative POSIX path. */
  file: string;
  /** Full source text (for `.vue`, the whole component rather than only its scripts). */
  text: string;
  /** Raw line count of `text`. */
  lines: number;
  /** Parsed top-level `.vue` blocks; empty for other files. */
  blocks: LargeFileBlock[];
};
/** Custom effective line counter; for JavaScript/TypeScript configs only, returns lines. */
export type LargeFileCounter = (input: LargeFileMeasure) => number;
export type LargeFilesPolicy = {
  /** Line limits by extension (".vue") with a required-by-default "default". */
  thresholds?: Record<string, number>;
  /** Per-block limits for `.vue` SFC blocks, keyed by lower-case tag name. */
  blocks?: Record<string, number>;
  /** Custom effective line counter used instead of the raw line count. */
  count?: LargeFileCounter;
  /** Registered oversized files by project-relative POSIX path. */
  files?: Record<string, LargeFileEntry>;
};
export const DEFAULT_LARGE_FILE_LIMIT = 400;

export type CommonCouplingPolicy = {
  /** Max distinct common elements imported by one common element. */
  maxFanOut?: number;
  /** Max distinct common elements importing one common element. */
  maxFanIn?: number;
  /** Max files in one weakly connected component of the internal common graph. */
  maxComponentSize?: number;
  /** Max internal dependency edges in one weakly connected component of common. */
  maxComponentEdges?: number;
};

export type ConfineEntry = {
  /** Unique label shown in diagnostics. */
  name: string;
  /** Picomatch globs matched against import specifiers exactly as written. */
  imports?: string[];
  /** Picomatch globs, relative to the project root, matched against the resolved file of a local import. */
  targets?: string[];
  /** Regular expression sources tested against static string literals. */
  literals?: string[];
  /** Picomatch globs, relative to the project root, of files allowed to match. */
  allowedIn?: string[];
  /** Ignore type-only imports for `imports` patterns. */
  allowTypeImports?: boolean;
  /** Replaces the default explanation in diagnostics. */
  message?: string;
};
export type ConfinePolicy = ConfineEntry[];

export function confineProblem(policy: ConfinePolicy): string | undefined {
  const names = new Set<string>();
  for (const [index, entry] of policy.entries()) {
    if (names.has(entry.name)) return `/${index}/name: duplicate confine name '${entry.name}'`;
    names.add(entry.name);
    if (!entry.imports?.length && !entry.targets?.length && !entry.literals?.length)
      return `/${index}: '${entry.name}' needs imports, targets or literals`;
    for (const source of entry.literals ?? []) {
      try {
        new RegExp(source);
      } catch (error) {
        return `/${index}/literals: invalid regular expression '${source}': ${(error as Error).message}`;
      }
    }
  }
  return undefined;
}
