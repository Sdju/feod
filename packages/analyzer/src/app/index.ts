export { extractStaticDependencies } from "../modules/ExtractImports/index.js";
export type { DependencyKind, ExtractedDependency } from "../modules/ExtractImports/index.js";

export { getLayers, getLayerDirs, getLayerAliases, layerForFile } from "../modules/Layers/index.js";
export type { Layer, LayerAliases, LayerDirs, LayerSet } from "../modules/Layers/index.js";

export {
  getModuleContext,
  moduleAccess,
  formatModuleName,
  isPublicEntryImport,
  isPublicModuleImport,
} from "../modules/Modules/index.js";
export type { ModuleContext } from "../modules/Modules/index.js";

export { resolveImportOffline, resolveExistingPath, isMissingLocalImport } from "../modules/Resolve/index.js";
export type { ResolveOptions, ResolveResult } from "../modules/Resolve/index.js";

export { buildInventory, getInventory, clearInventoryState } from "../modules/Inventory/index.js";
export type { InventoryModule, InventoryOptions, RootInventory } from "../modules/Inventory/index.js";

export {
  buildModuleGraph,
  buildFileGraph,
  getModuleGraph,
  getFileGraph,
  clearGraphState,
  listDependencies,
} from "../modules/Graph/index.js";
export type {
  DependencyRecord,
  FileGraph,
  GraphCycle,
  GraphOptions,
  ModuleCycle,
  ModuleGraph,
} from "../modules/Graph/index.js";

export { analyzeProject, analyzeRoot, renderAnalyzeText } from "../modules/Report/index.js";
export type {
  AnalyzeOptions,
  FileEdge,
  Importer,
  LayerEdge,
  ModuleEdge,
  ModuleReport,
  ProjectReport,
  RootReport,
} from "../modules/Report/index.js";

export {
  buildRootDag,
  buildProjectDag,
  generateProjectDag,
  renderDagMermaid,
  renderDagDot,
  renderDagText,
} from "../modules/Dag/index.js";
export type { DagEdge, DagNode, DagOptions, ProjectDag, RootDag } from "../modules/Dag/index.js";

export { readProfile, profileLayers, PROFILE_FILE } from "../modules/Profile/index.js";
export type { ProfileInfo } from "../modules/Profile/index.js";

export { mapProject, renderMapText, collectMapFindings } from "../modules/Briefing/index.js";
export type {
  BriefSummary,
  Finding,
  ImporterLayers,
  LayerBrief,
  MapOptions,
  ModuleBrief,
  ProjectBrief,
  RootBrief,
} from "../modules/Briefing/index.js";

export { createIgnoreMatcher } from "../common/ignore.js";
export type { IgnorePatterns } from "../common/ignore.js";

export { analyzeCommonCoupling, commonCouplingSchema } from "../modules/CommonCoupling/index.js";
export type {
  CommonCouplingAnalysis,
  CommonCouplingComponent,
  CommonCouplingEdge,
  CommonCouplingNode,
  CommonCouplingOptions,
  CommonCouplingPolicy,
} from "../modules/CommonCoupling/index.js";

export { EntityQueryError, inspectEntity, renderEntityText } from "../modules/Entity/index.js";
export type {
  EntityConnection,
  EntityDirection,
  EntityInspection,
  EntityKind,
  EntityQueryOptions,
  EntityRef,
  EntityRelationKind,
  ModuleEntityDetails,
} from "../modules/Entity/index.js";
