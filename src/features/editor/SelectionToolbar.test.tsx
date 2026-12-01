import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EditorView } from '@codemirror/view';
import { forgetEditorState } from './editorStateCache';
import { MarkdownEditor } from './MarkdownEditor';
import { currentBlock, FORMAT_ITEM_IDS, TURN_INTO_ITEM_IDS } from './selectionToolbarItems';
import { editorCommand } from '../../commands/editorCommands';
import { stateFrom } from '../../commands/testing';

/** Renders an editor with `doc`, focuses it and returns its view. */
async function editorWith(doc: string) {
  const { container } = render(<MarkdownEditor noteId="t" initialDoc={doc} onChange={() => {}} />);
  const view = EditorView.findFromDOM(container.querySelector<HTMLElement>('.cm-content')!)!;
  await act(async () => view.focus());
  return view;
}

async function select(view: EditorView, from: number, to: number) {
  await act(async () => view.dispatch({ selection: { anchor: from, head: to } }));
}

const toolbar = () => screen.queryByRole('toolbar', { name: 'Format' });

beforeEach(() => forgetEditorState('t'));

describe('selection toolbar', () => {
  it('lists the spec items from the registry', () => {
    expect(FORMAT_ITEM_IDS.map((id) => editorCommand(id).label)).toEqual([
      'Bold',
      'Italic',
      'Strikethrough',
      'Inline code',
      'Link',
    ]);
    expect(TURN_INTO_ITEM_IDS.map((id) => editorCommand(id).label)).toEqual([
      'Heading 1',
      'Heading 2',
      'Heading 3',
      'Bulleted list',
      'Numbered list',
      'To-do list',
      'Quote',
      'Code block',
    ]);
  });

  it('names the current block, or Text', () => {
    expect(currentBlock(stateFrom('## «Plans»'))?.label).toBe('Heading 2');
    expect(currentBlock(stateFrom('> - «item»'))?.label).toBe('Bulleted list');
    expect(currentBlock(stateFrom('«plain»'))).toBeNull();
  });

  it('shows over a selection and hides when it is empty', async () => {
    const view = await editorWith('Say hello now');
    expect(toolbar()).toBeNull();
    await select(view, 4, 9);
    expect(await screen.findByRole('toolbar', { name: 'Format' })).toBeInTheDocument();
    await select(view, 4, 4);
    expect(toolbar()).toBeNull();
  });

  it('waits until the pointer is released', async () => {
    const view = await editorWith('Say hello now');
    await act(async () => {
      fireEvent.pointerDown(view.contentDOM, { pointerType: 'mouse' });
    });
    await select(view, 4, 9);
    expect(toolbar()).toBeNull();
    await act(async () => {
      fireEvent.pointerUp(window);
    });
    expect(await screen.findByRole('toolbar', { name: 'Format' })).toBeInTheDocument();
  });

  it('is not stuck hidden after a right-click (its menu swallows the release)', async () => {
    const view = await editorWith('Say hello now');
    await act(async () => {
      fireEvent.pointerDown(view.contentDOM, { pointerType: 'mouse', button: 2 });
    });
    await select(view, 4, 9);
    expect(await screen.findByRole('toolbar', { name: 'Format' })).toBeInTheDocument();
  });

  it('is one Tab stop, the item used last', async () => {
    const user = userEvent.setup();
    const view = await editorWith('Say hello now');
    await select(view, 4, 9);
    const bar = await screen.findByRole('toolbar', { name: 'Format' });
    const stops = () =>
      within(bar)
        .getAllByRole('button')
        .filter((b) => b.tabIndex === 0);
    expect(stops()).toEqual([within(bar).getByRole('button', { name: 'Bold' })]);
    act(() => within(bar).getByRole('button', { name: 'Bold' }).focus());
    await user.keyboard('{ArrowRight}');
    expect(stops()).toEqual([within(bar).getByRole('button', { name: 'Italic' })]);
  });

  it('stays hidden when a note comes back without focus (another mode, another note)', async () => {
    const view = await editorWith('Say hello now');
    await select(view, 4, 9);
    expect(await screen.findByRole('toolbar', { name: 'Format' })).toBeInTheDocument();
    // Unmounting parks the state, flags and all, as a mode change does; focus is elsewhere after.
    cleanup();
    const elsewhere = document.body.appendChild(document.createElement('button'));
    act(() => elsewhere.focus());
    await act(async () => {
      render(<MarkdownEditor noteId="t" initialDoc="" onChange={() => {}} />);
    });
    expect(toolbar()).toBeNull();
    elsewhere.remove();
  });

  it('toggles formats and shows which are on', async () => {
    const user = userEvent.setup();
    const view = await editorWith('Say hello now');
    await select(view, 4, 9);
    const bold = await screen.findByRole('button', { name: 'Bold' });
    expect(bold).toHaveAttribute('aria-pressed', 'false');
    await user.click(bold);
    expect(view.state.doc.toString()).toBe('Say **hello** now');
    expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Bold' }));
    expect(view.state.doc.toString()).toBe('Say hello now');
  });

  it('turns the block into another type and names it', async () => {
    const user = userEvent.setup();
    const view = await editorWith('Plans for May');
    await select(view, 0, 5);
    await user.click(await screen.findByRole('button', { name: 'Turn into: Text' }));
    const menu = screen.getByRole('menu', { name: 'Turn into' });
    expect(within(menu).getAllByRole('menuitemradio')).toHaveLength(8);
    await user.click(within(menu).getByRole('menuitemradio', { name: /Heading 2/ }));
    expect(view.state.doc.toString()).toBe('## Plans for May');
    expect(screen.queryByRole('menu')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Turn into: Heading 2' }));
    expect(screen.getByRole('menuitemradio', { name: /Heading 2/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('works from the keyboard and Esc returns to the text', async () => {
    const user = userEvent.setup();
    const view = await editorWith('Plans for May');
    await select(view, 0, 5);
    const bold = await screen.findByRole('button', { name: 'Bold' });
    act(() => bold.focus());
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Italic' })).toHaveFocus();
    await user.keyboard('{End}{Enter}');
    expect(screen.getByRole('menuitemradio', { name: /Heading 1/ })).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');
    expect(view.state.doc.toString()).toBe('- Plans for May');
    expect(screen.getByRole('button', { name: 'Turn into: Bulleted list' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(view.hasFocus).toBe(true);
    expect(toolbar()).toBeNull();
  });
});
