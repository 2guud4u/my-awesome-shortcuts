import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { DEFAULT_INSTRUCTION, PromptItem, buildPrompt, fenceFor } from "../prompt";

const item = (overrides: Partial<PromptItem> = {}): PromptItem => ({
  path: "src/app.ts",
  languageId: "typescript",
  startLine: 10,
  endLine: 12,
  kindId: "bug",
  note: "off by one",
  code: "for (let i = 0; i <= n; i++) {}",
  ...overrides,
});

describe("fenceFor", () => {
  it("uses a triple backtick for normal code", () => {
    assert.equal(fenceFor("const x = 1;"), "```");
  });

  it("outgrows any backtick run inside the code", () => {
    assert.equal(fenceFor("const md = `````;"), "``````");
  });
});

describe("buildPrompt", () => {
  it("falls back to the default instruction when none is given", () => {
    assert.ok(buildPrompt([item()], "   ").startsWith(DEFAULT_INSTRUCTION));
  });

  it("uses a custom instruction when given", () => {
    assert.ok(buildPrompt([item()], "Fix it all").startsWith("Fix it all"));
  });

  it("renders kind, location, note and a language-tagged fence", () => {
    const prompt = buildPrompt([item()]);
    assert.match(prompt, /### 1\. \[Bug\] `src\/app\.ts:L10-L12`/);
    assert.match(prompt, /\*\*Note:\*\* off by one/);
    assert.match(prompt, /```typescript\nfor \(let i = 0; i <= n; i\+\+\) \{\}\n```/);
  });

  it("uses a single line label for one-line markup", () => {
    assert.match(buildPrompt([item({ startLine: 4, endLine: 4 })]), /:L4`/);
  });

  it("omits the note line when the note is blank", () => {
    assert.doesNotMatch(buildPrompt([item({ note: "  " })]), /Note:/);
  });

  it("sorts by path then line and pluralises the count", () => {
    const prompt = buildPrompt([
      item({ path: "b.ts", startLine: 1, endLine: 1 }),
      item({ path: "a.ts", startLine: 9, endLine: 9 }),
      item({ path: "a.ts", startLine: 2, endLine: 2 }),
    ]);
    assert.match(prompt, /3 spots/);
    const order = [...prompt.matchAll(/`(\w\.ts:L\d+)`/g)].map((m) => m[1]);
    assert.deepEqual(order, ["a.ts:L2", "a.ts:L9", "b.ts:L1"]);
  });
});
