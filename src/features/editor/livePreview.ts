import { syntaxTree } from '@codemirror/language';
import { Compartment, type EditorState, type Extension, type Range } from '@codemirror/state';
import {
  Decoration,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type ViewUpdate,
} from '@codemirror/view';
import type { SyntaxNode } from '../../commands/tree';

/**
 * Live preview, inline marks (docs/editor-ux-spec.md §2): hides the Markdown markers of emphasis,
 * strikethrough, inline code, links and ATX headings, so Write mode reads like the document. They
 * come back where you edit: a heading's "#"s while the selection is on its line, an inline span's
 * markers while the selection touches that span. Show syntax (Mod+/) turns hiding off.
 */

const hide = Decoration.replace({});

/** Inline spans and the marker nodes inside them that are hidden. */
const INLINE_MARKS: Record<string, string> = {
  StrongEmphasis: 'EmphasisMark',
  Emphasis: 'EmphasisMark',
  Strikethrough: 'StrikethroughMark',
  InlineCode: 'CodeMark',
};

const HEADING = /^ATXHeading[1-6]$/;

/** Whether any selection range touches from..to (a cursor at either edge counts). */
function touches(state: EditorState, from: number, to: number) {
  return state.selection.ranges.some((range) => range.from <= to && range.to >= from);
}

function children(node: SyntaxNode): SyntaxNode[] {
  const list: SyntaxNode[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) list.push(child);
  return list;
}

/** The ranges to hide in from..to (exported for tests). */
export function hiddenRanges(state: EditorState, from: number, to: number): Range<Decoration>[] {
  const ranges: Range<Decoration>[] = [];
  const add = (start: number, end: number) => {
    if (end > start) ranges.push(hide.range(start, end));
  };

  syntaxTree(state).iterate({
    from,
    to,
    enter(node) {
      const { name } = node;

      const markName = INLINE_MARKS[name];
      if (markName) {
        if (touches(state, node.from, node.to)) return;
        const marks = children(node.node).filter((child) => child.name === markName);
        // Only a span with both markers and text between them ("**" alone stays as typed).
        if (marks.length < 2 || marks[0]!.to >= marks[marks.length - 1]!.from) return;
        for (const mark of marks) add(mark.from, mark.to);
        return;
      }

      if (name === 'Link') {
        if (touches(state, node.from, node.to)) return;
        const marks = children(node.node).filter((child) => child.name === 'LinkMark');
        const [open, close] = marks;
        // "[text](url)" → "text"; a link with no text keeps its markers so it stays visible.
        if (!open || !close || open.to >= close.from) return false;
        if (!state.sliceDoc(open.to, close.from).trim()) return false;
        add(open.from, open.to);
        add(close.from, node.to);
        return false;
      }

      if (HEADING.test(name)) {
        const line = state.doc.lineAt(node.from);
        if (touches(state, line.from, line.to)) return;
        const marks = children(node.node).filter((child) => child.name === 'HeaderMark');
        const first = marks[0];
        if (!first || first.from !== node.from) return;
        const text = state.sliceDoc(first.to, node.to).replace(/[ \t]#+[ \t]*$/, '');
        if (!text.trim()) return; // "#" alone stays visible
        // The opening "#"s and the space after them; a closing " ##" too.
        const after = /^[ \t]*/.exec(state.sliceDoc(first.to, node.to))![0].length;
        add(first.from, first.to + after);
        const last = marks[marks.length - 1]!;
        if (marks.length > 1 && last.to === node.to) {
          const before = /[ \t]*$/.exec(state.sliceDoc(first.to + after, last.from))![0].length;
          add(last.from - before, last.to);
        }
      }
    },
  });
  return ranges;
}

function build(view: EditorView): DecorationSet {
  const ranges: Range<Decoration>[] = [];
  for (const { from, to } of view.visibleRanges) ranges.push(...hiddenRanges(view.state, from, to));
  return Decoration.set(ranges, true);
}

const hideMarkers = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = build(view);
    }

    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.selectionSet ||
        update.viewportChanged ||
        syntaxTree(update.startState) !== syntaxTree(update.state)
      ) {
        this.decorations = build(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

const showAll: Extension = [];
const syntaxMode = new Compartment();

/** In the editor's extensions: hiding is on until Show syntax turns it off. */
export const livePreview: Extension = syntaxMode.of(hideMarkers);

/** Show syntax on: every marker visible. Applied on each note, since states are cached per note. */
export function setShowSyntax(view: EditorView, on: boolean) {
  const wanted = on ? showAll : hideMarkers;
  if (syntaxMode.get(view.state) === wanted) return;
  view.dispatch({ effects: syntaxMode.reconfigure(wanted) });
}
