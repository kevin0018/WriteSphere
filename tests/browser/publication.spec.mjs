import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { origin } from './local-app.mjs';

test('a work is readable without JavaScript until the author withdraws it', async ({ browser, page }) => {
  const marker = randomUUID().slice(0, 12);
  const title = 'Poema de prueba ' + marker;
  const author = 'Autora ' + marker;
  const verse = 'Un verso frente al mar.';
  const publicContext = await browser.newContext({ javaScriptEnabled: false });
  try {
    const reader = await publicContext.newPage();

    await page.goto(origin + '/registro');
    await page.getByLabel('Correo', { exact: true }).fill(marker + '@example.org');
    await page.getByLabel('Seudónimo', { exact: true }).fill(author);
    await page.getByLabel('Contraseña', { exact: true }).fill('test-only-passphrase');
    await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();

    await page.getByRole('button', { name: 'Nuevo borrador' }).click();
    await page.getByLabel('Título', { exact: true }).fill(title);
    await page.getByLabel('Texto', { exact: true }).fill(verse);
    await expect(page.getByText('Guardado', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();

    const href = await page.getByRole('link', { name: 'Ver obra publicada' }).getAttribute('href');
    expect(href).toMatch(/^\/obras\//);
    const publicUrl = new URL(href, origin).href;
    expect((await reader.goto(publicUrl)).status()).toBe(200);
    await expect(reader.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(reader.getByRole('link', { name: author, exact: true })).toBeVisible();
    await expect(reader.getByText(verse, { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Retirar obra', exact: true }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Retirar obra', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Editar borrador' })).toBeVisible();

    expect((await reader.goto(publicUrl)).status()).toBe(404);
    await expect(reader.getByRole('heading', { name: 'Página no disponible' })).toBeVisible();
    await expect(reader.getByText(verse, { exact: true })).toHaveCount(0);
  } finally {
    await publicContext.close();
  }
});
