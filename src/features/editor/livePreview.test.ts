import { EditorView } from '@codemirror/view';
import { stateFrom } from '../../commands/testing';
import { hiddenRanges, livePreview, setShowSyntax } from './livePreview';

/** The document with hidden ranges removed: what Write mode shows. */
function shown(marked: string): string {
  const state = stateFrom(marked);
  const doc = state.doc.toString();
  const ranges = hiddenRanges(state, 0, doc.length).sort((a, b) => b.from - a.from);
  let out = doc;
  for (const range of ranges) out = out.slice(0, range.from) + out.slice(range.to);
  return out;
}

describe('live preview: inline marks', () => {
  it('hides emphasis, strikethrough, code and link markers away from the cursor', () => {
    expect(shown('‸\n\n**bold**, *em*, ~~gone~~, `code`, [docs](https://x.y "T")')).toBe(
      '\n\nbold, em, gone, code, docs',
    );
  });

  it('shows the markers of the span the selection touches, and only those', () => {
    expect(shown('**bo‸ld** and *em*')).toBe('**bold** and em');
    expect(shown('**bold**‸ and *em*')).toBe('**bold** and em');
    expect(shown('**bold** and [li«nk»](u)')).toBe('bold and [link](u)');
  });

  it('hides heading markers except on the line with the cursor', () => {
    expect(shown('## Plans ##\n\n‸text')).toBe('Plans\n\ntext');
    expect(shown('## Pla‸ns\n\ntext')).toBe('## Plans\n\ntext');
  });

  it('leaves markers that have nothing to show between them', () => {
    expect(shown('‸\n**** and ** and [](u)\n\n#')).toBe('\n**** and ** and [](u)\n\n#');
  });

  it('keeps code blocks, URLs and raw text as they are', () => {
    const doc = '‸\n```\n**not bold**\n```\n\nhttps://example.com/*x*';
    expect(shown(doc)).toBe(doc.replace('‸', ''));
  });

  it('turns off with Show syntax', () => {
    const view = new EditorView({ state: stateFrom('‸\n\n**bold**', [livePreview]) });
    const hiddenText = () => view.contentDOM.textContent;
    expect(hiddenText()).not.toContain('**');
    setShowSyntax(view, true);
    expect(hiddenText()).toContain('**bold**');
    setShowSyntax(view, false);
    expect(hiddenText()).not.toContain('**');
    view.destroy();
  });
});
