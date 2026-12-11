import { parse } from "@babel/parser";
import type { Node } from "@babel/types";

export type DependencyKind = "import" | "export" | "dynamic" | "require" | "import-equals" | "ts-import-type";

export type ExtractedDependency = {
  specifier: string;
  typeOnly: boolean;
  kind: DependencyKind;
};

function scripts(source: string, filename: string) {
  if (!/\.(vue|svelte)$/.test(filename)) return [source];
  const blocks: string[] = [];
  const tags = /<!--[\s\S]*?-->|<script\b(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/script\s*>/gi;
  for (const match of source.matchAll(tags)) {
    if (match[1]) blocks.push(match[1]);
  }
  return blocks;
}

function parseScript(source: string, filename: string) {
  const jsx = /\.[jt]sx$/.test(filename);
  for (const useJsx of [jsx, !jsx]) {
    try {
      return parse(source, {
        sourceType: "unambiguous",
        errorRecovery: true,
        createImportExpressions: true,
        attachComment: false,
        plugins: ["typescript", "decorators-legacy", "deprecatedImportAssert", ...(useJsx ? ["jsx" as const] : [])],
      }).program;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  // An incomplete script should not abort a project scan or hide another script block.
  return undefined;
}

function literal(node: Node | undefined) {
  if (node?.type === "StringLiteral") return node.value;
  if (node?.type === "TemplateLiteral" && !node.expressions.length) return node.quasis[0]?.value.cooked;
}

function dependency(node: Node): ExtractedDependency | undefined {
  switch (node.type) {
    case "ImportDeclaration":
      return {
        specifier: node.source.value,
        kind: "import",
        typeOnly:
          node.importKind === "type" ||
          (node.specifiers.length > 0 &&
            node.specifiers.every(item => item.type === "ImportSpecifier" && item.importKind === "type")),
      };
    case "ExportAllDeclaration":
    case "ExportNamedDeclaration":
      if (!node.source) return;
      return {
        specifier: node.source.value,
        kind: "export",
        typeOnly:
          node.exportKind === "type" ||
          (node.type === "ExportNamedDeclaration" &&
            node.specifiers.length > 0 &&
            node.specifiers.every(item => item.type === "ExportSpecifier" && item.exportKind === "type")),
      };
    case "TSImportEqualsDeclaration":
      if (node.moduleReference.type === "TSExternalModuleReference") {
        return {
          specifier: node.moduleReference.expression.value,
          kind: "import-equals",
          typeOnly: node.importKind === "type",
        };
      }
      return;
    case "TSImportType":
      return { specifier: node.argument.value, kind: "ts-import-type", typeOnly: true };
    case "ImportExpression": {
      const specifier = literal(node.source);
      if (specifier) return { specifier, kind: "dynamic", typeOnly: false };
      return;
    }
    case "CallExpression": {
      if (node.callee.type !== "Identifier" || node.callee.name !== "require") return;
      const specifier = literal(node.arguments[0]);
      if (specifier) return { specifier, kind: "require", typeOnly: false };
    }
  }
}

function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";
}

/** Collect literal dependencies in source order, including nested expressions and TS types. */
export function extractStaticDependencies(source: string, filename = ""): ExtractedDependency[] {
  const out: ExtractedDependency[] = [];
  const seen = new Set<string>();
  function visit(node: Node) {
    const item = dependency(node);
    if (item) {
      const key = `${item.kind}\0${item.typeOnly}\0${item.specifier}`;
      if (!seen.has(key)) out.push(item);
      seen.add(key);
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (const child of value) if (isNode(child)) visit(child);
      } else if (isNode(value)) visit(value);
    }
  }
  for (const script of scripts(source, filename)) {
    if (!/import|export|require/.test(script)) continue;
    const program = parseScript(script, filename);
    if (program) visit(program);
  }
  return out;
}
