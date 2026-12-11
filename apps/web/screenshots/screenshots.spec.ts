import { expect, test, type Locator, type Page } from '@playwright/test';

// Gera as imagens de docs/screenshots usadas no README. Rode com `npm run screenshots`.
// Os dados são semeados no localStorage antes de a página carregar e as datas são relativas a
// "hoje", para sempre existirem tarefas atrasadas e próximas do vencimento.

const OUT_DIR = '../../docs/screenshots';
const DATA_KEY = 'gerenciador-projeto:data';
const THEME_KEY = 'gerenciador-projeto:theme';
const MAIN_PROJECT = 'p-website';

type Theme = 'light' | 'dark';

function dateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function buildEnvelope() {
  const now = new Date().toISOString();
  const project = (
    id: string,
    name: string,
    description: string,
    color: string,
    status: string,
    due: number | null,
  ) => ({
    id,
    name,
    description,
    color,
    status,
    dueDate: due === null ? null : dateOffset(due),
    createdAt: now,
    updatedAt: now,
  });

  type Row = [
    string,
    string,
    'todo' | 'in_progress' | 'done',
    'low' | 'medium' | 'high',
    number | null,
  ];
  const tasksOf = (projectId: string, rows: Row[]) => {
    const counters = { todo: 0, in_progress: 0, done: 0 };
    return rows.map(([title, description, status, priority, due], index) => {
      counters[status] += 1;
      return {
        id: `${projectId}-t${index + 1}`,
        projectId,
        title,
        description,
        status,
        priority,
        dueDate: due === null ? null : dateOffset(due),
        position: counters[status] * 1000,
        createdAt: now,
        updatedAt: now,
      };
    });
  };

  const website: Row[] = [
    ['Definir identidade visual', 'Paleta, tipografia e logotipo aprovados.', 'done', 'high', -10],
    ['Mapear estrutura de páginas', 'Mapa do site com as seções principais.', 'done', 'medium', -6],
    [
      'Escrever textos da home',
      'Texto institucional e chamadas para ação.',
      'in_progress',
      'high',
      -2,
    ],
    [
      'Implementar página de contato',
      'Formulário com validação e envio por e-mail.',
      'in_progress',
      'medium',
      3,
    ],
    ['Otimizar imagens', 'Converter para WebP e aplicar carregamento lazy.', 'todo', 'low', 9],
    ['Configurar analytics', 'Eventos de conversão e painel de métricas.', 'todo', 'medium', -1],
    ['Publicar em produção', 'Deploy, DNS e certificado HTTPS.', 'todo', 'high', 14],
  ];
  const mobile: Row[] = [
    ['Prototipar fluxo de login', 'Telas no Figma com estados de erro.', 'done', 'high', -8],
    ['Integrar autenticação', 'Login com e-mail e biometria.', 'in_progress', 'high', 2],
    ['Notificações push', 'Registrar dispositivos e enviar lembretes.', 'todo', 'medium', 12],
  ];
  const cloud: Row[] = [
    ['Inventariar servidores', 'Lista de serviços e dependências.', 'done', 'medium', -20],
    ['Migrar banco de dados', 'Janela de manutenção aos sábados.', 'in_progress', 'high', -3],
    ['Configurar monitoramento', 'Alertas de latência e erros.', 'todo', 'medium', 6],
    ['Desligar datacenter antigo', 'Após 30 dias de operação estável.', 'todo', 'low', 40],
  ];
  const marketing: Row[] = [
    ['Definir público-alvo', 'Personas e canais prioritários.', 'done', 'medium', -30],
    ['Criar peças da campanha', 'Banners, e-mails e posts.', 'done', 'low', -20],
    ['Lançar campanha', 'Publicação em todos os canais.', 'done', 'high', -15],
    ['Relatório de resultados', 'Consolidar métricas de conversão.', 'done', 'medium', -5],
  ];

  return {
    schemaVersion: 1,
    projects: [
      project(
        'p-website',
        'Website institucional',
        'Novo site da empresa, com blog e página de contato.',
        'blue',
        'active',
        18,
      ),
      project(
        'p-mobile',
        'App mobile',
        'Aplicativo para clientes em iOS e Android.',
        'violet',
        'active',
        45,
      ),
      project(
        'p-cloud',
        'Migração para nuvem',
        'Mover os serviços do datacenter local para a nuvem.',
        'teal',
        'paused',
        60,
      ),
      project(
        'p-marketing',
        'Campanha de marketing',
        'Campanha de lançamento do segundo trimestre.',
        'orange',
        'completed',
        -4,
      ),
    ],
    tasks: [
      ...tasksOf('p-website', website),
      ...tasksOf('p-mobile', mobile),
      ...tasksOf('p-cloud', cloud),
      ...tasksOf('p-marketing', marketing),
    ],
  };
}

async function seed(page: Page, theme: Theme) {
  await page.addInitScript(
    ({ dataKey, themeKey, envelope, themeValue }) => {
      // Só semeia se vazio: assim ações feitas na página sobrevivem a um reload.
      if (localStorage.getItem(dataKey) === null) {
        localStorage.setItem(dataKey, JSON.stringify(envelope));
      }
      localStorage.setItem(themeKey, themeValue);
    },
    { dataKey: DATA_KEY, themeKey: THEME_KEY, envelope: buildEnvelope(), themeValue: theme },
  );
}

async function open(page: Page, path: string, theme: Theme = 'light') {
  await seed(page, theme);
  await page.goto(path);
  // Animações: `reducedMotion` na config e `animations: 'disabled'` no screenshot.
  await expect(page.getByRole('status', { name: 'Carregando página' })).toHaveCount(0);
}

async function shot(page: Page, name: string, fullPage = false) {
  await page.screenshot({ path: `${OUT_DIR}/${name}.png`, fullPage, animations: 'disabled' });
}

const column = (page: Page, name: string): Locator =>
  page.getByRole('region', { name: new RegExp(`^${name}`) });

async function openBoard(page: Page, theme: Theme = 'light') {
  await open(page, `/projects/${MAIN_PROJECT}`, theme);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Website institucional' }),
  ).toBeVisible();
  await expect(
    column(page, 'Em andamento').getByRole('button', {
      name: 'Escrever textos da home',
      exact: true,
    }),
  ).toBeVisible();
}

async function openDashboard(page: Page, theme: Theme) {
  await open(page, '/', theme);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Website institucional').first()).toBeVisible();
}

test('painel claro', async ({ page }) => {
  await openDashboard(page, 'light');
  await shot(page, 'dashboard-light');
});

test('painel escuro', async ({ page }) => {
  await openDashboard(page, 'dark');
  await shot(page, 'dashboard-dark');
});

test('grade de projetos', async ({ page }) => {
  await open(page, '/projects');
  await expect(page.getByRole('link', { name: 'App mobile' })).toBeVisible();
  await shot(page, 'projects');
});

test('diálogo de novo projeto', async ({ page }) => {
  await open(page, '/projects');
  await page.getByRole('button', { name: 'Novo projeto' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo projeto' });
  await dialog.getByLabel('Nome').fill('Redesenho do portal do cliente');
  await dialog
    .getByLabel('Descrição')
    .fill('Nova experiência de acompanhamento de pedidos e suporte.');
  await dialog.getByLabel('Data de entrega').fill(dateOffset(30));
  await expect(dialog.getByLabel('Nome')).toHaveValue('Redesenho do portal do cliente');
  await shot(page, 'project-form');
});

test('quadro claro', async ({ page }) => {
  await openBoard(page);
  await shot(page, 'board');
});

test('quadro escuro', async ({ page }) => {
  await openBoard(page, 'dark');
  await shot(page, 'board-dark');
});

test('diálogo de edição de tarefa', async ({ page }) => {
  await openBoard(page);
  await page.getByRole('button', { name: 'Ações da tarefa Escrever textos da home' }).click();
  await page.getByRole('menuitem', { name: 'Editar' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Título')).toHaveValue('Escrever textos da home');
  await shot(page, 'task-form');
});

test('quadro com filtros ativos', async ({ page }) => {
  await openBoard(page);
  await page.getByLabel('Prioridade').click();
  await page.getByRole('option', { name: 'Alta' }).click();
  await page.getByLabel('Buscar tarefas').fill('p');
  await expect(page.getByRole('status').filter({ hasText: /de \d+ tarefas?/ })).toBeVisible();
  await shot(page, 'board-filtered');
});

test('tarefa sendo arrastada', async ({ page }) => {
  // Viewport mais alto: o quadro inteiro cabe e o arrasto não dispara rolagem automática.
  await page.setViewportSize({ width: 1440, height: 1250 });
  await openBoard(page);
  const handle = page.getByRole('button', {
    name: 'Arrastar tarefa Implementar página de contato',
  });
  const from = await handle.boundingBox();
  const target = await column(page, 'Concluído').getByRole('list').boundingBox();
  if (!from || !target) throw new Error('Alça ou coluna sem caixa de layout.');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, { steps: 5 });
  await page.mouse.move(target.x + target.width / 2, target.y + 120, { steps: 20 });
  await shot(page, 'drag');
  await page.mouse.up();
});

test('versão mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDashboard(page, 'light');
  await shot(page, 'mobile');
});
