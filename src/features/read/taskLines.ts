/** A text change in the note, in the shape CodeMirror takes. */
export type TextChange = { from: number; to: number; insert: string };

/** List marker then "[ ]" / "[x]", after any indent and quote markers (as `parseLine` in commands). */
const TASK_RE = /^([ \t]*(?:>[ \t]?)*[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\[)([ xX])\]/;

/**
 * The change that sets the task on `line` (1-based) to done or not done, or null when that line is
 * not a task. It may change nothing (the task is already in that state): see `isNoOp`. Used by the
 * clickable checkboxes in Read mode; kept free of CodeMirror so the Read view does not load it.
 */
export function taskChange(markdown: string, line: number, done: boolean): TextChange | null {
  let start = 0;
  for (let n = 1; n < line; n++) {
    const next = markdown.indexOf('\n', start);
    if (next < 0) return null;
    start = next + 1;
  }
  const end = markdown.indexOf('\n', start);
  const text = markdown.slice(start, end < 0 ? markdown.length : end);
  const match = TASK_RE.exec(text);
  if (!match) return null;
  const from = start + match[1]!.length;
  return { from, to: from + 1, insert: done ? 'x' : ' ' };
}

/**
 * Sets the task on `line` in `text` and hands the change to `apply` (skipped when the task is
 * already in that state). False when that line is not a task, so the clicked box springs back.
 */
export function setTaskLine(
  text: string,
  line: number,
  done: boolean,
  apply: (change: TextChange) => void,
): boolean {
  const change = taskChange(text, line, done);
  if (!change) return false;
  if (!isNoOp(text, change)) apply(change);
  return true;
}

export function applyChange(text: string, change: TextChange): string {
  return text.slice(0, change.from) + change.insert + text.slice(change.to);
}

export function isNoOp(text: string, change: TextChange): boolean {
  return text.slice(change.from, change.to) === change.insert;
}
