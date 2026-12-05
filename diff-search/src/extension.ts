/**
 * Diff Search: find a string but only within the git diff of the current file.
 *
 * Runs `git diff --unified=0 HEAD -- <file>` to get changed line ranges,
 * then decorates only the matches that fall inside changed hunks.
 */
import { execFile } from "child_process";
import { promisify } from "util";
import * as vscode from "vscode";

const execFileAsync = promisify(execFile);

interface HunkRange {
  start: number; // 1-indexed, inclusive
  end: number;   // 1-indexed, inclusive
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand("diffSearch.open", async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        void vscode.window.showInformationMessage("Open a file first.");
        return;
      }

      const uri = editor.document.uri;
      if (uri.scheme !== "file") {
        void vscode.window.showInformationMessage("Only files on disk are supported.");
        return;
      }

      const ranges = await getDiffRanges(uri.fsPath);
      if (!ranges || ranges.length === 0) {
        void vscode.window.showInformationMessage("No changed lines in this file.");
        return;
      }

      const query = await vscode.window.showInputBox({
        prompt: "Search within changed lines only",
        placeHolder: "Enter text to find...",
      });
      if (!query) return;

      await highlightMatches(editor, query, ranges);
    }),
  );
}

export function deactivate(): void {}

/**
 * Parses `git diff --unified=0 HEAD -- <file>` output to extract changed line ranges.
 * Returns 1-indexed inclusive ranges, or undefined if not in a git repo.
 */
async function getDiffRanges(filePath: string): Promise<HunkRange[] | undefined> {
  try {
    const { stdout } = await execFileAsync(
      "git",
      ["diff", "--unified=0", "HEAD", "--", filePath],
      { maxBuffer: 10 * 1024 * 1024 },
    );

    const ranges: HunkRange[] = [];
    // Hunk headers look like: @@ -a,b +c,d @@
    const hunkRegex = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm;
    let match: RegExpExecArray | null;

    while ((match = hunkRegex.exec(stdout)) !== null) {
      const start = parseInt(match[1], 10);
      const count = match[2] ? parseInt(match[2], 10) : 1;
      if (count > 0) {
        ranges.push({ start, end: start + count - 1 });
      }
    }

    return ranges.length > 0 ? ranges : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Finds all occurrences of `query` in the editor document that fall within
 * the given diff ranges, decorates them, and jumps to the first one.
 */
async function highlightMatches(
  editor: vscode.TextEditor,
  query: string,
  ranges: HunkRange[],
): Promise<void> {
  const doc = editor.document;
  const matches: vscode.Range[] = [];
  const lowerQuery = query.toLowerCase();

  for (let line = 0; line < doc.lineCount; line++) {
    const lineNum = line + 1;
    if (!ranges.some((r) => lineNum >= r.start && lineNum <= r.end)) continue;

    const text = doc.lineAt(line).text;
    const lowerText = text.toLowerCase();
    let idx = lowerText.indexOf(lowerQuery);
    while (idx !== -1) {
      matches.push(new vscode.Range(line, idx, line, idx + query.length));
      idx = lowerText.indexOf(lowerQuery, idx + 1);
    }
  }

  if (matches.length === 0) {
    void vscode.window.showInformationMessage("No matches in changed lines.");
    return;
  }

  const decoType = vscode.window.createTextEditorDecorationType({
    backgroundColor: new vscode.ThemeColor("editor.findMatchBackground"),
    borderRadius: "2px",
    overviewRulerColor: new vscode.ThemeColor("editor.findMatchForeground"),
    overviewRulerLane: vscode.OverviewRulerLane.Center,
  });

  editor.setDecorations(decoType, matches);

  // Jump to first match.
  editor.revealRange(matches[0], vscode.TextEditorRevealType.InCenter);
  editor.selection = new vscode.Selection(matches[0].start, matches[0].end);

  // Clean up when user selects elsewhere.
  const disposable = vscode.window.onDidChangeTextEditorSelection((e) => {
    if (e.textEditor === editor) {
      editor.setDecorations(decoType, []);
      decoType.dispose();
      disposable.dispose();
    }
  });

  void vscode.window.setStatusBarMessage(
    `Diff Search: ${matches.length} match(es) in changed lines`,
    5000,
  );
}
