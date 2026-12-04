/** Entry point: wires the store, decorations, tree view and commands together. */
import * as vscode from "vscode";
import { toPos, toRange, toSpan, toTextEdit } from "./adapters";
import { DecorationManager } from "./decorations";
import { Target, collectPromptItems, deliver, pickTarget, targetFromArgs } from "./delivery";
import { KINDS, kindById } from "./kinds";
import { buildPrompt } from "./prompt";
import { Annotation, AnnotationStore } from "./store";
import { MarkupNode, MarkupTreeProvider } from "./tree";

export function activate(context: vscode.ExtensionContext): void {
  const store = new AnnotationStore(context.workspaceState);

  const commands: Record<string, (...args: never[]) => unknown> = {
    "codeMarkup.addNote": () => addNote(store),
    "codeMarkup.removeAtCursor": () => removeAtCursor(store),
    "codeMarkup.clearAll": () => clearAll(store),
    "codeMarkup.send": (args?: unknown) => send(store, targetFromArgs(args)),
    "codeMarkup.copy": () => send(store, "clipboard"),
    "codeMarkup.reveal": (annotation: Annotation) => reveal(annotation),
    "codeMarkup.edit": (target?: unknown) => editMarkup(store, target),
    "codeMarkup.remove": (target?: unknown) => {
      const annotation = resolveTarget(store, target);
      if (annotation) {
        store.remove(annotation.id);
      }
    },
  };

  context.subscriptions.push(
    store,
    store.onDidChange(() => syncHasMarkupContext(store)),
    new DecorationManager(store),
    vscode.window.registerTreeDataProvider("codeMarkup.annotations", new MarkupTreeProvider(store)),
    vscode.workspace.onDidChangeTextDocument((event) =>
      store.applyEdits(event.document.uri, event.contentChanges.map(toTextEdit)),
    ),
    ...Object.entries(commands).map(([id, handler]) => vscode.commands.registerCommand(id, handler)),
  );
  syncHasMarkupContext(store);
}

export function deactivate(): void {}

/** Lets keybindings (e.g. Cmd+Shift+M) take over only while there is markup to send. */
function syncHasMarkupContext(store: AnnotationStore): void {
  void vscode.commands.executeCommand("setContext", "codeMarkup.hasMarkup", store.all().length > 0);
}

/**
 * Commands get a tree node (Code Markup view), a raw id (hover links), or something else entirely
 * (the editor context menu passes the document URI). Anything unrecognised resolves to `undefined`.
 */
function resolveTarget(store: AnnotationStore, target: unknown): Annotation | undefined {
  if (typeof target === "string") {
    return store.get(target);
  }
  const node = target as Partial<MarkupNode> | undefined;
  return node?.type === "annotation" && "annotation" in node ? node.annotation : undefined;
}

interface MarkupDetails {
  readonly kindId: string;
  readonly note: string;
}

/** Asks for a tag and a note. Shared by "add" and "edit"; `current` pre-fills the dialogs. */
async function promptForMarkup(current?: MarkupDetails): Promise<MarkupDetails | undefined> {
  const currentFirst = [...KINDS].sort((a, b) => Number(b.id === current?.kindId) - Number(a.id === current?.kindId));
  const kind = await vscode.window.showQuickPick(
    currentFirst.map((k) => ({
      label: `$(${k.codicon}) ${k.label}`,
      description: k.id === current?.kindId ? "(current)" : k.description,
      id: k.id,
    })),
    { title: current ? "Change the markup kind?" : "What kind of markup?" },
  );
  if (!kind) {
    return undefined;
  }

  const note = await vscode.window.showInputBox({
    title: "Markup note",
    prompt: "What should the LLM know or do about this code?",
    placeHolder: "e.g. this loop is O(n^2), make it linear",
    value: current?.note,
    ignoreFocusOut: true,
  });
  return note === undefined ? undefined : { kindId: kind.id, note: note.trim() };
}

async function addNote(store: AnnotationStore): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  const selections = editor?.selections.filter((selection) => !selection.isEmpty) ?? [];
  if (!editor || selections.length === 0) {
    void vscode.window.showInformationMessage("Select some code first, then mark it up.");
    return;
  }

  const details = await promptForMarkup();
  if (!details) {
    return;
  }

  const uri = editor.document.uri.toString();
  store.add(...selections.map((selection) => ({ uri, span: toSpan(selection), ...details })));
}

/** The markup under the cursor; asks which one if several overlap. */
async function pickAnnotationAtCursor(store: AnnotationStore): Promise<Annotation | undefined> {
  const editor = vscode.window.activeTextEditor;
  const hits = editor ? store.findAt(editor.document.uri, toPos(editor.selection.active)) : [];
  if (hits.length <= 1) {
    return hits[0];
  }
  const choice = await vscode.window.showQuickPick(
    hits.map((annotation) => ({
      label: annotation.note || kindById(annotation.kindId).label,
      description: `L${annotation.span.start.line + 1}`,
      annotation,
    })),
    { title: "Which markup?" },
  );
  return choice?.annotation;
}

async function editMarkup(store: AnnotationStore, target?: unknown): Promise<void> {
  const annotation = resolveTarget(store, target) ?? (await pickAnnotationAtCursor(store));
  if (!annotation) {
    void vscode.window.showInformationMessage("No markup under the cursor to edit.");
    return;
  }
  const details = await promptForMarkup(annotation);
  if (details) {
    store.update(annotation.id, details);
  }
}

function removeAtCursor(store: AnnotationStore): void {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    return;
  }
  const removed = store.removeAt(editor.document.uri, toPos(editor.selection.active));
  if (removed === 0) {
    void vscode.window.showInformationMessage("No markup under the cursor.");
  }
}

async function clearAll(store: AnnotationStore): Promise<void> {
  const count = store.all().length;
  if (count === 0) {
    return;
  }
  const confirm = await vscode.window.showWarningMessage(
    `Clear all ${count} markup item${count === 1 ? "" : "s"}?`,
    { modal: true },
    "Clear",
  );
  if (confirm === "Clear") {
    store.clear();
  }
}

async function send(store: AnnotationStore, forcedTarget?: Target): Promise<void> {
  const items = await collectPromptItems(store.all());
  if (items.length === 0) {
    void vscode.window.showInformationMessage("Nothing to send yet. Select some code and mark it up first.");
    return;
  }

  const configured = vscode.workspace.getConfiguration("codeMarkup").get<string>("target", "ask");
  const target = forcedTarget ?? (await pickTarget(configured));
  if (!target) {
    return;
  }

  const instruction = await vscode.window.showInputBox({
    title: `Sending ${items.length} markup item${items.length === 1 ? "" : "s"}`,
    prompt: "Overall instruction for the LLM (optional, Enter to skip)",
    placeHolder: "e.g. Fix the bugs and explain the refactors",
    ignoreFocusOut: true,
  });
  if (instruction === undefined) {
    return;
  }

  const prompt = buildPrompt(items, instruction);
  // Once asked, the markup has done its job. Clear *before* delivering: the prompt is already built,
  // and a slow or hung chat/terminal command must not leave stale highlights on the page.
  store.clear();
  await deliver(prompt, target);
}

async function reveal(annotation: Annotation): Promise<void> {
  const range = toRange(annotation.span);
  await vscode.window.showTextDocument(vscode.Uri.parse(annotation.uri), { selection: range });
}
