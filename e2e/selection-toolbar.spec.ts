import { expect, test } from '@playwright/test';
import { lines, openNewNote } from './helpers';

test.describe('M2 selection toolbar', () => {
  test('appears after a drag, formats, and turns the block into another type', async ({ page }) => {
    const editor = await openNewNote(page);
    await page.keyboard.type('Plans for the weekend');
    const toolbar = page.getByRole('toolbar', { name: 'Format' });

    // Drag across "Plans": hidden while the button is down, shown after release.
    const line = editor.locator('.cm-line').first();
    const box = (await line.boundingBox())!;
    await page.mouse.move(box.x + 1, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 30, box.y + box.height / 2, { steps: 5 });
    await expect(toolbar).toBeHidden();
    await page.mouse.up();
    await expect(toolbar).toBeVisible();

    await toolbar.getByRole('button', { name: 'Bold' }).click();
    await expect.poll(() => lines(page)).toEqual([expect.stringMatching(/^\*\*Pl.*\*\* ?.*$/)]);
    await expect(toolbar.getByRole('button', { name: 'Bold' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // The editor keeps focus while the toolbar is used.
    await expect(editor).toBeFocused();

    await toolbar.getByRole('button', { name: 'Turn into: Text' }).click();
    await page.getByRole('menuitemradio', { name: /Heading 2/ }).click();
    await expect.poll(async () => (await lines(page))[0]).toMatch(/^## \*\*/);
    await expect(toolbar.getByRole('button', { name: 'Turn into: Heading 2' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(toolbar).toBeHidden();
  });
});
