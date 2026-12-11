import { describe, expect, it } from "vitest";
import { extractStaticDependencies as extract } from "../src/app/index.js";

describe("syntax-aware dependency extraction", () => {
  it("accepts compact imports and ignores code inside comments, regexes and strings", () => {
    const source = `
      const slash = '//'; import{x}from './x';
      const example = "import { a } from './ghost'";
      const re = /import 'fake'/;
      // require("comment")
      /* export * from 'unused' */
      export/* comment */{x}from'./y';
      import './side-effect';
    `;
    expect(extract(source).map(d => d.specifier)).toEqual(["./x", "./y", "./side-effect"]);
  });

  it("distinguishes inline types, mixed specifiers and type queries from runtime expressions", () => {
    const deps = extract(`
      import { type A } from 'a';
      export { type B, type C } from 'b';
      import { type D, value } from 'd';
      export { type E, value } from 'e';
      type F = import('f').T;
      type G = typeof import('g');
      typeof import('h');
      export type * from 'i';
      import {} from 'j';
    `);
    expect(deps.filter(d => d.typeOnly).map(d => d.specifier)).toEqual(["a", "b", "f", "g", "i"]);
    expect(deps.filter(d => !d.typeOnly).map(d => d.specifier)).toEqual(["d", "e", "h", "j"]);
  });

  it("handles import-equals once and keeps literal nested loaders only", () => {
    expect(
      extract(`
      import type A = require("types");
      import B = require("value");
      const fn = () => [require("c"), import(\`d\`), require("c"), obj.require("no"), import(path)];
    `),
    ).toEqual([
      { kind: "import-equals", specifier: "types", typeOnly: true },
      { kind: "import-equals", specifier: "value", typeOnly: false },
      { kind: "require", specifier: "c", typeOnly: false },
      { kind: "dynamic", specifier: "d", typeOnly: false },
    ]);
  });

  it.each(["vue", "svelte"])("reads separate scripts in %s, skipping markup and comments", ext => {
    const filename = "Example." + ext;
    expect(extract("<p>require('ghost')</p>", filename)).toEqual([]);
    expect(
      extract(
        `
      <!-- <script>import 'comment'</script> -->
      <script>import 'one'</script>
      <script>const broken = (</script>
      <script setup lang="ts" generic="T extends Array<string>">import 'two'</script>
    `,
        filename,
      ).map(d => d.specifier),
    ).toEqual(["one", "two"]);
  });

  it("reads TSX and ignores JSX text", () => {
    expect(extract("const view = <div>require('fake'){import('real')}</div>", "page.tsx")).toEqual([
      { kind: "dynamic", specifier: "real", typeOnly: false },
    ]);
  });
});
