import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import type { EditorState } from '@codemirror/state';
import { repositionTooltips, type EditorView } from '@codemirror/view';
import { ChevronDown } from 'lucide-react';
import type { EditorCommand } from '../../commands/types';
import { Button, Icon, Shortcut } from '../../ui';
import { setToolbarFlags } from './selectionToolbarState';
import {
  FORMAT_COMMANDS,
  PLAIN_TEXT_LABEL,
  TURN_INTO_COMMANDS,
  currentBlock,
} from './selectionToolbarItems';
import './SelectionToolbar.css';

type Props = { view: EditorView; state: EditorState };

/** The format buttons, then "Turn into": the toolbar's items in focus order. */
const ITEM_COUNT = FORMAT_COMMANDS.length + 1;

/**
 * ARIA toolbar pattern: the toolbar is one Tab stop (the item used last), and the arrow keys, Home
 * and End move between its buttons.
 */
function moveFocus(event: ReactKeyboardEvent<HTMLDivElement>) {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  const home = event.key === 'Home';
  const end = event.key === 'End';
  if (!step && !home && !end) return;
  const buttons = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>('.selection-toolbar__item'),
  ];
  const index = buttons.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  event.preventDefault();
  const next = home
    ? 0
    : end
      ? buttons.length - 1
      : (index + step! + buttons.length) % buttons.length;
  buttons[next]!.focus();
}

/**
 * The floating pill over a selection (docs/editor-ux-spec.md §4): text formats as toggles, then
 * "Turn into". Drawn inside a CodeMirror tooltip by `selectionToolbar()`; every button runs a
 * registry command.
 */
export function SelectionToolbar({ view, state }: Props) {
  /** The item Tab lands on. */
  const [active, setActive] = useState(0);
  // The pill's size follows its content ("Turn into" names the block): place it again after a render.
  useLayoutEffect(() => repositionTooltips(view));

  function onFocus(event: FocusEvent<HTMLDivElement>) {
    const items = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>('.selection-toolbar__item'),
    ];
    // React types the target as the bar itself; it is whichever button took focus.
    const target: EventTarget = event.target;
    const index = items.findIndex((item) => item === target);
    if (index >= 0 && index < ITEM_COUNT) setActive(index);
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    moveFocus(event);
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault();
      view.focus();
      view.dispatch({ effects: setToolbarFlags.of({ dismissed: true }) });
    }
  }

  return (
    <div
      role="toolbar"
      aria-label="Format"
      aria-orientation="horizontal"
      className="selection-toolbar__bar"
      onKeyDown={onKeyDown}
      onFocus={onFocus}
    >
      {FORMAT_COMMANDS.map((command, index) => (
        <Button
          key={command.id}
          variant="ghost"
          icon={command.icon}
          tabIndex={index === active ? 0 : -1}
          className="selection-toolbar__item"
          aria-label={command.label}
          aria-pressed={command.isActive?.(state) ?? false}
          onClick={() => command.run(view)}
        />
      ))}
      <span role="separator" aria-orientation="vertical" className="selection-toolbar__divider" />
      <TurnIntoMenu view={view} state={state} tabIndex={active === ITEM_COUNT - 1 ? 0 : -1} />
    </div>
  );
}

function TurnIntoMenu({ view, state, tabIndex }: Props & { tabIndex: number }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  // Opened from the keyboard: focus goes into the menu. With a mouse it stays in the editor.
  const byKeyboard = useRef(false);
  const current = currentBlock(state);
  const label = current?.label ?? PLAIN_TEXT_LABEL;

  useEffect(() => {
    if (!open || !byKeyboard.current) return;
    const index = current ? TURN_INTO_COMMANDS.indexOf(current) : 0;
    itemRefs.current[index]?.focus();
    // Only when it opens; the current block does not change while choosing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [open]);

  function close() {
    setOpen(false);
    if (byKeyboard.current) triggerRef.current?.focus();
  }

  function choose(command: EditorCommand) {
    command.run(view);
    close();
  }

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = itemRefs.current.filter((item): item is HTMLButtonElement => !!item);
    const index = items.indexOf(event.target as HTMLButtonElement);
    const focusAt = (i: number) => items[(i + items.length) % items.length]?.focus();
    switch (event.key) {
      case 'ArrowDown':
        focusAt(index + 1);
        break;
      case 'ArrowUp':
        focusAt(index - 1);
        break;
      case 'Home':
        focusAt(0);
        break;
      case 'End':
        focusAt(items.length - 1);
        break;
      case 'Escape':
        close();
        break;
      case 'Tab':
        setOpen(false);
        return;
      default:
        return;
    }
    // Handled here: keep it from the toolbar (arrows, Esc) and the editor.
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div ref={wrapRef} className="turn-into">
      <Button
        ref={triggerRef}
        variant="ghost"
        tabIndex={tabIndex}
        className="selection-toolbar__item turn-into__trigger"
        aria-label={`Turn into: ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => {
          byKeyboard.current = event.detail === 0;
          setOpen((wasOpen) => !wasOpen);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' || open) return;
          event.preventDefault();
          byKeyboard.current = true;
          setOpen(true);
        }}
      >
        {label}
        <Icon icon={ChevronDown} />
      </Button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Turn into"
          className="turn-into__menu"
          onKeyDown={onMenuKeyDown}
        >
          {TURN_INTO_COMMANDS.map((command, index) => (
            <button
              key={command.id}
              ref={(item) => {
                itemRefs.current[index] = item;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={command === current}
              tabIndex={-1}
              className="turn-into__item"
              onClick={() => choose(command)}
            >
              <Icon icon={command.icon} />
              <span className="turn-into__label">{command.label}</span>
              {command.shortcut && <Shortcut shortcut={command.shortcut} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
