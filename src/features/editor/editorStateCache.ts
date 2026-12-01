import type { EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';

/**
 * Editor states by note id, so switching notes or modes keeps each note's cursor
 * and undo history for the session. Kept apart from the editor (type-only imports)
 * so the app shell can use it without pulling CodeMirror into the main bundle.
 */
export const editorStateCache = new Map<string, EditorState>();

export function forgetEditorState(noteId: string) {
  editorStateCache.delete(noteId);
}

/** The mounted editor and the note it shows (Write and Split modes). */
let activeEditor: { noteId: string; view: EditorView } | null = null;

export function setActiveEditor(noteId: string, view: EditorView) {
  activeEditor = { noteId, view };
}

export function clearActiveEditor(view: EditorView) {
  if (activeEditor?.view === view) activeEditor = null;
}

type NoteEdit = {
  changes: { from: number; to: number; insert: string };
  selection?: { anchor: number };
  scrollIntoView?: boolean;
  userEvent: string;
};

/**
 * Applies an edit to a note as one undoable step. Returns true when the open editor took it (and so
 * reported the change itself); otherwise the cached editor state is updated, if any, and the caller
 * saves the text.
 */
function editNote(noteId: string, edit: NoteEdit): boolean {
  if (activeEditor?.noteId === noteId) {
    activeEditor.view.dispatch(edit);
    return true;
  }
  const cached = editorStateCache.get(noteId);
  if (cached) editorStateCache.set(noteId, cached.update(edit).state);
  return false;
}

/**
 * Replaces a note's whole text as one undoable edit (Mod+Z brings the old text back), as Curly
 * Brace's Sample and Clear do. See `editNote` for the return value.
 */
export function replaceDocument(noteId: string, text: string): boolean {
  const length =
    activeEditor?.noteId === noteId
      ? activeEditor.view.state.doc.length
      : (editorStateCache.get(noteId)?.doc.length ?? 0);
  return editNote(noteId, {
    changes: { from: 0, to: length, insert: text },
    selection: { anchor: 0 },
    scrollIntoView: true,
    userEvent: 'input.replace',
  });
}

/**
 * A small change made outside the editor (a task ticked in Read mode or the Split preview). The
 * cursor stays where it was. See `editNote` for the return value.
 */
export function changeDocument(
  noteId: string,
  change: { from: number; to: number; insert: string },
): boolean {
  return editNote(noteId, { changes: change, userEvent: 'input.toggle' });
}

export function focusEditor(noteId: string) {
  if (activeEditor?.noteId === noteId) activeEditor.view.focus();
}
