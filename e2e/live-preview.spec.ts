import { expect, test } from '@playwright/test';
import { lines, openNewNote } from './helpers';

test.describe('M4 live preview', () => {
  test('hides markers away from the cursor; Show syntax shows them all', async ({ page }) => {
    await openNewNote(page);
    await page.keyboard.type('## Trip\n\nPack **light** and see [Alfama](https://example.com)', {
      delay: 5,
    });
    // The cursor sits in the last line's link, so its markers show; the heading's do not.
    await expect
      .poll(() => lines(page))
      .toEqual(['Trip', '', 'Pack light and see [Alfama](https://example.com)']);

    await page.keyboard.press('ControlOrMeta+Home');
    await expect.poll(() => lines(page)).toEqual(['## Trip', '', 'Pack light and see Alfama']);

    await page.keyboard.press('ControlOrMeta+/');
    await expect
      .poll(() => lines(page))
      .toEqual(['## Trip', '', 'Pack **light** and see [Alfama](https://example.com)']);
  });
});
