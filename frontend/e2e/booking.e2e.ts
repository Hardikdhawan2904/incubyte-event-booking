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

test('the door checks a booked ticket in once', async ({ page, browser }) => {
  const email = `e2e-door-${Date.now()}@example.com`
  await page.goto('/register')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill('Secret123!')
  await page.getByLabel('Confirm password').fill('Secret123!')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByRole('article').filter({ hasText: 'Kerala Blasters' }).getByRole('button', { name: 'Book' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /^Book 1 ticket/ }).click()
  await page.getByRole('link', { name: 'View your tickets' }).click()
  const ticket = page.getByRole('listitem').filter({ hasText: 'Kerala Blasters vs Bengaluru FC' })
  await expect(ticket.getByRole('img', { name: 'QR code to check in this ticket' })).toBeVisible()
  const code = (await ticket.getByText(/^[\w-]{20,}$/).textContent())!.trim()

  // The door: the seeded demo admin, in a separate browser session.
  const door = await (await browser.newContext()).newPage()
  await door.goto('/login')
  await door.getByLabel('Email').fill('admin@example.com')
  await door.getByLabel('Password', { exact: true }).fill('Admin123!')
  await door.getByRole('button', { name: 'Log in' }).click()
  await expect(door.getByRole('link', { name: /Box office|Admin/i })).toBeVisible()

  await door.goto(`/admin/check-in/${code}`)
  await expect(door.getByRole('heading', { name: 'Valid ticket' })).toBeVisible()
  await door.getByRole('button', { name: 'Check in' }).click()
  await expect(door.getByRole('heading', { name: 'Checked in' })).toBeVisible()

  // A second scan, typed into Box office this time.
  await door.goto('/admin')
  await door.getByLabel('Ticket code').fill(code)
  await door.getByRole('button', { name: 'Find ticket' }).click()
  await expect(door.getByRole('heading', { name: 'Already checked in' })).toBeVisible()
  await expect(door.getByRole('button', { name: 'Check in' })).toHaveCount(0)

  await page.reload()
  await expect(ticket).toContainText('Checked in')
})
