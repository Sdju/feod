export { default, rules } from "@o-feod/eslint-structure-plugin";
export {
  loadFeodConfig,
  FeodConfigError,
  largeFilesRows,
  renderLargeFilesMarkdown,
  analyzeCommonCoupling,
  checkLargeFileBlocks,
  parseVueBlocks,
  analyzeProject,
  analyzeRoot,
  renderAnalyzeText,
  mapProject,
  renderMapText,
  buildProjectDag,
  generateProjectDag,
  renderDagMermaid,
  renderDagDot,
  renderDagText,
  EntityQueryError,
  inspectEntity,
  renderEntityText,
  buildModuleGraph,
  buildFileGraph,
  buildInventory,
} from "@o-feod/eslint-structure-plugin";
export type {
  AnalyzeOptions,
  ProjectReport,
  RootReport,
  MapOptions,
  ProjectBrief,
  DagEdge,
  DagNode,
  DagOptions,
  ProjectDag,
  RootDag,
  EntityConnection,
  EntityDirection,
  EntityInspection,
  EntityKind,
  EntityQueryOptions,
  EntityRef,
  EntityRelationKind,
  ModuleEntityDetails,
} from "@o-feod/analyzer";
export type { LargeFileRow, LargeFilesMarkdownOptions, LargeFileBlockFinding } from "@o-feod/eslint-structure-plugin";
export type {
  CommonCouplingAnalysis,
  CommonCouplingComponent,
  CommonCouplingEdge,
  CommonCouplingNode,
  CommonCouplingOptions,
  CommonCouplingPolicy,
} from "@o-feod/eslint-structure-plugin";
export type {
  LargeFileBlock,
  LargeFileCounter,
  LargeFileEntry,
  LargeFileMeasure,
  LargeFilesPolicy,
} from "@o-feod/eslint-structure-plugin";
export type {
  FeodConfig,
  FeodRootConfig,
  ConfigOptions,
  LoadedFeodConfig,
  NormalizedFeodConfig,
  NormalizedRootConfig,
} from "@o-feod/eslint-structure-plugin";

export type { SubmodulePolicy } from "@o-feod/eslint-structure-plugin";

export type { ImportPolicy } from "@o-feod/eslint-structure-plugin";

export type {
  ConfineEntry,
  ConfinePolicy,
  GlobalFilesPolicy,
  ModuleNamesPolicy,
  ModulePolicy,
} from "@o-feod/eslint-structure-plugin";
