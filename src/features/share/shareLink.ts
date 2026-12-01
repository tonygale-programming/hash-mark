import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';

/**
 * Share links v1 (docs/editor-ux-spec.md §12): the note itself, compressed, after "#md=" in the
 * URL. Browsers never send the fragment to a server, so nothing leaves the device until the link is
 * shared, and whoever opens it reads the note from the link alone.
 */
const PREFIX = '#md=';

/**
 * Marks the end of the note. A link cut short (a chat app wrapping it, a partial copy) can still
 * decompress to part of the note; without this mark that would show as if it were the whole note.
 */
const END = '\u0000';

/**
 * Longest link we hand out. Browsers take far longer URLs, but chat apps and email clients cut
 * long ones; past this the note should travel as a file (Download).
 */
export const MAX_SHARE_URL_LENGTH = 64_000;

export type ShareLinkResult = { ok: true; url: string } | { ok: false; reason: 'too-long' };

/** The page's own address (no fragment) with the note in the fragment. */
export function shareUrl(markdown: string, base: string): ShareLinkResult {
  const page = base.split('#')[0]!;
  const url = page + PREFIX + compressToEncodedURIComponent(markdown + END);
  return url.length > MAX_SHARE_URL_LENGTH ? { ok: false, reason: 'too-long' } : { ok: true, url };
}

export function isShareHash(hash: string): boolean {
  return hash.startsWith(PREFIX);
}

/**
 * The note in a share fragment ("#md=…"), or null when the hash is not a share link or is broken
 * (cut short when it was copied, for example).
 */
export function readShareHash(hash: string): string | null {
  if (!isShareHash(hash)) return null;
  const encoded = hash.slice(PREFIX.length);
  if (!encoded) return null;
  try {
    const text = decompressFromEncodedURIComponent(encoded);
    return text?.endsWith(END) ? text.slice(0, -END.length) : null;
  } catch {
    return null;
  }
}
