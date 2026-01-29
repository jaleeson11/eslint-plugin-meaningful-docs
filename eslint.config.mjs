import tsParser from '@typescript-eslint/parser';
import meaningfulDocs from './dist/index.js';

export default [
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 2022,
      sourceType: 'module',
    },
    plugins: {
      'meaningful-docs': meaningfulDocs,
    },
    rules: {
      'meaningful-docs/no-obvious-comments': 'warn',
      'meaningful-docs/no-ai-filler-phrases': 'warn',
      'meaningful-docs/no-redundant-function-description': 'warn',
      'meaningful-docs/no-redundant-type-docs': 'warn',
      'meaningful-docs/no-over-documented-simple-code': 'warn',
      'meaningful-docs/no-restating-comments': 'warn',
      'meaningful-docs/no-redundant-jsdoc-params': 'warn',
    },
  },
];
