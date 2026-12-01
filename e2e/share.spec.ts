import { expect, test } from '@playwright/test';
import { openNewNote } from './helpers';

test.describe('M3 share link', () => {
  test('a copied link opens the note on another device, which can save it', async ({
    page,
    browser,
  }) => {
    // Keep what Share link copies (no clipboard permission in a headless run).
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text: string) => {
            (window as unknown as { copied: string }).copied = text;
          },
        },
      });
    });
    await openNewNote(page);
    await page.keyboard.type('# Lisbon plan\n\nDay one: Alfama', { delay: 5 });
    await page.getByRole('button', { name: 'Share link' }).click();
    await expect(page.getByText('Link copied.', { exact: false })).toBeVisible();
    const url = await page.evaluate(() => (window as unknown as { copied: string }).copied);
    expect(url).toContain('#md=');

    // Someone else: a fresh browser with no notes of theirs but the welcome note.
    const other = await browser.newContext();
    const friend = await other.newPage();
    await friend.goto(url);
    await expect(friend.getByRole('heading', { level: 1, name: 'Lisbon plan' })).toBeVisible();
    await expect(friend.getByText('Shared note')).toBeVisible();
    await expect(friend.getByRole('button', { name: /^Lisbon plan/ })).toHaveCount(0);

    await friend.getByRole('button', { name: 'Save to my notes' }).click();
    await expect(friend.getByRole('button', { name: /^Lisbon plan/ })).toBeVisible();
    await expect(friend.getByText('Shared note')).toHaveCount(0);
    expect(new URL(friend.url()).hash).toBe('');
    await other.close();
  });
});
