import { expect, test } from '@playwright/test';
import { lines, openNewNote } from './helpers';

test.describe('M2 clickable tasks', () => {
  test('ticks tasks in Read mode and the Split preview', async ({ page }) => {
    await openNewNote(page);
    await page.keyboard.type('Trip\n\n- [ ] Pack', { delay: 10 });
    await expect.poll(() => lines(page)).toEqual(['Trip', '', '- [ ] Pack']);

    await page.getByRole('radio', { name: 'Read' }).click();
    const pack = page.getByRole('checkbox', { name: 'Pack' });
    await pack.click();
    await expect(pack).toBeChecked();
    await expect(page.getByRole('status')).toHaveText('Saved');

    await page.getByRole('radio', { name: 'Split' }).click();
    await expect.poll(async () => (await lines(page))[2]).toBe('- [x] Pack');
    await page.getByRole('checkbox', { name: 'Pack' }).click();
    await expect.poll(async () => (await lines(page))[2]).toBe('- [ ] Pack');
    await expect(page.getByRole('checkbox', { name: 'Pack' })).not.toBeChecked();
  });
});
