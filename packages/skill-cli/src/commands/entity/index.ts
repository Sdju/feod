import { resolve } from "node:path";
import { parseArgs } from "node:util";

import { EntityQueryError, inspectEntity, renderEntityText, type EntityDirection } from "@o-feod/analyzer";
import { FeodConfigError } from "@o-feod/config";

export const ENTITY_USAGE =
  "feod entity <module|file> [--root <dir>] [--depth <n>] [--direction in|out|both] [--json]   entity info and connections";

const DIRECTIONS = ["in", "out", "both"] as const;

/** Wires arguments to @o-feod/analyzer entity inspection; returns the process exit code. */
export function runEntity(argv: string[], write: (text: string) => void = text => process.stdout.write(text)): number {
  const { values, positionals } = parseArgs({
    args: argv,
    options: {
      root: { type: "string" },
      depth: { type: "string", default: "1" },
      direction: { type: "string", default: "both" },
      json: { type: "boolean", default: false },
    },
    allowPositionals: true,
    strict: true,
  });
  if (positionals.length !== 1) {
    write("FEOD entity: expected exactly one module or source file query\n");
    return 64;
  }
  if (!/^\d+$/.test(values.depth)) {
    write(`FEOD entity: depth must be a non-negative integer, got '${values.depth}'\n`);
    return 64;
  }
  const depth = Number(values.depth);
  if (!Number.isSafeInteger(depth)) {
    write(`FEOD entity: depth is too large: '${values.depth}'\n`);
    return 64;
  }
  if (!DIRECTIONS.includes(values.direction as EntityDirection)) {
    write(`FEOD entity: unknown direction '${values.direction}' (expected in, out or both)\n`);
    return 64;
  }

  try {
    const rootDir = resolve(values.root ?? process.cwd());
    const inspection = inspectEntity(rootDir, positionals[0]!, {
      depth,
      direction: values.direction as EntityDirection,
    });
    write(values.json ? `${JSON.stringify(inspection, null, 2)}\n` : renderEntityText(inspection));
    return 0;
  } catch (error) {
    if (error instanceof FeodConfigError) {
      write(values.json ? `${JSON.stringify({ error: error.message })}\n` : `${error.message}\n`);
      return 2;
    }
    if (error instanceof EntityQueryError) {
      write(values.json ? `${JSON.stringify({ error: error.message })}\n` : `${error.message}\n`);
      return 1;
    }
    throw error;
  }
}
