import { usersFactory } from '@test/factories/users';
import { login } from '@test/helpers/auth';
import { expect, test } from '@test/index';

test.describe('Onboarding', () => {
  test('opens import flow from onboarding', async ({ page }) => {
    const { user } = await usersFactory.create();
    await login(page, user);

    await page.goto('/?onboarding');

    const onboardingHeading = page.getByRole('heading', {
      level: 2,
      name: 'Mulai jurnal penerbangan Anda',
    });
    await expect(onboardingHeading).toBeVisible();

    await page.getByRole('button', { name: 'Mulai impor' }).click();

    await expect(onboardingHeading).not.toBeVisible();
    await expect(
      page.getByRole('heading', { level: 3, name: 'Impor' }),
    ).toBeVisible();
  });

  test('opens add flight modal from onboarding', async ({ page }) => {
    const { user } = await usersFactory.create();
    await login(page, user);

    await page.goto('/?onboarding');

    await expect(
      page.getByRole('heading', {
        level: 2,
        name: 'Mulai jurnal penerbangan Anda',
      }),
    ).toBeVisible();

    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Tambah penerbangan' })
      .click();

    await expect(
      page.getByRole('heading', { level: 3, name: 'Penerbangan baru' }),
    ).toBeVisible();
  });
});
