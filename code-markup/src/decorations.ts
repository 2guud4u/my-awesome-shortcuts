/** Paints markup into visible editors: a tinted highlight plus the note pinned at end of line. */
import * as vscode from "vscode";
import { toRange } from "./adapters";
import { KINDS, kindById } from "./kinds";
import { Annotation, AnnotationStore } from "./store";

const MAX_INLINE_NOTE = 80;

const truncate = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/** Builds a `command:` link that passes `annotationId` as the single argument. */
const commandLink = (label: string, command: string, annotationId: string): string =>
  `[${label}](command:${command}?${encodeURIComponent(JSON.stringify([annotationId]))})`;

function hoverFor(annotation: Annotation): vscode.MarkdownString {
  const kind = kindById(annotation.kindId);
  const hover = new vscode.MarkdownString(`$(${kind.codicon}) **${kind.label}**\n\n`, true);
  hover.appendText(annotation.note || "(no note)");
  hover.appendMarkdown(
    `\n\n${commandLink("$(edit) Edit", "codeMarkup.edit", annotation.id)}` +
      ` &nbsp; ${commandLink("$(trash) Remove", "codeMarkup.remove", annotation.id)}`,
  );
  hover.isTrusted = { enabledCommands: ["codeMarkup.edit", "codeMarkup.remove"] };
  return hover;
}

export class DecorationManager implements vscode.Disposable {
  private readonly highlightTypes = new Map(
    KINDS.map((kind) => [
      kind.id,
      vscode.window.createTextEditorDecorationType({
        backgroundColor: kind.background,
        borderColor: kind.accent,
        borderStyle: "none none solid none",
        borderWidth: "1px",
        overviewRulerColor: kind.accent,
        overviewRulerLane: vscode.OverviewRulerLane.Right,
        rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed,
      }),
    ]),
  );

  private readonly noteType = vscode.window.createTextEditorDecorationType({
    after: {
      color: new vscode.ThemeColor("editorCodeLens.foreground"),
      fontStyle: "italic",
      margin: "0 0 0 2em",
    },
  });

  private readonly subscriptions: vscode.Disposable[];

  constructor(private readonly store: AnnotationStore) {
    this.subscriptions = [
      store.onDidChange(() => this.refreshAll()),
      vscode.window.onDidChangeVisibleTextEditors(() => this.refreshAll()),
    ];
    this.refreshAll();
  }

  refreshAll(): void {
    vscode.window.visibleTextEditors.forEach((editor) => this.refresh(editor));
  }

  private refresh(editor: vscode.TextEditor): void {
    const annotations = this.store.forUri(editor.document.uri);

    for (const [kindId, type] of this.highlightTypes) {
      const ranges = annotations
        .filter((annotation) => annotation.kindId === kindId)
        .map((annotation) => ({ range: toRange(annotation.span), hoverMessage: hoverFor(annotation) }));
      editor.setDecorations(type, ranges);
    }

    editor.setDecorations(
      this.noteType,
      annotations.map((annotation) => this.noteDecoration(editor.document, annotation)),
    );
  }

  private noteDecoration(document: vscode.TextDocument, annotation: Annotation): vscode.DecorationOptions {
    const kind = kindById(annotation.kindId);
    const line = Math.min(annotation.span.end.line, document.lineCount - 1);
    const endOfLine = document.lineAt(line).range.end;
    const text = annotation.note ? `${kind.label}: ${annotation.note}` : kind.label;
    return {
      range: new vscode.Range(endOfLine, endOfLine),
      renderOptions: { after: { contentText: truncate(text, MAX_INLINE_NOTE) } },
    };
  }

  dispose(): void {
    this.subscriptions.forEach((subscription) => subscription.dispose());
    this.highlightTypes.forEach((type) => type.dispose());
    this.noteType.dispose();
  }
}
