import type { Page } from '@playwright/test';
import { airportsFactory } from '@test/factories/airports';
import { flightsFactory } from '@test/factories/flights';
import { usersFactory } from '@test/factories/users';
import { JFK, LHR } from '@test/fixtures/airports';
import { login } from '@test/helpers/auth';
import { expect, test } from '@test/index';

const daysFromNow = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const seedFlights = async (page: Page, flights: [string, string][]) => {
  const { user } = await usersFactory.create();
  const { airport: jfk } = await airportsFactory.getOrCreate(JFK);
  const { airport: lhr } = await airportsFactory.getOrCreate(LHR);
  for (const [flightNumber, date] of flights) {
    await flightsFactory.create({
      userId: user.id,
      flightNumber,
      fromId: jfk.id,
      toId: lhr.id,
      date,
    });
  }
  await login(page, user);
  await page.goto('/flights');
};

const flightList = (page: Page) =>
  page.getByRole('dialog', { name: 'Riwayat penerbangan' });

const flightRow = (page: Page, flightNumber: string) =>
  flightList(page).getByText(flightNumber, { exact: true });

test.describe('Upcoming and past flights', () => {
  test('switches between upcoming and past and remembers the choice', async ({
    page,
  }) => {
    await seedFlights(page, [
      ['BA100', '2024-03-01'],
      ['BA200', daysFromNow(30)],
    ]);
    const list = flightList(page);
    await expect(flightRow(page, 'BA100')).toBeVisible();
    await expect(flightRow(page, 'BA200')).toBeVisible();
    await expect(list.getByRole('tab', { name: 'Semua' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await list.getByRole('tab', { name: 'Mendatang' }).click();
    await expect(
      list.getByRole('heading', {
        name: 'Penerbangan mendatang',
        exact: true,
      }),
    ).toBeVisible();
    await expect(flightRow(page, 'BA200')).toBeVisible();
    await expect(flightRow(page, 'BA100')).toHaveCount(0);

    await list.getByRole('tab', { name: 'Lampau' }).click();
    await expect(flightRow(page, 'BA100')).toBeVisible();
    await expect(flightRow(page, 'BA200')).toHaveCount(0);

    await list.getByRole('tab', { name: 'Mendatang' }).click();
    await page.reload();
    await expect(
      flightList(page).getByRole('tab', { name: 'Mendatang' }),
    ).toHaveAttribute('aria-selected', 'true');
    await expect(flightRow(page, 'BA200')).toBeVisible();
    await expect(flightRow(page, 'BA100')).toHaveCount(0);
  });

  test('statistics follow the chosen view', async ({ page }) => {
    await seedFlights(page, [
      ['BA100', '2024-03-01'],
      ['BA200', daysFromNow(30)],
      ['BA300', daysFromNow(60)],
    ]);
    await flightList(page).getByRole('tab', { name: 'Mendatang' }).click();
    await page.goto('/statistics');

    const statistics = page.getByRole('dialog');
    await expect(
      statistics.getByRole('tab', { name: 'Mendatang' }),
    ).toHaveAttribute('aria-selected', 'true');
    const flightsTotal = statistics
      .getByText('Penerbangan', { exact: true })
      .locator('..');
    await expect(flightsTotal).toMatchAriaSnapshot(
      '- text: /Penerbangan 2 sejak/',
    );

    // All counts upcoming flights too, so there is nothing for a switch to add.
    await statistics.getByRole('tab', { name: 'Semua' }).click();
    await expect(flightsTotal).toMatchAriaSnapshot(
      '- text: /Penerbangan 3 sejak/',
    );
    await expect(statistics.getByRole('switch')).toHaveCount(0);

    await statistics.getByRole('tab', { name: 'Lampau' }).click();
    await expect(flightsTotal).toMatchAriaSnapshot(
      '- text: /Penerbangan 1 sejak/',
    );
  });

  test('offers a way back to all flights when the view is empty', async ({
    page,
  }) => {
    await seedFlights(page, [['BA100', '2024-03-01']]);
    const list = flightList(page);

    await list.getByRole('tab', { name: 'Mendatang' }).click();
    await expect(
      list.getByRole('heading', {
        name: 'Belum ada penerbangan mendatang',
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      list.getByText(
        'Penerbangan yang belum Anda jalani akan tampil di sini hingga tiba.',
      ),
    ).toBeVisible();

    await list
      .getByRole('button', { name: 'Tampilkan semua penerbangan' })
      .click();
    await expect(list.getByRole('tab', { name: 'Semua' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(flightRow(page, 'BA100')).toBeVisible();
  });

  test('hides the tabs when there are no flights', async ({ page }) => {
    const { user } = await usersFactory.create();
    await login(page, user);
    await page.goto('/flights');

    await expect(page.getByText('Belum ada penerbangan')).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Mendatang' })).toHaveCount(0);
  });
});
