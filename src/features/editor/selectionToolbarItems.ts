import type { EditorState } from '@codemirror/state';
import { editorCommand } from '../../commands/editorCommands';
import type { EditorCommand } from '../../commands/types';

/** Toggle buttons on the selection toolbar, in the spec's order (docs/editor-ux-spec.md §4). */
export const FORMAT_ITEM_IDS = [
  'text.bold',
  'text.italic',
  'text.strikethrough',
  'text.code',
  'text.link',
] as const;

/** "Turn into" menu items, in the spec's order. */
export const TURN_INTO_ITEM_IDS = [
  'block.heading1',
  'block.heading2',
  'block.heading3',
  'list.bullet',
  'list.ordered',
  'list.task',
  'block.quote',
  'block.codeBlock',
] as const;

export const FORMAT_COMMANDS: EditorCommand[] = FORMAT_ITEM_IDS.map((id) => editorCommand(id));
export const TURN_INTO_COMMANDS: EditorCommand[] = TURN_INTO_ITEM_IDS.map((id) =>
  editorCommand(id),
);

/** Shown on "Turn into" when the selection is none of its block types. */
export const PLAIN_TEXT_LABEL = 'Text';

/**
 * The block type "Turn into" names: the first item whose format the selection has. A list inside a
 * quote is named by its list, as it is listed first.
 */
export function currentBlock(state: EditorState): EditorCommand | null {
  return TURN_INTO_COMMANDS.find((command) => command.isActive?.(state)) ?? null;
}
