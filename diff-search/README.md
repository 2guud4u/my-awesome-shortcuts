# Diff Search

Cmd+F but only for diffs: press the shortcut in any file and search a string that
matches **only on lines changed vs HEAD** (`git diff --unified=0 HEAD -- <file>`).
Matches get the standard find-match highlight, the first match is jumped to, and the
count shows in the status bar. Decorations clear when you move the cursor.

## Setup on a new machine

1. Install VS Code (needs `^1.90.0`):
   ```sh
   brew install --cask visual-studio-code
   ```
2. Install the packaged extension:
   ```sh
   code --install-extension diff-search-0.1.0.vsix
   ```
   Or from the UI: Extensions (Cmd+Shift+X) → **…** → **Install from VSIX…** → pick the `.vsix`.
3. Run **Developer: Reload Window** if VS Code prompts.

Verify: `code --list-extensions --show-versions | grep diff-search` should print
`jia-local.diff-search@0.1.0`.

No runtime dependencies. `git` must be on PATH (it comes with Xcode CLT / Homebrew).

## Use it

1. Open a file that has uncommitted changes (vs HEAD).
2. Press `Cmd+Shift+F` (Windows/Linux: `Ctrl+Shift+F`).
   This overrides VS Code's default "Search in workspace" **only while an editor has focus**.
3. Type your search string in the input box.
4. Only occurrences on changed lines are highlighted; status bar shows the match count.

Command palette: **Diff Search: Search in Diff**.

## Development

```bash
npm install
npm run compile   # tsc → out/
npx vsce package --allow-missing-repository   # builds diff-search-<version>.vsix
code --install-extension diff-search-*.vsix
```
