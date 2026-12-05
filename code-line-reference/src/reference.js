"use strict";

/** VS Code selections are normalized and zero-based; reference lines are one-based. */
function formatReference(filePath, selection) {
  const first = selection.start.line + 1;
  // Selecting through column zero doesn't include any text from that last line.
  const last = selection.end.line + 1 -
    (selection.end.character === 0 && selection.end.line > selection.start.line ? 1 : 0);
  return `${filePath}:${first}${last > first ? `-${last}` : ""} `;
}

module.exports = { formatReference };
