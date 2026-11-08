import { join, relative, resolve } from "node:path";

import { FeodConfigError, feodConfigSource, hasFeodConfig, loadFeodConfig } from "@o-feod/config";

import { collectFindings } from "./findings.js";
import { readProfile } from "./profile.js";
import { scanRoot } from "./scan.js";
import type { ProjectInfo, WorkspaceInfo, WorkspaceProject } from "./types.js";
import { discoverWorkspaceProjects } from "./workspace.js";

export { renderText, renderWorkspaceText } from "./render.js";
export { discoverWorkspaceProjects } from "./workspace.js";
export type * from "./types.js";
export { FeodConfigError };

export type CollectOptions = {
  /** Set to false when collecting a project inside a workspace to avoid a nested scan. */
  workspace?: boolean;
};

/** Everything FEOD knows about a project: config, profile, disk layout and the drift between them. */
export function collectProjectInfo(rootDir: string, options: CollectOptions = {}): ProjectInfo {
  const loaded = loadFeodConfig({ rootDir });
  const configSource = loaded.filepath ? relative(loaded.rootDir, loaded.filepath).replace(/\\/g, "/") : null;
  const configLabel = configSource === "package.json" ? "package.json#feod" : configSource;
  const profile = readProfile(loaded.rootDir);
  const roots = Object.entries(loaded.config.roots).map(([root, config]) => scanRoot(loaded.rootDir, root, config));
  const workspace =
    options.workspace === false || configLabel !== null ? [] : discoverWorkspaceProjects(loaded.rootDir);
  return {
    rootDir: loaded.rootDir,
    configSource: configLabel,
    profile,
    roots,
    ...(workspace.length ? { workspace: { projects: workspace } } : {}),
    findings: collectFindings(loaded.rootDir, roots, profile, configLabel, workspace),
  };
}

/** All FEOD projects declared by the workspace; the root itself is included when it has a config. */
export function collectWorkspaceInfo(rootDir: string): WorkspaceInfo {
  const dir = resolve(rootDir);
  const projects: WorkspaceProject[] = discoverWorkspaceProjects(dir);
  if (hasFeodConfig(dir) && !projects.some(project => project.path === "."))
    projects.unshift({ path: ".", configSource: feodConfigSource(dir) });
  return {
    rootDir: dir,
    projects: projects.map(project => {
      const projectDir = project.path === "." ? dir : join(dir, project.path);
      try {
        return { path: project.path, info: collectProjectInfo(projectDir, { workspace: false }) };
      } catch (error) {
        if (error instanceof FeodConfigError) return { path: project.path, error: error.message };
        throw error;
      }
    }),
  };
}
