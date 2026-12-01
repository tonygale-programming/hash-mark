import { lazy, Suspense, useState } from 'react';
import { FilePlus, Image as ImageIcon, X } from 'lucide-react';
import { Button } from '../../ui';
import './SharedView.css';

const ReadView = lazy(() =>
  import('../read/ReadView').then((module) => ({ default: module.ReadView })),
);

export type SharedViewProps = {
  markdown: string;
  onSave: () => void;
  onClose: () => void;
  /** Ticks a task in the shared text (in memory: it is kept if the note is saved). */
  onSetTask: (line: number, done: boolean) => boolean;
};

/**
 * A note opened from a share link (docs/editor-ux-spec.md §12), in Read mode. It is not stored on
 * this device until "Save to my notes"; "Close" goes back to your own notes. Images from other
 * sites wait for "Show images", so opening a link tells nobody but the reader.
 */
export function SharedView({ markdown, onSave, onClose, onSetTask }: SharedViewProps) {
  const [showImages, setShowImages] = useState(false);
  const [blockedImages, setBlockedImages] = useState(0);
  const hidingImages = !showImages && blockedImages > 0;

  return (
    <main className="pane editor-pane" data-mode="read" aria-label="Document">
      <div className="shared-bar">
        <p className="shared-bar__text">
          <span className="shared-bar__title">Shared note</span>
          <span className="shared-bar__hint">
            Not saved on this device
            {hidingImages && ' · Images from other sites are hidden'}
          </span>
        </p>
        <div className="shared-bar__actions">
          {hidingImages && (
            <Button variant="ghost" icon={ImageIcon} onClick={() => setShowImages(true)}>
              Show images
            </Button>
          )}
          <Button icon={FilePlus} onClick={onSave}>
            Save to my notes
          </Button>
          <Button variant="ghost" icon={X} onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
      <Suspense fallback={<div className="doc" aria-busy="true" />}>
        <ReadView
          markdown={markdown}
          onSetTask={onSetTask}
          blockRemoteImages={!showImages}
          onBlockedImages={setBlockedImages}
        />
      </Suspense>
    </main>
  );
}
