import { expect, type Page } from '@playwright/test';

/** The editor's lines as text, top to bottom. */
export async function lines(page: Page) {
  return page.locator('.cm-content .cm-line').allTextContents();
}

/**
 * Opens the app, makes a new note and waits until its editor has focus; returns the editor.
 * `showSyntax`: every Markdown marker stays visible (live preview hides them away from the cursor),
 * so `lines()` reads the Markdown source.
 */
export async function openNewNote(page: Page, { showSyntax = false } = {}) {
  await page.goto('/');
  await page.getByRole('button', { name: 'New note' }).click();
  const editor = page.getByRole('textbox', { name: 'Note' });
  await expect(editor).toBeFocused();
  if (showSyntax) {
    await page.keyboard.press('ControlOrMeta+/');
    await expect(page.getByRole('button', { name: 'Show syntax' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  }
  return editor;
}
