import { StateEffect, StateField } from '@codemirror/state';

/**
 * When the toolbar may show (docs/editor-ux-spec.md §4): not while a pointer is pressed (dragging a
 * selection), only while the editor or the toolbar has focus, and not after Esc until the selection
 * changes. `touch`: the last press was a finger, so the toolbar goes below the selection (the system
 * menu is above).
 */
export type ToolbarFlags = {
  pointerDown: boolean;
  touch: boolean;
  focused: boolean;
  dismissed: boolean;
};

export const setToolbarFlags = StateEffect.define<Partial<ToolbarFlags>>();

export const flagsField = StateField.define<ToolbarFlags>({
  create: () => ({ pointerDown: false, touch: false, focused: false, dismissed: false }),
  update(flags, tr) {
    let next = flags;
    if (tr.selection && !tr.selection.eq(tr.startState.selection)) {
      next = { ...next, dismissed: false };
    }
    for (const effect of tr.effects) {
      if (effect.is(setToolbarFlags)) next = { ...next, ...effect.value };
    }
    return next;
  },
});
