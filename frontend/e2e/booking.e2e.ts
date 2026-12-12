import { expect, test } from '@playwright/test'

test('a new customer registers, books a ticket and cancels it', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`

  await page.goto('/register')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('Secret123!')
  await page.getByLabel('Confirm password').fill('Secret123!')
  await page.getByRole('button', { name: 'Create account' }).click()

  await page.getByRole('article').filter({ hasText: 'Kerala Blasters' }).getByRole('button', { name: 'Book' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Book 1 ticket/ }).click()
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.getByRole('link', { name: 'View your tickets' }).click()
  await expect(page.getByRole('heading', { name: 'Your tickets' })).toBeVisible()
  const booking = page.getByRole('listitem').filter({ hasText: 'Kerala Blasters vs Bengaluru FC' })
  await expect(booking).toContainText('Confirmed')
  await booking.getByRole('button', { name: 'Cancel tickets' }).click()
  await booking.getByRole('button', { name: 'Yes, cancel' }).click()
  await expect(booking).toContainText('Cancelled')
  await expect(booking.getByRole('button', { name: 'Cancel tickets' })).toHaveCount(0)
})
