import { chromium, expect } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:4177/izin-jam-terbang/';
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  for (const width of [320, 375, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const response = await page.goto(url);
    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole('heading', { name: 'Atlas penerbangan' }),
    ).toBeVisible();
    await expect(
      page.getByText('65 dari 65 penerbangan contoh.'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Perbesar peta' }),
    ).toBeVisible({ timeout: 25000 });
    await expect(page.getByText('Memuat peta…')).toBeHidden({ timeout: 25000 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    await page.getByLabel('Tahun', { exact: true }).selectOption('2019');
    await page.getByLabel('Maskapai', { exact: true }).selectOption('BAW');
    await page.getByLabel('Bandara acuan').selectOption('CPH');
    await expect(page.getByText('2 dari 65 penerbangan contoh.')).toBeVisible();
    await expect(page.locator('#journal tr')).toHaveCount(2);
    await page.getByLabel('Jangkauan').selectOption('1000');
    await expect(page.locator('#hubs tr').first()).toBeVisible();
    await page.getByLabel('Lapisan peta').selectOption('network');
    await expect(page.getByText(/Ukuran simpul menunjukkan/)).toBeVisible();
    await page.getByLabel('Lapisan peta').selectOption('routes');
    await expect(
      page.getByText(/Garis menunjukkan jalur lingkaran besar/),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Atur ulang' }).click();
    await expect(
      page.getByText('65 dari 65 penerbangan contoh.'),
    ).toBeVisible();
    await expect(
      page.getByText(
        /Lapisan visual tidak dapat digambar|Peta tidak dapat dimuat/,
      ),
    ).toBeHidden();
    expect(errors).toEqual([]);
    console.log(width + ' px · peta, lapisan, penyaring, dan tabel lulus');
    await page.close();
  }
} finally {
  await browser.close();
}
