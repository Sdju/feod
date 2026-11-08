import type { ProjectInfo, Severity, WorkspaceInfo } from "./types.js";

const MARK = { error: "x", warn: "!", info: "-" } as const;

/** Compact human-readable report in FEOD terms: roots, layers, modules, drift. */
export function renderText(info: ProjectInfo): string {
  const out: string[] = [];
  out.push(`FEOD project: ${info.rootDir}`);
  out.push(`config:  ${info.configSource ?? "defaults (no feod config)"}`);
  if (info.profile) {
    const values = Object.entries(info.profile.values)
      .map(([key, value]) => `${key}=${value}`)
      .join(", ");
    out.push(`profile: ${info.profile.path}${values ? ` (${values})` : ""}`);
  } else {
    out.push("profile: none");
  }
  const workspaceRoot = !info.configSource && Boolean(info.workspace?.projects.length);
  if (!workspaceRoot) {
    for (const root of info.roots) {
      out.push(
        "",
        `root ${root.root}  (alias ${root.aliasPrefix} -> ${root.aliasRoot})${root.exists ? "" : "  MISSING"}`,
      );
      for (const layer of root.layers) {
        const role = layer.role && layer.role !== layer.name ? ` [${layer.role}]` : "";
        const imports = layer.imports.length ? `  imports: ${layer.imports.join(", ")}` : "  imports: none";
        out.push(`  ${layer.exists ? "+" : " "} ${layer.name}${role}  ${layer.dir}/${imports}`);
      }
      if (root.modules.length) {
        out.push(`  modules (${root.modules.length}):`);
        for (const module of root.modules) {
          const notes = [
            module.kind === "file" ? "single-file" : module.entry ? module.entry : "NO ENTRY",
            module.transit ? "transit" : "",
            module.submodules.length ? `submodules: ${module.submodules.join(", ")}` : "",
            module.hasPages ? "pages" : "",
          ].filter(Boolean);
          out.push(`    ${module.name}  ${notes.join("  ")}`);
        }
      }
    }
  }
  if (info.workspace?.projects.length) {
    const count = info.workspace.projects.length;
    out.push("", `workspace (${count} FEOD project${count === 1 ? "" : "s"}):`);
    for (const project of info.workspace.projects)
      out.push(`  ${project.path}  ${project.configSource ?? "config missing"}`);
    out.push("  hint: run `feod info --workspaces` or `feod info --root <dir>`");
  }
  const shown = info.findings;
  if (shown.length) {
    out.push("", "findings:");
    for (const finding of shown) out.push(`  ${MARK[finding.severity]} ${finding.code}: ${finding.message}`);
  } else {
    out.push("", "findings: none");
  }
  return `${out.join("\n")}\n`;
}

/** Compact `info --workspaces` report: one line per project plus config errors. */
export function renderWorkspaceText(workspace: WorkspaceInfo): string {
  const out = [`FEOD workspace: ${workspace.rootDir}`];
  if (!workspace.projects.length) {
    out.push("", "no FEOD projects found");
    return `${out.join("\n")}\n`;
  }
  out.push("", `${workspace.projects.length} FEOD project${workspace.projects.length === 1 ? "" : "s"}:`);
  for (const project of workspace.projects) {
    if (project.error) {
      out.push(`  ${project.path}  CONFIG ERROR`);
      out.push(`    ${project.error}`);
      continue;
    }
    const info = project.info!;
    const counts = { error: 0, warn: 0, info: 0 } satisfies Record<Severity, number>;
    for (const finding of info.findings) counts[finding.severity]++;
    const summary =
      (["error", "warn", "info"] as const)
        .filter(severity => counts[severity])
        .map(severity => `${counts[severity]} ${severity}`)
        .join(", ") || "clean";
    out.push(`  ${project.path}  ${info.configSource ?? "defaults"}  ${summary}`);
  }
  return `${out.join("\n")}\n`;
}
