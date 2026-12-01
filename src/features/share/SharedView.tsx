import { lazy, Suspense } from 'react';
import { FilePlus, X } from 'lucide-react';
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
 * this device until "Save to my notes"; "Close" goes back to your own notes.
 */
export function SharedView({ markdown, onSave, onClose, onSetTask }: SharedViewProps) {
  return (
    <main className="pane editor-pane" data-mode="read" aria-label="Document">
      <div className="shared-bar">
        <p className="shared-bar__text">
          <span className="shared-bar__title">Shared note</span>
          <span className="shared-bar__hint">Not saved on this device</span>
        </p>
        <div className="shared-bar__actions">
          <Button icon={FilePlus} onClick={onSave}>
            Save to my notes
          </Button>
          <Button variant="ghost" icon={X} onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
      <Suspense fallback={<div className="doc" aria-busy="true" />}>
        <ReadView markdown={markdown} onSetTask={onSetTask} />
      </Suspense>
    </main>
  );
}
