import { libraryLayers } from "@o-feod/config";

export default {
  layers: libraryLayers,
  modules: { requirePublicEntry: true },
  inventory: { uncovered: true },
  cycles: { modules: true, files: true, types: "include" },
  imports: { unresolved: "forbid", computed: "forbid" },
};
