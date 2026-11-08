import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Linter, RuleTester } from "eslint";

import rule from "../src/rules/consistent-import-paths";
import { createConfig, type FeodConfig } from "../src/app/index";

const RuleTesterWithVitest = RuleTester as typeof RuleTester & {
  describe: typeof describe;
  it: typeof it;
  itOnly: typeof it.only;
};
RuleTesterWithVitest.describe = describe;
RuleTesterWithVitest.it = it;
RuleTesterWithVitest.itOnly = it.only;

const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "feod-import-paths-"));
const files = [
  "src/app/main.ts",
  "src/common/check.ts",
  "src/common/utils/math.ts",
  "src/modules/Orders/smth.ts",
  "src/modules/Orders/another.ts",
  "src/modules/Orders/index.ts",
  "src/modules/Orders/modules/Checkout/index.ts",
  "src/modules/Users/index.ts",
  "src/modules/game/index.ts",
  "src/modules/game/world/index.ts",
  "src/modules/game/world/internal.ts",
  "core/modules/Users/index.ts",
];
for (const filename of files) {
  const target = path.join(rootDir, filename);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, "export const value = true;\n");
}
afterAll(() => fs.rmSync(rootDir, { recursive: true, force: true }));

const tester = new RuleTester({ languageOptions: { ecmaVersion: 2020, sourceType: "module" } });
const filename = (name: string) => path.join(rootDir, name);
const options = [{ rootDir }];

tester.run("consistent-import-paths", rule, {
  valid: [
    { filename: filename("src/modules/Orders/smth.ts"), code: "import './another';", options },
    { filename: filename("src/common/check.ts"), code: "import './utils/math';", options },
    { filename: filename("src/common/utils/math.ts"), code: "import '../check';", options },
    { filename: filename("src/modules/Orders/index.ts"), code: "import '@modules/Users';", options },
    { filename: filename("src/modules/Orders/index.ts"), code: "import '@/modules/Users';", options },
    { filename: filename("src/app/main.ts"), code: "import '@common/utils/math';", options },
    { filename: filename("src/app/main.ts"), code: "import 'src/common/utils/math';", options },
    { filename: filename("src/app/main.ts"), code: "import 'react';", options },
    { filename: filename("src/app/main.ts"), code: "import './missing';", options },
    {
      filename: filename("src/modules/game/world/internal.ts"),
      code: "import './index';",
      options: [{ rootDir, transitModules: ["game"] }],
    },
  ],
  invalid: [
    {
      filename: filename("src/modules/Orders/smth.ts"),
      code: "import '@modules/Orders/another';",
      output: "import './another';",
      options,
      errors: [{ messageId: "relativeImport" }],
    },
    {
      filename: filename("src/modules/Orders/smth.ts"),
      code: 'import "@/modules/Orders/another.js?raw#hash";',
      output: 'import "./another.js?raw#hash";',
      options,
      errors: [{ messageId: "relativeImport" }],
    },
    {
      filename: filename("src/modules/Orders/smth.ts"),
      code: "import '../Users';",
      output: "import '@modules/Users';",
      options,
      errors: [{ messageId: "absoluteImport" }],
    },
    {
      filename: filename("src/modules/Orders/smth.ts"),
      code: "export * from '../Users/index';",
      output: "export * from '@modules/Users/index';",
      options,
      errors: [{ messageId: "absoluteImport" }],
    },
    {
      filename: filename("src/app/main.ts"),
      code: "require('../common/utils/math');",
      output: "require('@common/utils/math');",
      options,
      errors: [{ messageId: "absoluteImport" }],
    },
    {
      filename: filename("src/common/check.ts"),
      code: "void import(`@common/utils/math`);",
      output: "void import(`./utils/math`);",
      options,
      errors: [{ messageId: "relativeImport" }],
    },
    {
      filename: filename("src/modules/Orders/index.ts"),
      code: "import './modules/Checkout/index';",
      output: "import '@modules/Orders/modules/Checkout/index';",
      options,
      errors: [{ messageId: "absoluteImport" }],
    },
    {
      filename: filename("src/modules/game/world/internal.ts"),
      code: "import '../index';",
      output: "import '@modules/game/index';",
      options: [{ rootDir, transitModules: ["game"] }],
      errors: [{ messageId: "absoluteImport" }],
    },
    {
      filename: filename("src/modules/Orders/smth.ts"),
      code: `import '${filename("src/modules/Orders/another.ts")}';`,
      output: "import './another.ts';",
      options,
      errors: [{ messageId: "relativeImport" }],
    },
  ],
});

describe("consistent-import-paths project configuration", () => {
  it("is opt-in and fixes cross-root imports through the source root aliases", () => {
    const config: FeodConfig = {
      rootDefault: { imports: { paths: "respectful" }, layerAliases: { "@core": "core/modules" } },
      roots: { src: { dependencies: ["core"] }, core: {} },
    };
    const linter = new Linter({ cwd: rootDir });
    const input = "import '../../core/modules/Users';\n";
    const filename = path.join(rootDir, "src/app/main.ts");
    const configured = { ...createConfig(config, { rootDir }), files: ["**/*.ts"] };
    expect(linter.verify(input, [configured], { filename })).toEqual([
      expect.objectContaining({ ruleId: "feod-structure/consistent-import-paths", messageId: "absoluteImport" }),
    ]);
    const fixed = linter.verifyAndFix(input, [configured], { filename });
    expect(fixed.output).toBe("import '@core/Users';\n");
    expect(fixed.messages).toEqual([]);

    const unrestricted = { ...createConfig({}, { rootDir }), files: ["**/*.ts"] };
    expect(linter.verify("import '../modules/Users';", [unrestricted], { filename })).toEqual([]);
  });
});
