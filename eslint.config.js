import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import importX from 'eslint-plugin-import-x';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const SRC = 'apps/web/src';
const FEATURES = ['board', 'dashboard', 'not-found', 'projects', 'theme'];

// Fronteiras entre camadas (ADR-0003). `no-restricted-paths` compara caminhos já resolvidos, então
// pega o alias (@/features/x/y) e também imports relativos (../../projects/components/y).
const crossFeatureZones = FEATURES.map((feature) => ({
  target: `${SRC}/features/${feature}`,
  from: FEATURES.filter((other) => other !== feature).map((other) => `${SRC}/features/${other}`),
  except: ['./index.ts'],
  message: 'Importe só o index.ts da outra feature (ADR-0003).',
}));

const appToFeatureInternals = {
  target: `${SRC}/app`,
  from: FEATURES.map((feature) => `${SRC}/features/${feature}`),
  except: ['./index.ts'],
  message: 'app/ importa só o index.ts da feature; páginas, via app/lazy-pages.ts (ADR-0003).',
};

const layerZones = [
  {
    target: `${SRC}/features`,
    from: `${SRC}/app`,
    message: 'features/ não importa app/ (ADR-0003).',
  },
  {
    target: `${SRC}/features`,
    from: `${SRC}/data/local`,
    message: 'features/ não importa data/local/; use shared/api e data/repositories (ADR-0003).',
  },
  {
    target: `${SRC}/shared`,
    from: [`${SRC}/features`, `${SRC}/app`],
    message: 'shared/ não importa features/ nem app/ (ADR-0003).',
  },
  {
    target: `${SRC}/data`,
    from: [`${SRC}/shared/api`, `${SRC}/features`, `${SRC}/app`],
    message: 'data/ não importa shared/api/, features/ nem app/ (ADR-0003).',
  },
];

// Query keys como literais quebram a cascata de invalidação em silêncio.
const KEY_METHODS = '(invalidateQueries|cancelQueries|setQueryData|getQueryData|removeQueries)';
const queryKeyLiterals = [
  'Property[key.name="queryKey"] > ArrayExpression',
  `CallExpression[callee.property.name=/^${KEY_METHODS}$/] > ArrayExpression`,
];

export default tseslint.config(
  { ignores: ['**/dist/**', '**/coverage/**', '**/node_modules/**', 'docs/**', '.claude/**'] },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [...tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // Configs que rodam no Node usam um tsconfig próprio (com @types/node), separado do código do browser.
    files: ['apps/web/*.config.ts'],
    languageOptions: {
      parserOptions: {
        projectService: false,
        project: ['./apps/web/tsconfig.node.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
  {
    // Repositórios são assíncronos por contrato (ADR-0002), mesmo sobre localStorage síncrono.
    // O `async` também converte os `throw` síncronos (NotFoundError, ValidationError) em rejeições,
    // que é o que os chamadores e o TanStack Query esperam; sem `await` a regra reclamaria à toa.
    files: ['apps/web/src/data/local/local-*-repository.ts'],
    rules: { '@typescript-eslint/require-await': 'off' },
  },
  {
    // Padrão shadcn: as variantes (cva) ficam junto do componente.
    files: ['apps/web/src/shared/ui/{button,badge}.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    plugins: { 'import-x': importX },
    settings: {
      'import-x/resolver-next': [
        createTypeScriptImportResolver({ project: './apps/web/tsconfig.json' }),
      ],
    },
    rules: {
      'import-x/no-restricted-paths': [
        'error',
        { zones: [...crossFeatureZones, appToFeatureInternals, ...layerZones] },
      ],
      'no-restricted-syntax': [
        'error',
        ...queryKeyLiterals.map((selector) => ({
          selector,
          message: 'Use as fábricas de shared/api/query-keys.ts (projectKeys, taskKeys).',
        })),
      ],
    },
  },
  {
    // Única exceção: as páginas entram por import() dinâmico, fora do index da feature (code splitting).
    files: ['apps/web/src/app/lazy-pages.ts'],
    rules: {
      'import-x/no-restricted-paths': ['error', { zones: [...crossFeatureZones, ...layerZones] }],
    },
  },
  {
    files: ['**/*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.test.{ts,tsx}', '**/test/**', '**/test-helpers.ts'],
    // Testes passam métodos de vi.fn()/spies para expect() sem `this`; a regra daria falso positivo.
    rules: { '@typescript-eslint/unbound-method': 'off' },
  },
  prettier,
);
