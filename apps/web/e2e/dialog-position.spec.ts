import { expect, test, type Locator, type Page } from '@playwright/test';

// O jsdom não calcula layout, então a posição dos diálogos só pode ser verificada num navegador real.

async function expectCenteredInViewport(page: Page, dialog: Locator) {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('Viewport indefinido.');

  // Espera a animação de entrada terminar: o deslocamento duplicado só aparece no estado final.
  await expect
    .poll(() =>
      dialog.evaluate((el) => el.getAnimations().every((a) => a.playState === 'finished')),
    )
    .toBe(true);

  const box = await dialog.boundingBox();
  if (!box) throw new Error('Diálogo sem caixa de layout.');

  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);

  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  expect(Math.abs(centerX - viewport.width / 2)).toBeLessThanOrEqual(2);
  expect(Math.abs(centerY - viewport.height / 2)).toBeLessThanOrEqual(2);
}

test('regressão #dialogo-deslocado: diálogo de novo projeto fica inteiro dentro da viewport', async ({
  page,
}) => {
  await page.goto('/projects');
  await page
    .getByRole('button', { name: /Criar primeiro projeto|Novo projeto/ })
    .first()
    .click();
  await expectCenteredInViewport(page, page.getByRole('dialog', { name: 'Novo projeto' }));
});

test('regressão #dialogo-deslocado: diálogo de confirmação de exclusão fica centralizado', async ({
  page,
}) => {
  await page.goto('/projects');
  await page
    .getByRole('button', { name: /Criar primeiro projeto|Novo projeto/ })
    .first()
    .click();
  const form = page.getByRole('dialog', { name: 'Novo projeto' });
  await form.getByLabel('Nome').fill('Site novo');
  await form.getByRole('button', { name: 'Criar projeto' }).click();
  await expect(form).toBeHidden();

  await page.getByRole('button', { name: 'Ações do projeto Site novo' }).click();
  await page.getByRole('menuitem', { name: 'Excluir' }).click();
  await expectCenteredInViewport(page, page.getByRole('alertdialog'));
});
