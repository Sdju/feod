#!/usr/bin/env node
import { ANALYZE_USAGE, runAnalyze } from "../commands/analyze/index.js";
import { INFO_USAGE, runInfo } from "../commands/info/index.js";
import { MAP_USAGE, runMap } from "../commands/map/index.js";

const [command, ...rest] = process.argv.slice(2);

if (command === "map") {
  process.exitCode = runMap(rest);
} else if (command === "info") {
  process.exitCode = runInfo(rest);
} else if (command === "analyze") {
  process.exitCode = runAnalyze(rest);
} else {
  process.stderr.write(`usage:\n  ${MAP_USAGE}\n  ${INFO_USAGE}\n  ${ANALYZE_USAGE}\n`);
  process.exitCode = command === undefined || command === "--help" ? 0 : 64;
}
