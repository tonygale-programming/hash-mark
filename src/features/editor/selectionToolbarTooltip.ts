import type { EditorState, Extension } from '@codemirror/state';
import {
  EditorView,
  ViewPlugin,
  keymap,
  showTooltip,
  type Tooltip,
  type TooltipView,
} from '@codemirror/view';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { SelectionToolbar } from './SelectionToolbar';
import { flagsField, setToolbarFlags, type ToolbarFlags } from './selectionToolbarState';

/** Stable, so CodeMirror keeps the same toolbar (and React root) while the selection changes. */
function createToolbarView(view: EditorView): TooltipView {
  const dom = document.createElement('div');
  dom.className = 'selection-toolbar';
  // Clicking the toolbar must not take focus (or the selection) from the editor.
  dom.addEventListener('mousedown', (event) => event.preventDefault());
  const root = createRoot(dom);
  const render = (state: EditorState) =>
    root.render(createElement(SelectionToolbar, { view, state }));
  render(view.state);
  return {
    dom,
    // An 8px gap from the selected text, above or below.
    offset: { x: 0, y: 8 },
    update(update) {
      if (update.state !== update.startState) render(update.state);
    },
    // CodeMirror may remove the tooltip while React is committing (a note switch): unmount after.
    destroy: () => queueMicrotask(() => root.unmount()),
  };
}

function toolbarTooltip(state: EditorState): Tooltip | null {
  const flags = state.field(flagsField);
  const range = state.selection.main;
  if (range.empty || flags.pointerDown || !flags.focused || flags.dismissed) return null;
  return flags.touch
    ? { pos: range.to, above: false, create: createToolbarView }
    : { pos: range.from, above: true, create: createToolbarView };
}

/** Tracks pointer presses and focus (in the editor or its toolbar) into the flags field. */
const pointerAndFocus = ViewPlugin.define((view) => {
  let destroyed = false;
  const set = (flags: Partial<ToolbarFlags>) => {
    if (destroyed) return;
    const current = view.state.field(flagsField);
    if (Object.entries(flags).every(([key, value]) => current[key as keyof ToolbarFlags] === value))
      return;
    view.dispatch({ effects: setToolbarFlags.of(flags) });
  };
  // The main button (or a finger) only: a right-click opens a menu that swallows its release.
  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    set({ pointerDown: true, touch: event.pointerType !== 'mouse' });
  };
  // Released anywhere (also outside the window): show the toolbar for the finished selection.
  const onPointerUp = () => set({ pointerDown: false });
  // Focus can move while CodeMirror is updating (it may focus itself), so apply it just after.
  const setLater = (flags: Partial<ToolbarFlags>) => queueMicrotask(() => set(flags));
  const onFocusIn = () => setLater({ focused: true });
  const onFocusOut = (event: FocusEvent) => {
    // Tabbing from the text into the toolbar keeps it; leaving both hides it.
    if (event.relatedTarget instanceof Node && view.dom.contains(event.relatedTarget)) return;
    setLater({ focused: false });
  };
  const win = view.dom.ownerDocument.defaultView ?? window;
  // The scroller, not only the text: a drag can start in the page margin.
  view.scrollDOM.addEventListener('pointerdown', onPointerDown);
  win.addEventListener('pointerup', onPointerUp);
  win.addEventListener('pointercancel', onPointerUp);
  // Ctrl-click on macOS is button 0 but opens the menu too, which swallows the release.
  win.addEventListener('contextmenu', onPointerUp);
  view.dom.addEventListener('focusin', onFocusIn);
  view.dom.addEventListener('focusout', onFocusOut);
  // A new editor state (another note, or a note parked when the mode changed) may carry the flags
  // it was parked with: take focus and pointer from the page as it is now.
  queueMicrotask(() => set({ focused: view.hasFocus, pointerDown: false }));
  return {
    destroy() {
      destroyed = true;
      view.scrollDOM.removeEventListener('pointerdown', onPointerDown);
      win.removeEventListener('pointerup', onPointerUp);
      win.removeEventListener('pointercancel', onPointerUp);
      win.removeEventListener('contextmenu', onPointerUp);
      view.dom.removeEventListener('focusin', onFocusIn);
      view.dom.removeEventListener('focusout', onFocusOut);
    },
  };
});

/** Esc hides the toolbar until the selection changes (when it is showing; otherwise Esc is free). */
export function dismissSelectionToolbar(view: EditorView): boolean {
  if (!toolbarTooltip(view.state)) return false;
  view.dispatch({ effects: setToolbarFlags.of({ dismissed: true }) });
  return true;
}

export function selectionToolbar(): Extension {
  return [
    flagsField,
    showTooltip.compute([flagsField, 'selection'], toolbarTooltip),
    pointerAndFocus,
    keymap.of([{ key: 'Escape', run: dismissSelectionToolbar }]),
  ];
}
