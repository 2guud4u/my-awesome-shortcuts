/** Single source of truth for markup: holds it, persists it, and keeps it glued to edits. */
import { randomUUID } from "node:crypto";
import * as vscode from "vscode";
import { Pos, Span, TextEdit, spanContains, transformSpan } from "./geometry";

export interface Annotation {
  readonly id: string;
  /** `vscode.Uri.toString()` of the annotated document. */
  readonly uri: string;
  readonly span: Span;
  readonly kindId: string;
  readonly note: string;
}

const STATE_KEY = "codeMarkup.annotations";

export class AnnotationStore implements vscode.Disposable {
  private annotations: readonly Annotation[];
  private readonly changeEmitter = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changeEmitter.event;

  constructor(private readonly memento: vscode.Memento) {
    this.annotations = memento.get<Annotation[]>(STATE_KEY, []);
  }

  all(): readonly Annotation[] {
    return this.annotations;
  }

  forUri(uri: vscode.Uri): Annotation[] {
    const key = uri.toString();
    return this.annotations.filter((annotation) => annotation.uri === key);
  }

  get(id: string): Annotation | undefined {
    return this.annotations.find((annotation) => annotation.id === id);
  }

  /** Every markup in `uri` whose span covers `pos`. */
  findAt(uri: vscode.Uri, pos: Pos): Annotation[] {
    return this.forUri(uri).filter((annotation) => spanContains(annotation.span, pos));
  }

  add(...drafts: Omit<Annotation, "id">[]): void {
    this.commit([...this.annotations, ...drafts.map((draft) => ({ ...draft, id: randomUUID() }))]);
  }

  update(id: string, changes: Partial<Pick<Annotation, "kindId" | "note">>): void {
    this.commit(this.annotations.map((annotation) => (annotation.id === id ? { ...annotation, ...changes } : annotation)));
  }

  remove(id: string): void {
    this.commit(this.annotations.filter((annotation) => annotation.id !== id));
  }

  /** Removes every markup under `pos`. Returns how many were removed. */
  removeAt(uri: vscode.Uri, pos: Pos): number {
    const doomed = new Set(this.findAt(uri, pos));
    if (doomed.size > 0) {
      this.commit(this.annotations.filter((annotation) => !doomed.has(annotation)));
    }
    return doomed.size;
  }

  clear(): void {
    this.commit([]);
  }

  /** Shifts (or drops) markup in `uri` so it keeps pointing at the same code after `edits`. */
  applyEdits(uri: vscode.Uri, edits: readonly TextEdit[]): void {
    const key = uri.toString();
    let changed = false;
    const next = this.annotations.flatMap((annotation) => {
      if (annotation.uri !== key) {
        return [annotation];
      }
      const span = edits.reduce<Span | undefined>((s, edit) => s && transformSpan(s, edit), annotation.span);
      if (span === annotation.span) {
        return [annotation];
      }
      changed = true;
      return span ? [{ ...annotation, span }] : [];
    });
    if (changed) {
      this.commit(next);
    }
  }

  dispose(): void {
    this.changeEmitter.dispose();
  }

  private commit(next: readonly Annotation[]): void {
    this.annotations = next;
    void this.memento.update(STATE_KEY, next);
    this.changeEmitter.fire();
  }
}
