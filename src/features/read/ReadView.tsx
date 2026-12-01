import { useDeferredValue, useLayoutEffect, useMemo, useRef, type MouseEvent } from 'react';
import { renderMarkdown } from './renderMarkdown';
import './ReadView.css';

export type ReadViewProps = {
  markdown: string;
  /**
   * A task checkbox was clicked: set the task on this source line (1-based) to done or not done.
   * Returns false when it could not (the box then springs back).
   */
  onSetTask?: (line: number, done: boolean) => boolean;
  /** Do not load images from other sites (shared notes); see `onBlockedImages`. */
  blockRemoteImages?: boolean;
  /** How many remote images are not shown, after each render (with `blockRemoteImages`). */
  onBlockedImages?: (count: number) => void;
};

/** Rendered, sanitized document. Rendering is deferred so typing in Split stays responsive. */
export function ReadView({
  markdown,
  onSetTask,
  blockRemoteImages = false,
  onBlockedImages,
}: ReadViewProps) {
  const deferred = useDeferredValue(markdown);
  const html = useMemo(
    () => renderMarkdown(deferred, { blockRemoteImages }),
    [deferred, blockRemoteImages],
  );
  const articleRef = useRef<HTMLElement>(null);
  /** The checkbox that had focus when it was ticked; the new HTML replaces it, so focus it again. */
  const refocusLine = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (!onBlockedImages) return;
    onBlockedImages(articleRef.current?.querySelectorAll('.remote-image').length ?? 0);
  }, [html, onBlockedImages]);

  useLayoutEffect(() => {
    // Only the render that follows the tick: never steal focus on a later one.
    const line = refocusLine.current;
    refocusLine.current = null;
    if (!line) return;
    const box = articleRef.current?.querySelector<HTMLElement>(
      `input[data-line="${CSS.escape(line)}"]`,
    );
    if (!box || box === document.activeElement) return;
    box.focus({ preventScroll: true });
  }, [html]);

  function onTaskClick(box: HTMLInputElement) {
    // Split while typing: the preview still shows older text, whose line numbers may have moved.
    if (deferred !== markdown) return false;
    const line = Number(box.dataset.line);
    if (!onSetTask || !Number.isInteger(line) || !onSetTask(line, box.checked)) return false;
    if (document.activeElement === box) refocusLine.current = box.dataset.line!;
    return true;
  }

  function onClick(event: MouseEvent<HTMLElement>) {
    const clicked = event.target as Element;
    if (clicked instanceof HTMLInputElement && clicked.type === 'checkbox') {
      if (!onTaskClick(clicked)) event.preventDefault();
      return;
    }
    // In-page links (footnotes) scroll within the document instead of changing the URL fragment,
    // which is reserved for share links.
    const href = clicked.closest('a')?.getAttribute('href');
    if (!href?.startsWith('#')) return;
    event.preventDefault();
    const target = event.currentTarget.querySelector(`[id="${CSS.escape(href.slice(1))}"]`);
    target?.scrollIntoView({ block: 'start' });
    if (target instanceof HTMLElement) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }

  if (!markdown.trim()) {
    return (
      <div className="doc">
        <p className="doc__placeholder">Nothing to read yet</p>
      </div>
    );
  }

  return (
    <article
      ref={articleRef}
      className="doc prose"
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
