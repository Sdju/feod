export { getLayers, getLayerDirs, getLayerAliases, type Layer } from "@o-feod/analyzer";
export type { LayerAliases, LayerDirs } from "@o-feod/config";

export const layerSetSchema = {
  type: "object",
  minProperties: 1,
  propertyNames: { type: "string", minLength: 1 },
  additionalProperties: {
    type: "object",
    additionalProperties: false,
    required: ["imports"],
    properties: {
      dir: { type: "string", minLength: 1, pattern: "^(?![/\\\\]|[A-Za-z]:)" },
      imports: { type: "array", items: { type: "string", minLength: 1 }, uniqueItems: true },
      role: { enum: ["app", "pages", "modules", "common", "global"] },
    },
  },
};
