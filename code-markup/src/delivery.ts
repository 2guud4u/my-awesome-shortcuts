/** Gathers markup into a prompt and delivers it to the user's LLM of choice. */
import * as vscode from "vscode";
import { toRange } from "./adapters";
import { PromptItem } from "./prompt";
import { Annotation } from "./store";

export type Target = "chat" | "terminal" | "clipboard";

const TARGET_CHOICES: readonly (vscode.QuickPickItem & { target: Target })[] = [
  { target: "chat", label: "$(comment-discussion) Chat panel", description: "Prefill the VS Code chat input" },
  { target: "terminal", label: "$(terminal) Active terminal", description: "Paste into e.g. Code Puppy / Claude Code / aider" },
  { target: "clipboard", label: "$(copy) Clipboard", description: "Paste it wherever you like" },
];

const isTarget = (value: unknown): value is Target => TARGET_CHOICES.some((choice) => choice.target === value);

/**
 * Reads `{ target }` from command args. Keybindings pass it based on focus (terminal / chat);
 * anything else (no args, the editor context menu's document URI, ...) yields `undefined`.
 */
export function targetFromArgs(args: unknown): Target | undefined {
  const target = (args as { target?: unknown } | undefined)?.target;
  return isTarget(target) ? target : undefined;
}

export async function pickTarget(configured: string): Promise<Target | undefined> {
  if (isTarget(configured)) {
    return configured;
  }
  const choice = await vscode.window.showQuickPick(TARGET_CHOICES, { title: "Send markup to..." });
  return choice?.target;
}

async function toPromptItem(annotation: Annotation): Promise<PromptItem | undefined> {
  try {
    const uri = vscode.Uri.parse(annotation.uri);
    const document = await vscode.workspace.openTextDocument(uri);
    const range = document.validateRange(toRange(annotation.span));
    // A selection ending at column 0 of the next line really ends on the line before.
    const lastLine = range.end.character === 0 && range.end.line > range.start.line ? range.end.line - 1 : range.end.line;
    return {
      path: vscode.workspace.asRelativePath(uri, false),
      languageId: document.languageId,
      startLine: range.start.line + 1,
      endLine: lastLine + 1,
      kindId: annotation.kindId,
      note: annotation.note,
      code: document.getText(range),
    };
  } catch {
    return undefined; // File was deleted or is unreadable; skip it rather than fail the whole send.
  }
}

/** Reads the *current* code under each markup, so the prompt never contains stale snippets. */
export async function collectPromptItems(annotations: readonly Annotation[]): Promise<PromptItem[]> {
  const items = await Promise.all(annotations.map(toPromptItem));
  return items.filter((item): item is PromptItem => item !== undefined);
}

async function toChat(prompt: string): Promise<boolean> {
  try {
    await vscode.commands.executeCommand("workbench.action.chat.open", { query: prompt, isPartialQuery: true });
    return true;
  } catch {
    return false;
  }
}

/**
 * Pastes through VS Code's own terminal paste so bracketed-paste mode is respected:
 * multi-line prompts land in the TUI's input box instead of submitting line by line.
 * The user's clipboard is restored afterwards.
 */
async function toTerminal(prompt: string): Promise<boolean> {
  const terminal = vscode.window.activeTerminal;
  if (!terminal) {
    return false;
  }
  const previousClipboard = await vscode.env.clipboard.readText();
  await vscode.env.clipboard.writeText(prompt);
  terminal.show();
  await vscode.commands.executeCommand("workbench.action.terminal.paste");
  await vscode.env.clipboard.writeText(previousClipboard);
  return true;
}

export async function deliver(prompt: string, target: Target): Promise<void> {
  const delivered =
    (target === "chat" && (await toChat(prompt))) || (target === "terminal" && (await toTerminal(prompt)));
  if (delivered) {
    return;
  }
  await vscode.env.clipboard.writeText(prompt);
  const message =
    target === "clipboard"
      ? "Markup prompt copied to clipboard."
      : `Couldn't reach the ${target}, so the markup prompt was copied to your clipboard instead.`;
  void vscode.window.showInformationMessage(message);
}
