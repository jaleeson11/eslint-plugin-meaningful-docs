import noObviousComments from './rules/no-obvious-comments';
import noAiFillerPhrases from './rules/no-ai-filler-phrases';
import noRedundantFunctionDescription from './rules/no-redundant-function-description';
import noRedundantTypeDocs from './rules/no-redundant-type-docs';
import noOverDocumentedSimpleCode from './rules/no-over-documented-simple-code';
import noRestatingComments from './rules/no-restating-comments';
import noRedundantJsdocParams from './rules/no-redundant-jsdoc-params';

const rules = {
  'no-obvious-comments': noObviousComments,
  'no-ai-filler-phrases': noAiFillerPhrases,
  'no-redundant-function-description': noRedundantFunctionDescription,
  'no-redundant-type-docs': noRedundantTypeDocs,
  'no-over-documented-simple-code': noOverDocumentedSimpleCode,
  'no-restating-comments': noRestatingComments,
  'no-redundant-jsdoc-params': noRedundantJsdocParams,
};

const plugin = {
  meta: {
    name: 'eslint-plugin-meaningful-docs',
    version: '1.0.0',
  },
  rules,
  configs: {} as Record<string, unknown>,
};

// Define configs after plugin is created to allow self-reference
Object.assign(plugin.configs, {
  recommended: {
    plugins: {
      'meaningful-docs': plugin,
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
  strict: {
    plugins: {
      'meaningful-docs': plugin,
    },
    rules: {
      'meaningful-docs/no-obvious-comments': 'error',
      'meaningful-docs/no-ai-filler-phrases': 'error',
      'meaningful-docs/no-redundant-function-description': 'error',
      'meaningful-docs/no-redundant-type-docs': 'error',
      'meaningful-docs/no-over-documented-simple-code': 'error',
      'meaningful-docs/no-restating-comments': 'error',
      'meaningful-docs/no-redundant-jsdoc-params': 'error',
    },
  },
});

export = plugin;
