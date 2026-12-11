import { expect, it } from "vitest";
import { cyclesFromEdges } from "../src/modules/Graph/cycles.js";

it("returns real routes even when the first branch enters a smaller cycle", () => {
  const edges = new Map([
    ["a", new Set(["b"])],
    ["b", new Set(["c", "d"])],
    ["c", new Set(["b"])],
    ["d", new Set(["a", "e"])],
    ["e", new Set(["f"])],
    ["f", new Set(["e"])],
  ]);
  expect(cyclesFromEdges(edges).map(c => c.nodes)).toEqual([
    ["a", "b", "d", "a"],
    ["e", "f", "e"],
  ]);
});

it("handles deep chains with and without a return edge", () => {
  const edges = new Map<string, Set<string>>();
  for (let i = 0; i < 20000; i++) edges.set(String(i), new Set([String(i + 1)]));
  expect(cyclesFromEdges(edges)).toEqual([]);
  edges.set("20000", new Set(["0"]));
  const [cycle] = cyclesFromEdges(edges);
  expect(cycle.nodes).toHaveLength(20002);
  expect(cycle.nodes.at(-1)).toBe("0");
});
