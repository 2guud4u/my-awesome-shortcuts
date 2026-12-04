/** "Code Markup" explorer view: files at the top level, their markup underneath. */
import * as vscode from "vscode";
import { kindById } from "./kinds";
import { Annotation, AnnotationStore } from "./store";

export type MarkupNode =
  | { readonly type: "file"; readonly uri: vscode.Uri }
  | { readonly type: "annotation"; readonly annotation: Annotation };

export class MarkupTreeProvider implements vscode.TreeDataProvider<MarkupNode> {
  readonly onDidChangeTreeData: vscode.Event<void>;

  constructor(private readonly store: AnnotationStore) {
    this.onDidChangeTreeData = store.onDidChange;
  }

  getChildren(node?: MarkupNode): MarkupNode[] {
    if (!node) {
      const uris = [...new Set(this.store.all().map((annotation) => annotation.uri))];
      return uris.map((uri) => ({ type: "file", uri: vscode.Uri.parse(uri) }));
    }
    if (node.type === "file") {
      return this.store
        .forUri(node.uri)
        .sort((a, b) => a.span.start.line - b.span.start.line)
        .map((annotation) => ({ type: "annotation", annotation }));
    }
    return [];
  }

  getTreeItem(node: MarkupNode): vscode.TreeItem {
    return node.type === "file" ? this.fileItem(node.uri) : this.annotationItem(node.annotation);
  }

  private fileItem(uri: vscode.Uri): vscode.TreeItem {
    const item = new vscode.TreeItem(uri, vscode.TreeItemCollapsibleState.Expanded);
    item.id = uri.toString();
    item.description = vscode.workspace.asRelativePath(uri, false);
    return item;
  }

  private annotationItem(annotation: Annotation): vscode.TreeItem {
    const kind = kindById(annotation.kindId);
    const item = new vscode.TreeItem(annotation.note || kind.label);
    item.id = annotation.id;
    item.iconPath = new vscode.ThemeIcon(kind.codicon);
    item.description = `L${annotation.span.start.line + 1}`;
    item.tooltip = `${kind.label}: ${annotation.note || "(no note)"}`;
    item.contextValue = "annotation";
    item.command = { command: "codeMarkup.reveal", title: "Reveal", arguments: [annotation] };
    return item;
  }
}
