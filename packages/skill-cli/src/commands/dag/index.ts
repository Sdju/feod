import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import {
  generateProjectDag,
  renderDagDot,
  renderDagMermaid,
  renderDagText,
  type DagOptions,
  type ProjectDag,
} from "@o-feod/analyzer";
import { FeodConfigError, hasFeodConfig } from "@o-feod/config";

import { collectWorkspaceInfo, discoverWorkspaceProjects } from "../../modules/project/index.js";

export const DAG_USAGE =
  "feod dag [--root <dir>] [--workspaces] [--json] [--format mermaid|dot|text|json] [--module <name>]   module DAG (cycles collapsed)";

const FORMATS = ["mermaid", "dot", "text", "json"] as const;
type DagFormat = (typeof FORMATS)[number];

type WorkspaceDag = {
  rootDir: string;
  projects: { path: string; dag?: ProjectDag; error?: string }[];
};

function expandWorkspace(rootDir: string, flag: boolean) {
  return flag || (!hasFeodConfig(rootDir) && discoverWorkspaceProjects(rootDir).length > 0);
}

function renderDag(dag: ProjectDag, format: DagFormat): string {
  if (format === "dot") return renderDagDot(dag);
  if (format === "text") return renderDagText(dag);
  if (format === "json") return `${JSON.stringify(dag, null, 2)}\n`;
  return renderDagMermaid(dag);
}

function renderWorkspace(workspace: WorkspaceDag, format: DagFormat): string {
  const out = [`FEOD workspace DAG: ${workspace.rootDir}`];
  if (!workspace.projects.length) {
    out.push("", "no FEOD projects found");
    return `${out.join("\n")}\n`;
  }
  for (const project of workspace.projects) {
    out.push("", `${project.path}:`);
    if (project.error) {
      out.push("  CONFIG ERROR");
      out.push(`  ${project.error}`);
      continue;
    }
    const rendered = renderDag(project.dag!, format)
      .trimEnd()
      .split("\n")
      .map(line => `  ${line}`)
      .join("\n");
    out.push(rendered);
  }
  return `${out.join("\n")}\n`;
}

/** Wires arguments to @o-feod/analyzer DAG generation; returns the process exit code. */
export function runDag(argv: string[], write: (text: string) => void = text => process.stdout.write(text)): number {
  const { values } = parseArgs({
    args: argv,
    options: {
      root: { type: "string" },
      json: { type: "boolean", default: false },
      workspaces: { type: "boolean", default: false },
      module: { type: "string" },
      format: { type: "string", default: "mermaid" },
    },
    strict: true,
  });

  if (!FORMATS.includes(values.format as DagFormat)) {
    write(`unknown DAG format: ${values.format} (expected ${FORMATS.join(", ")})\n`);
    return 64;
  }
  const format = values.format as DagFormat;
  const json = values.json || format === "json";
  const options: DagOptions = { module: values.module };

  try {
    const rootDir = resolve(values.root ?? process.cwd());
    if (expandWorkspace(rootDir, values.workspaces)) {
      const workspace = collectWorkspaceInfo(rootDir);
      const payload: WorkspaceDag = {
        rootDir: workspace.rootDir,
        projects: workspace.projects.map(project => {
          if (project.error) return { path: project.path, error: project.error };
          const projectDir = project.path === "." ? workspace.rootDir : join(workspace.rootDir, project.path);
          try {
            return { path: project.path, dag: generateProjectDag(projectDir, options) };
          } catch (error) {
            if (error instanceof FeodConfigError) return { path: project.path, error: error.message };
            throw error;
          }
        }),
      };
      write(json ? `${JSON.stringify(payload, null, 2)}\n` : renderWorkspace(payload, format));
      if (!payload.projects.length) return 1;
      if (payload.projects.some(project => project.error)) return 2;
      return 0;
    }
    const dag = generateProjectDag(rootDir, options);
    write(json ? `${JSON.stringify(dag, null, 2)}\n` : renderDag(dag, format));
    return 0;
  } catch (error) {
    if (error instanceof FeodConfigError) {
      write(json ? `${JSON.stringify({ error: error.message })}\n` : `${error.message}\n`);
      return 2;
    }
    throw error;
  }
}
