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
      page.getByRole('heading', { name: 'Atlas penerbangan Indonesia' }),
    ).toBeVisible();
    await expect(page.getByLabel('Lapisan peta')).toHaveValue('official');
    await expect(page.locator('#metrics')).toContainText('Bandara acuan');
    await expect(page.locator('#metrics')).toContainText('CGK');
    await expect(page.getByLabel('Bandara laporan')).toHaveValue('CGK');
    await page
      .getByLabel('Bandara tujuan', { exact: true })
      .selectOption('DPS');
    await expect(page.locator('#rank')).toContainText('CGK → DPS');
    await page.getByLabel('Bandara tujuan', { exact: true }).selectOption('');
    await page.getByLabel('Lapisan peta').selectOption('adsb');
    await expect(page.locator('#summary-source')).toContainText('ADS-B.LOL');
    await page.getByLabel('Lapisan peta').selectOption('routes');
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
    if (width === 1440) {
      await page
        .getByRole('button', { name: 'Tampilkan semua hasil di peta' })
        .click();
      const map = page.locator('#map');
      await expect(map).toHaveAttribute('data-basemap', 'positron');
      const bounds = (await map.boundingBox())!;
      const tooltip = map.locator('.route-tooltip');
      const midX = bounds.x + bounds.width / 2;
      const midY = bounds.y + bounds.height / 2;
      await page.evaluate(
        (y) => window.scrollBy(0, y),
        Math.max(0, midY - 490),
      );
      const visible = (await map.boundingBox())!;
      for (let dy = -26; dy <= 26 && !(await tooltip.isVisible()); dy += 2) {
        await page.mouse.move(midX, visible.y + visible.height / 2 + dy);
      }
      await expect(tooltip).toContainText('estimasi lingkaran besar');
      if (process.env.IJT_SCREENSHOTS)
        await map.screenshot({
          path: process.env.IJT_SCREENSHOTS + '/routes-light.png',
        });
      await page.getByRole('button', { name: 'Mode gelap' }).click();
      await expect(map).toHaveAttribute('data-basemap', 'dark');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      if (process.env.IJT_SCREENSHOTS)
        await map.screenshot({
          path: process.env.IJT_SCREENSHOTS + '/routes-dark.png',
        });
      await page.getByRole('button', { name: 'Mode gelap' }).click();
      await expect(map).toHaveAttribute('data-basemap', 'positron');
    }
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
    await page
      .getByText('Data Indonesia · Soekarno-Hatta (CGK / WIII)', {
        exact: true,
      })
      .click();
    await expect(page.locator('#official-time')).toContainText(' WIB');
    await expect(page.getByLabel('Lapisan peta')).toHaveValue('routes');
    await page.getByLabel('Lapisan peta').selectOption('official');
    await page.getByLabel('Cakupan rute').selectOption('domestik');
    await expect(page.locator('#official-rows tr').first()).toContainText(
      'Domestik',
    );
    await page.getByLabel('Cakupan rute').selectOption('internasional');
    await expect(page.locator('#official-rows tr').first()).toContainText(
      'Internasional',
    );
    await page.getByRole('button', { name: 'Fokus ke CGK di peta' }).click();
    await expect(page.getByLabel('Lapisan peta')).toHaveValue('official');
    await expect(page.locator('#legend')).toContainText(
      'Jaringan terdaftar DJPU',
    );
    await expect(page.getByText('65 dari 65 penerbangan contoh.')).toBeHidden();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 1440 && process.env.IJT_SCREENSHOTS) {
      await page
        .waitForLoadState('networkidle', { timeout: 10000 })
        .catch(() => {});
      await page
        .locator('#map')
        .screenshot({ path: process.env.IJT_SCREENSHOTS + '/network-cgk.png' });
    }
    expect(errors).toEqual([]);
    console.log(width + ' px · peta, lapisan, penyaring, dan tabel lulus');
    await page.close();
  }
} finally {
  await browser.close();
}
