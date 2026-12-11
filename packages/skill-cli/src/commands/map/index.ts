import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { mapProject, renderMapText, type MapOptions, type ProjectBrief } from "@o-feod/analyzer";
import { FeodConfigError, hasFeodConfig } from "@o-feod/config";

import { collectWorkspaceInfo, discoverWorkspaceProjects } from "../../modules/project/index.js";

export const MAP_USAGE =
  "feod map [--root <dir>] [--workspaces] [--json] [--module <name>]   compact project briefing for agents";

type WorkspaceMap = {
  rootDir: string;
  summary: {
    projects: number;
    modules: number;
    moduleEdges: number;
    importers: number;
    deepImports: number;
    moduleCycles: number;
    fileCycles: number;
  };
  projects: { path: string; brief?: ProjectBrief; error?: string }[];
};

function flags(values: { module?: string }): MapOptions {
  return { module: values.module };
}

function emptySummary() {
  return { modules: 0, moduleEdges: 0, importers: 0, deepImports: 0, moduleCycles: 0, fileCycles: 0 };
}

function workspacePayload(
  rootDir: string,
  projects: WorkspaceMap["projects"],
): WorkspaceMap {
  const summary = projects.reduce(
    (acc, project) => {
      const s = project.brief?.summary ?? emptySummary();
      acc.modules += s.modules;
      acc.moduleEdges += s.moduleEdges;
      acc.importers += s.importers;
      acc.deepImports += s.deepImports;
      acc.moduleCycles += s.moduleCycles;
      acc.fileCycles += s.fileCycles;
      return acc;
    },
    { projects: projects.length, ...emptySummary() },
  );
  return { rootDir, summary, projects };
}

function renderWorkspace(workspace: WorkspaceMap): string {
  const out = [`FEOD workspace map: ${workspace.rootDir}`];
  if (!workspace.projects.length) {
    out.push("", "no FEOD projects found");
    return `${out.join("\n")}\n`;
  }
  const s = workspace.summary;
  out.push(
    `summary: ${s.projects} projects, ${s.modules} modules, ${s.moduleEdges} edges, ${s.importers} importers, ${s.deepImports} deep, ${s.moduleCycles} module cycles, ${s.fileCycles} file cycles`,
  );
  for (const project of workspace.projects) {
    out.push("", `${project.path}:`);
    if (project.error) {
      out.push("  CONFIG ERROR");
      out.push(`  ${project.error}`);
      continue;
    }
    const indented = renderMapText(project.brief!)
      .trimEnd()
      .split("\n")
      .map(line => `  ${line}`)
      .join("\n");
    out.push(indented);
  }
  return `${out.join("\n")}\n`;
}

function expandWorkspace(rootDir: string, flag: boolean) {
  return flag || (!hasFeodConfig(rootDir) && discoverWorkspaceProjects(rootDir).length > 0);
}

/** Wires arguments to @o-feod/analyzer mapProject; returns the process exit code. */
export function runMap(argv: string[], write: (text: string) => void = text => process.stdout.write(text)): number {
  const { values } = parseArgs({
    args: argv,
    options: {
      root: { type: "string" },
      json: { type: "boolean", default: false },
      workspaces: { type: "boolean", default: false },
      module: { type: "string" },
    },
    strict: true,
  });
  try {
    const rootDir = resolve(values.root ?? process.cwd());
    const options = flags(values);
    if (expandWorkspace(rootDir, values.workspaces)) {
      const workspace = collectWorkspaceInfo(rootDir);
      const payload = workspacePayload(
        workspace.rootDir,
        workspace.projects.map(project => {
          if (project.error) return { path: project.path, error: project.error };
          const projectDir = project.path === "." ? workspace.rootDir : join(workspace.rootDir, project.path);
          try {
            return { path: project.path, brief: mapProject(projectDir, options) };
          } catch (error) {
            if (error instanceof FeodConfigError) return { path: project.path, error: error.message };
            throw error;
          }
        }),
      );
      write(values.json ? `${JSON.stringify(payload, null, 2)}\n` : renderWorkspace(payload));
      if (!payload.projects.length) return 1;
      if (payload.projects.some(project => project.error)) return 2;
      if (payload.projects.some(project => project.brief?.findings.some(finding => finding.severity === "error")))
        return 1;
      return 0;
    }
    const brief = mapProject(rootDir, options);
    write(values.json ? `${JSON.stringify(brief, null, 2)}\n` : renderMapText(brief));
    return brief.findings.some(finding => finding.severity === "error") ? 1 : 0;
  } catch (error) {
    if (error instanceof FeodConfigError) {
      write(values.json ? `${JSON.stringify({ error: error.message })}\n` : `${error.message}\n`);
      return 2;
    }
    throw error;
  }
}
