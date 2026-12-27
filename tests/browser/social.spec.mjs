import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { origin } from './local-app.mjs';

const button = (page, name) => page.getByRole('button', { name, exact: true });
const link = (page, name) => page.getByRole('link', { name, exact: true });

async function register(page, penName) {
  await page.goto(origin + '/registro');
  await page.getByLabel('Correo', { exact: true }).fill(randomUUID() + '@example.org');
  await page.getByLabel('Seudónimo').fill(penName);
  await page.getByLabel('Contraseña', { exact: true }).fill('test-only-passphrase');
  await button(page, 'Crear cuenta').click();
  await expect(button(page, 'Nuevo borrador')).toBeVisible();
}

async function publish(page, title) {
  await button(page, 'Nuevo borrador').click();
  await page.getByLabel('Título', { exact: true }).fill(title);
  await page.getByLabel('Texto', { exact: true }).fill('Otra ola en la orilla.');
  await expect(page.getByText('Guardado', { exact: true })).toBeVisible();
  await button(page, 'Publicar').click();
  return new URL(await link(page, 'Ver obra publicada').getAttribute('href'), origin).href;
}

test('readers follow, curate and discuss a publication that can subsequently disappear', async ({ browser, page }) => {
  const marker = randomUUID().slice(0, 10);
  const author = 'Mar ' + marker;
  const title = 'Olas ' + marker;
  const reader = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const guest = await browser.newPage({ javaScriptEnabled: false });
  try {
    await register(page, author);
    const original = await publish(page, 'Costa ' + marker);
    await register(reader, 'Sol ' + marker);
    await reader.goto(original);
    await button(reader, 'Guardar en mi estantería').click();
    await expect(button(reader, 'Quitar de mi estantería')).toBeVisible();
    await link(reader, author).click();
    await button(reader, 'Seguir').click();
    await expect(button(reader, 'Dejar de seguir')).toBeVisible();
    await link(reader, 'Ver a quién sigo').click();
    await expect(reader.getByRole('navigation', { name: 'Autores que sigo' })).toContainText(author);
    await link(reader, 'Colecciones').click();
    await reader.getByLabel('Nueva colección').fill('Azul');
    await button(reader, 'Crear colección').click();
    await expect(button(reader, 'Gestionar')).toBeVisible();

    await link(page.getByRole('navigation', { name: 'Navegación principal' }), 'Mis obras').click();
    const work = await publish(page, title);
    await link(reader, 'Avisos').click();
    await expect(link(reader, title)).toHaveCount(1);
    await button(reader, 'Marcar como leído').click();
    await expect(button(reader, 'Marcar como leído')).toHaveCount(0);
    await link(reader, title).click();
    await button(reader, 'Me gusta').click();
    await expect(button(reader, 'Quitar Me gusta')).toBeVisible();
    await button(reader, 'Compartir en mi perfil').click();
    await expect(button(reader, 'Quitar de mi perfil')).toBeVisible();
    await reader.getByText('Añadir a una colección').click();
    await button(reader, 'Azul · Privada').click();
    await expect(reader.getByText('Obra guardada en «Azul».')).toBeVisible();
    const comment = '<b>Una ola</b>';
    await reader.getByLabel('Tu comentario').fill(comment);
    await button(reader, 'Publicar comentario').click();
    await expect(reader.getByText(comment)).toBeVisible();
    const review = await page.context().newPage();
    await review.goto(work);
    await review.getByText('Reportar comentario', { exact: true }).click();
    const report = review.getByRole('region', { name: 'Comentarios' });
    await report.getByLabel('Motivo').fill('Revisar texto ' + marker);
    await button(report, 'Enviar reporte').click();
    await expect(report.getByText('Reporte recibido.')).toBeVisible();
    await review.close();
    await guest.goto(work);
    await expect(guest.getByText(comment)).toBeVisible();
    await expect(guest.getByText('Azul')).toHaveCount(0);
    await expect(guest.getByText('Quitar Me gusta')).toHaveCount(0);

    expect(await reader.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await link(reader, 'Crear o gestionar colecciones').click();
    await button(reader, 'Gestionar').click();
    await reader.getByLabel('Visibilidad').selectOption({ label: 'Pública para cualquiera con el enlace' });
    await button(reader, 'Guardar cambios').click();
    const collection = new URL(await link(reader, 'Ver enlace público').getAttribute('href'), origin).href;
    expect((await guest.goto(collection)).status()).toBe(200);
    await expect(link(guest, title)).toBeVisible();
    await expect(guest.getByText('Costa ' + marker)).toHaveCount(0);
    await link(reader, 'Compartidas').click();
    const profile = new URL(await link(reader, 'mi perfil público').getAttribute('href'), origin).href;
    await guest.goto(profile);
    await expect(link(guest, title)).toBeVisible();
    await expect(link(guest, author)).toBeVisible();
    await expect(guest.getByText('Costa ' + marker)).toHaveCount(0);

    await button(page, 'Retirar obra').click();
    await button(page.getByRole('alertdialog'), 'Retirar obra').click();
    await expect(page.getByRole('heading', { name: 'Editar borrador' })).toBeVisible();
    for (const url of [collection, profile, work]) {
      await guest.goto(url);
      await expect(guest.getByText(title)).toHaveCount(0);
      await expect(guest.getByText(comment)).toHaveCount(0);
    }
    await link(reader, 'Avisos').click();
    await expect(reader.getByText(/Cuando publiquen/)).toBeVisible();
    await link(reader, 'Colecciones').click();
    await button(reader, 'Gestionar').click();
    await reader.getByLabel('Visibilidad').selectOption({ label: 'Privada' });
    await button(reader, 'Guardar cambios').click();
    await expect(link(reader, 'Ver enlace público')).toHaveCount(0);
    expect((await guest.goto(collection)).status()).toBe(404);
  } finally {
    await reader.close();
    await guest.close();
  }
});
