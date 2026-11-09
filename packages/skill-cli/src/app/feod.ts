#!/usr/bin/env node
import { ANALYZE_USAGE, runAnalyze } from "../commands/analyze/index.js";
import { INFO_USAGE, runInfo } from "../commands/info/index.js";

const [command, ...rest] = process.argv.slice(2);

if (command === "info") {
  process.exitCode = runInfo(rest);
} else if (command === "analyze") {
  process.exitCode = runAnalyze(rest);
} else {
  process.stderr.write(`usage:\n  ${INFO_USAGE}\n  ${ANALYZE_USAGE}\n`);
  process.exitCode = command === undefined || command === "--help" ? 0 : 64;
}
