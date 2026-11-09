export {
  buildInventory,
  getInventory,
  type InventoryModule,
  type InventoryOptions,
  type RootInventory,
} from "@o-feod/analyzer";
import { clearInventoryState as clearAnalyzerInventory } from "@o-feod/analyzer";

const reported = new Set<string>();

/** Deduplicate inventory diagnostics that attach to an arbitrary linted file. */
export function reportInventoryOnce(key: string, report: () => void) {
  if (reported.has(key)) return;
  reported.add(key);
  report();
}

/** Test helper: drop run-scoped inventory and report dedupe state. */
export function clearInventoryState() {
  clearAnalyzerInventory();
  reported.clear();
}
