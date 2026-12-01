import { MAX_SHARE_URL_LENGTH, isShareHash, readShareHash, shareUrl } from './shareLink';

const BASE = 'https://example.github.io/hash-mark/';

function hashOf(url: string) {
  return url.slice(url.indexOf('#'));
}

describe('share links', () => {
  it('carries the note in the fragment and reads it back', () => {
    const note = '# Trip to Lisbon\n\n- [ ] Pack\n\nCafé, 東京, 🚀 and `code`';
    const link = shareUrl(note, BASE);
    if (!link.ok) throw new Error('expected a link');
    expect(link.url.startsWith(`${BASE}#md=`)).toBe(true);
    // Only URL-safe characters, so chat apps do not break it.
    expect(link.url).toMatch(/^[\w:/.\-#=+$]+$/);
    expect(readShareHash(hashOf(link.url))).toBe(note);
  });

  it('keeps the page address and replaces any fragment it had', () => {
    const link = shareUrl('Hi', `${BASE}?x=1#md=old`);
    expect(link.ok && link.url.startsWith(`${BASE}?x=1#md=`)).toBe(true);
  });

  it('shares an empty line and whitespace exactly', () => {
    const link = shareUrl('  \n', BASE);
    expect(link.ok && readShareHash(hashOf(link.url))).toBe('  \n');
  });

  it('refuses notes too long for a link', () => {
    // Random text barely compresses.
    let text = '';
    while (text.length < MAX_SHARE_URL_LENGTH * 2) text += Math.random().toString(36).slice(2);
    expect(shareUrl(text, BASE)).toEqual({ ok: false, reason: 'too-long' });
  });

  it('never shows part of a note from a link cut short', () => {
    const note = '# A longer note\n\nwith a few lines of text to compress';
    const link = shareUrl(note, BASE);
    if (!link.ok) throw new Error('expected a link');
    const hash = hashOf(link.url);
    for (let cut = 1; cut < hash.length - 4; cut++) {
      // Only padding may go missing and still give the whole note.
      expect([null, note]).toContain(readShareHash(hash.slice(0, hash.length - cut)));
    }
    expect(readShareHash(hash.slice(0, hash.length - 6))).toBeNull();
    expect(readShareHash('#md=')).toBeNull();
    expect(readShareHash('#md=not*valid')).toBeNull();
  });

  it('ignores other fragments', () => {
    expect(isShareHash('#user-content-fn-1')).toBe(false);
    expect(readShareHash('#user-content-fn-1')).toBeNull();
    expect(readShareHash('')).toBeNull();
  });
});
