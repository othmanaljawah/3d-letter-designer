// ESLint (flat config). Run with `npm run lint`; CI runs it before the tests.
import js from '@eslint/js';
import globals from 'globals';

export default [
  // third-party copies are checked upstream, not here
  { ignores: ['vendor/**', 'node_modules/**'] },

  js.configs.recommended,

  // the app: ES modules in the browser
  {
    files: ['*.js', 'models/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser },
  },
  // the in-page suite is injected as a classic script, and defines window.runSuite
  {
    files: ['tests/regression.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: globals.browser },
  },
  // the headless runner and this config run in Node
  {
    files: ['tests/run.mjs', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.node },
  },

  {
    rules: {
      'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none', ignoreRestSiblings: true }],
      eqeqeq: ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
    },
  },
];
