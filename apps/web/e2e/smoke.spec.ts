import { expect, test, type Locator, type Page } from '@playwright/test';

// Cada teste roda em um contexto novo do Playwright: localStorage começa vazio e não vaza entre testes.

async function createProject(page: Page, name: string) {
  await page.goto('/projects');
  await page
    .getByRole('button', { name: /Criar primeiro projeto|Novo projeto/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'Novo projeto' });
  await dialog.getByLabel('Nome').fill(name);
  await dialog.getByRole('button', { name: 'Criar projeto' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('link', { name })).toBeVisible();
}

async function openProject(page: Page, name: string) {
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

async function createTask(page: Page, title: string) {
  await page.getByRole('button', { name: 'Nova tarefa' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nova tarefa' });
  await dialog.getByLabel('Título').fill(title);
  await dialog.getByRole('button', { name: 'Criar tarefa' }).click();
  await expect(dialog).toBeHidden();
}

const column = (page: Page, name: string): Locator =>
  page.getByRole('region', { name: new RegExp(`^${name}`) });
const card = (scope: Locator, title: string): Locator =>
  scope.getByRole('button', { name: title, exact: true });

/** Arrasta com o mouse real; o PointerSensor exige mover alguns pixels antes de ativar. */
async function dragTo(page: Page, handle: Locator, target: Locator) {
  const from = await handle.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error('Alça ou destino sem caixa de layout.');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 20 });
  await page.mouse.up();
}

test('cria um projeto e ele aparece na lista', async ({ page }) => {
  await createProject(page, 'Site novo');
  await expect(page.getByText('0 de 0 tarefas')).toBeVisible();
});

test('cria uma tarefa na coluna A fazer', async ({ page }) => {
  await createProject(page, 'Site novo');
  await openProject(page, 'Site novo');
  await createTask(page, 'Criar protótipo');
  await expect(card(column(page, 'A fazer'), 'Criar protótipo')).toBeVisible();
});

test('arrasta a tarefa com o mouse para Em andamento e ela persiste após recarregar', async ({
  page,
}) => {
  await createProject(page, 'Site novo');
  await openProject(page, 'Site novo');
  await createTask(page, 'Criar protótipo');

  const doing = column(page, 'Em andamento');
  await dragTo(
    page,
    page.getByRole('button', { name: 'Arrastar tarefa Criar protótipo' }),
    doing.getByRole('list', { name: 'Tarefas em Em andamento' }),
  );

  await expect(card(doing, 'Criar protótipo')).toBeVisible();
  await expect(card(column(page, 'A fazer'), 'Criar protótipo')).toHaveCount(0);

  await page.reload();
  await expect(card(column(page, 'Em andamento'), 'Criar protótipo')).toBeVisible();
  await expect(card(column(page, 'A fazer'), 'Criar protótipo')).toHaveCount(0);
});

test('os dados persistem após recarregar e ao voltar pela lista de projetos', async ({ page }) => {
  await createProject(page, 'Site novo');
  await openProject(page, 'Site novo');
  await createTask(page, 'Escrever textos');

  await page.reload();
  await expect(card(column(page, 'A fazer'), 'Escrever textos')).toBeVisible();

  await page.goto('/projects');
  await expect(page.getByRole('link', { name: 'Site novo' })).toBeVisible();
  await expect(page.getByText('0 de 1 tarefa')).toBeVisible();
});

test('alterna o tema para escuro e ele persiste após recarregar', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).not.toHaveClass(/dark/);

  await page.getByRole('button', { name: 'Alterar tema' }).click();
  await page.getByRole('menuitemradio', { name: /escuro/i }).click();
  await expect(html).toHaveClass(/dark/);

  await page.reload();
  await expect(html).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Alterar tema' }).click();
  await expect(page.getByRole('menuitemradio', { name: /escuro/i })).toBeChecked();
});
