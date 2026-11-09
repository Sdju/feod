import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { analyzeProject, renderAnalyzeText, type AnalyzeOptions, type ProjectReport } from "@o-feod/analyzer";
import { FeodConfigError } from "@o-feod/config";

import { collectWorkspaceInfo } from "../../modules/project/index.js";

export const ANALYZE_USAGE =
  "feod analyze [--root <dir>] [--workspaces] [--json] [--module <name>] [--files]   import graph and importers";

type WorkspaceAnalyze = {
  rootDir: string;
  projects: { path: string; report?: ProjectReport; error?: string }[];
};

function flags(values: { module?: string; files: boolean }): AnalyzeOptions {
  return { module: values.module, files: values.files || undefined };
}

function renderWorkspace(workspace: WorkspaceAnalyze): string {
  const out = [`FEOD workspace analyze: ${workspace.rootDir}`];
  if (!workspace.projects.length) {
    out.push("", "no FEOD projects found");
    return `${out.join("\n")}\n`;
  }
  for (const project of workspace.projects) {
    out.push("", `${project.path}:`);
    if (project.error) {
      out.push(`  CONFIG ERROR`);
      out.push(`  ${project.error}`);
      continue;
    }
    const indented = renderAnalyzeText(project.report!)
      .trimEnd()
      .split("\n")
      .map(line => `  ${line}`)
      .join("\n");
    out.push(indented);
  }
  return `${out.join("\n")}\n`;
}

/** Wires arguments to @o-feod/analyzer; returns the process exit code. */
export function runAnalyze(argv: string[], write: (text: string) => void = text => process.stdout.write(text)): number {
  const { values } = parseArgs({
    args: argv,
    options: {
      root: { type: "string" },
      json: { type: "boolean", default: false },
      workspaces: { type: "boolean", default: false },
      module: { type: "string" },
      files: { type: "boolean", default: false },
    },
    strict: true,
  });
  try {
    const rootDir = resolve(values.root ?? process.cwd());
    const options = flags(values);
    if (values.workspaces) {
      const workspace = collectWorkspaceInfo(rootDir);
      const payload: WorkspaceAnalyze = {
        rootDir: workspace.rootDir,
        projects: workspace.projects.map(project => {
          if (project.error) return { path: project.path, error: project.error };
          const projectDir = project.path === "." ? workspace.rootDir : join(workspace.rootDir, project.path);
          try {
            return { path: project.path, report: analyzeProject(projectDir, options) };
          } catch (error) {
            if (error instanceof FeodConfigError) return { path: project.path, error: error.message };
            throw error;
          }
        }),
      };
      write(values.json ? `${JSON.stringify(payload, null, 2)}\n` : renderWorkspace(payload));
      if (!payload.projects.length) return 1;
      if (payload.projects.some(project => project.error)) return 2;
      return 0;
    }
    const report = analyzeProject(rootDir, options);
    write(values.json ? `${JSON.stringify(report, null, 2)}\n` : renderAnalyzeText(report));
    return 0;
  } catch (error) {
    if (error instanceof FeodConfigError) {
      write(values.json ? `${JSON.stringify({ error: error.message })}\n` : `${error.message}\n`);
      return 2;
    }
    throw error;
  }
}
