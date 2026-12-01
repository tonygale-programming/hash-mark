import type { Ref } from 'react';
import { PanelLeft } from 'lucide-react';
import { Button, SegmentedControl, Toggle } from '../../ui';
import { availableModes, type Mode } from '../editor/mode';
import { CommandButton } from './CommandButton';

export type ToolbarProps = {
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  showSyntax: boolean;
  onShowSyntaxChange: (on: boolean) => void;
  narrow: boolean;
  drawerOpen: boolean;
  onOpenDrawer: () => void;
  drawerButtonRef: Ref<HTMLButtonElement>;
  /** Runs an app command by id (New note, Open file, Sample, Clear). */
  onCommand: (id: string) => void;
  /** The note has text: Clear and Share link are off for an empty note (as in Curly Brace). */
  hasText: boolean;
  /**
   * A shared note is open (read only): the controls for your own note (mode, Show syntax, Share
   * link, Clear) are hidden until it is saved or closed.
   */
  sharedView?: boolean;
};

export function Toolbar({
  mode,
  onModeChange,
  showSyntax,
  onShowSyntaxChange,
  narrow,
  drawerOpen,
  onOpenDrawer,
  drawerButtonRef,
  onCommand,
  hasText,
  sharedView = false,
}: ToolbarProps) {
  return (
    <div className="toolbar">
      <div className="toolbar__group">
        {narrow && (
          <Button
            ref={drawerButtonRef}
            icon={PanelLeft}
            aria-expanded={drawerOpen}
            aria-controls="notes-sidebar"
            onClick={onOpenDrawer}
          >
            Notes
          </Button>
        )}
        <CommandButton variant="main" command="app.newNote" onCommand={onCommand} />
        <CommandButton command="app.openFile" onCommand={onCommand} />
        <CommandButton command="app.sample" onCommand={onCommand} />
        {!sharedView && (
          <>
            <SegmentedControl
              label="Mode"
              options={availableModes(narrow)}
              value={mode}
              onChange={onModeChange}
            />
            <Toggle glyph="#" pressed={showSyntax} onPressedChange={onShowSyntaxChange}>
              Show syntax
            </Toggle>
          </>
        )}
      </div>
      {!sharedView && (
        <div className="toolbar__group">
          <CommandButton command="app.shareLink" onCommand={onCommand} disabled={!hasText} />
          <CommandButton command="app.clear" onCommand={onCommand} disabled={!hasText} />
        </div>
      )}
    </div>
  );
}
