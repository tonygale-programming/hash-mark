import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { isShareHash, readShareHash } from './shareLink';

/** Drops the share fragment from the address, so a reload shows your own notes again. */
function clearShareHash() {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', pathname + search);
}

function fromHash(hash: string) {
  const text = readShareHash(hash);
  return { text, broken: isShareHash(hash) && text === null };
}

/**
 * The note in the page's share link ("#md=…"), read on load and whenever the fragment changes (a
 * link pasted into an open tab, Back). A broken link is dropped from the address and reported.
 */
export function useSharedNote(onBrokenLink: () => void) {
  const [initial] = useState(() => fromHash(window.location.hash));
  const [shared, setShared] = useState<string | null>(initial.text);
  const onBroken = useRef(onBrokenLink);

  useLayoutEffect(() => {
    onBroken.current = onBrokenLink;
  });

  useEffect(() => {
    if (initial.broken) {
      clearShareHash();
      onBroken.current();
    }
    function onHashChange() {
      const { text, broken } = fromHash(window.location.hash);
      if (broken) {
        clearShareHash();
        onBroken.current();
      }
      setShared(text);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [initial]);

  const close = useCallback(() => {
    if (isShareHash(window.location.hash)) clearShareHash();
    setShared(null);
  }, []);

  return { shared, setShared, close };
}
