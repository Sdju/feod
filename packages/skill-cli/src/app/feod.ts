#!/usr/bin/env node
import { ANALYZE_USAGE, runAnalyze } from "../commands/analyze/index.js";
import { DAG_USAGE, runDag } from "../commands/dag/index.js";
import { ENTITY_USAGE, runEntity } from "../commands/entity/index.js";
import { INFO_USAGE, runInfo } from "../commands/info/index.js";
import { MAP_USAGE, runMap } from "../commands/map/index.js";

const [command, ...rest] = process.argv.slice(2);

if (command === "map") {
  process.exitCode = runMap(rest);
} else if (command === "info") {
  process.exitCode = runInfo(rest);
} else if (command === "analyze") {
  process.exitCode = runAnalyze(rest);
} else if (command === "dag") {
  process.exitCode = runDag(rest);
} else if (command === "entity") {
  process.exitCode = runEntity(rest);
} else {
  process.stderr.write(
    `usage:\n  ${MAP_USAGE}\n  ${INFO_USAGE}\n  ${ANALYZE_USAGE}\n  ${DAG_USAGE}\n  ${ENTITY_USAGE}\n`,
  );
  process.exitCode = command === undefined || command === "--help" ? 0 : 64;
}
