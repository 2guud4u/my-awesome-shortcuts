"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

function harness({ target = "terminal", terminal = true, fail = false, cancel = false } = {}) {
  const commands = new Map();
  const calls = [];
  let clipboard = "original clipboard";
  const selection = { start: { line: 4, character: 0 }, end: { line: 7, character: 0 } };
  const vscode = {
    window: {
      activeTextEditor: { document: { uri: { fsPath: "/code/file.js" } }, selections: [selection] },
      activeTerminal: terminal ? { show: () => calls.push("show") } : undefined,
      onDidChangeActiveTerminal: () => ({ dispose() {} }),
      showQuickPick: async () => cancel ? undefined : "clipboard",
      showInformationMessage: message => calls.push(message),
      showWarningMessage: message => calls.push(message),
      showErrorMessage: message => calls.push(message),
    },
    workspace: { getConfiguration: () => ({ get: (key, fallback) => key === "target" ? target : fallback }) },
    env: { clipboard: {
      readText: async () => clipboard,
      writeText: async value => { clipboard = value; },
    } },
    commands: {
      registerCommand: (name, fn) => { commands.set(name, fn); return { dispose() {} }; },
      executeCommand: async (name, args) => {
        calls.push({ name, args, clipboard });
        if (fail) throw new Error("Unavailable");
      },
    },
  };
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../src/extension.js"), "utf8"), {
    module, require: name => name === "vscode" ? vscode : require("../src/reference"),
  });
  module.exports.activate({ subscriptions: [] });
  return { calls, commands, vscode, clipboard: () => clipboard };
}

test("terminal paste restores clipboard and never submits", async () => {
  const app = harness();
  await app.commands.get("codeLineReference.send")();
  assert.equal(app.calls[1].name, "workbench.action.terminal.paste");
  assert.equal(app.calls[1].clipboard, "/code/file.js:5-7 ");
  assert.equal(app.clipboard(), "original clipboard");
});

test("chat prefill is partial, not submitted", async () => {
  const app = harness();
  await app.commands.get("codeLineReference.chat")();
  assert.equal(app.calls[0].name, "workbench.action.chat.open");
  assert.equal(app.calls[0].args.isPartialQuery, true);
  assert.equal(app.calls[0].args.query, "/code/file.js:5-7 ");
});

for (const options of [{ terminal: false }, { fail: true }]) {
  test(`terminal fallback: ${JSON.stringify(options)}`, async () => {
    const app = harness(options);
    await app.commands.get("codeLineReference.send")();
    assert.equal(app.clipboard(), "/code/file.js:5-7 ");
    assert.match(app.calls.at(-1), /copied to clipboard/);
  });
}

test("cancel leaves clipboard unchanged", async () => {
  const app = harness({ target: "ask", cancel: true });
  await app.commands.get("codeLineReference.send")();
  assert.equal(app.clipboard(), "original clipboard");
  assert.equal(app.calls.length, 0);
});

test("no editor does not paste", async () => {
  const app = harness();
  app.vscode.window.activeTextEditor = undefined;
  await app.commands.get("codeLineReference.send")();
  assert.equal(app.clipboard(), "original clipboard");
  assert.match(app.calls[0], /saved code file/);
});
