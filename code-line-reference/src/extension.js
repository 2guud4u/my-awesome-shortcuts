"use strict";

const vscode = require("vscode");
const { formatReference } = require("./reference");

const targets = ["terminal", "chat", "clipboard"];

let lastFocusedTerminal = undefined;

function activate(context) {
  for (const [command, target] of Object.entries({
    send: undefined, terminal: "terminal", chat: "chat", copy: "clipboard",
  })) {
    context.subscriptions.push(vscode.commands.registerCommand(
      `codeLineReference.${command}`, () => send(target),
    ));
  }
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTerminal((terminal) => {
      if (terminal) lastFocusedTerminal = terminal;
    }),
  );
}

async function send(target) {
  try {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.isUntitled) {
      void vscode.window.showInformationMessage("Open a saved code file first.");
      return;
    }
    const config = vscode.workspace.getConfiguration("codeLineReference", editor.document.uri);
    const filePath = config.get("pathStyle", "absolute") === "relative"
      ? vscode.workspace.asRelativePath(editor.document.uri, true)
      : editor.document.uri.fsPath;
    // Capture the source before a picker or destination takes focus.
    const reference = editor.selections.map(selection => formatReference(filePath, selection)).join("");
    target = target || config.get("target", "terminal");
    if (!targets.includes(target)) {
      target = await vscode.window.showQuickPick(targets, { title: "Send code reference to…" });
    }
    if (!target) return;

    try {
      if (target === "terminal") {
        await pasteToTerminal(reference);
        return;
      }
      if (target === "chat") {
        await vscode.commands.executeCommand("workbench.action.chat.open", {
          query: reference, isPartialQuery: true,
        });
        return;
      }
    } catch {
      await vscode.env.clipboard.writeText(reference);
      void vscode.window.showWarningMessage(`Couldn't reach ${target}. Reference copied to clipboard instead.`);
      return;
    }
    await vscode.env.clipboard.writeText(reference);
    void vscode.window.showInformationMessage("Code reference copied.");
  } catch (error) {
    void vscode.window.showErrorMessage(`Couldn't send code reference: ${error.message}`);
  }
}

async function pasteToTerminal(reference) {
  const terminal = vscode.window.activeTerminal || lastFocusedTerminal;
  if (!terminal) throw new Error("No integrated terminal has been opened yet. Open one first, then try again.");
  const previous = await vscode.env.clipboard.readText();
  await vscode.env.clipboard.writeText(reference);
  try {
    terminal.show();
    // Use VS Code's bracketed paste handling; never send Enter or run a shell command.
    await vscode.commands.executeCommand("workbench.action.terminal.paste");
  } finally {
    // Don't overwrite a new clipboard value if the user copied during the paste.
    if (await vscode.env.clipboard.readText() === reference) {
      await vscode.env.clipboard.writeText(previous);
    }
  }
}

module.exports = { activate };
