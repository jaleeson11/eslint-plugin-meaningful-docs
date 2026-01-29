import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { shouldPreserve } from '../utils/preservation';
import { removeComment } from '../utils/fixer';

type MessageIds = 'obviousComment';

type Options = [
  {
    patterns?: string[];
  }
];

const DEFAULT_PATTERNS = [
  // Loop patterns
  '^\\s*(loop|iterate|iterating)\\s+(through|over)',
  '^\\s*for\\s+each',
  // Basic operations
  '^\\s*(increment|decrement|increase|decrease)\\s+',
  '^\\s*(set|setting|assign|assigning)\\s+(the\\s+)?(value|variable)',
  '^\\s*(get|getting|retrieve|retrieving)\\s+(the\\s+)?(value|variable)',
  '^\\s*(return|returning)\\s+(the\\s+)?(result|value)',
  '^\\s*(check|checking)\\s+(if|whether)',
  '^\\s*(initialize|initializing|init)\\s+',
  '^\\s*(declare|declaring)\\s+',
  '^\\s*(create|creating)\\s+(a\\s+)?(new\\s+)?(variable|instance|object|array)',
  '^\\s*(call|calling)\\s+(the\\s+)?function',
  '^\\s*(add|adding)\\s+(to\\s+)?(the\\s+)?(array|list|collection)',
  '^\\s*(push|pushing)\\s+(to\\s+)?(the\\s+)?(array|list)',
  '^\\s*(remove|removing)\\s+(from\\s+)?(the\\s+)?(array|list|collection)',
  // Self-evident descriptions
  '^\\s*empty\\s+(function|method|block)',
  '^\\s*(end|close|closing)\\s+(of\\s+)?(the\\s+)?(function|method|block|loop|if)',
  '^\\s*(start|begin|beginning)\\s+(of\\s+)?(the\\s+)?(function|method|block|loop)',
  // Comments that just name the next line
  '^\\s*(variable|constant|const|let|var)\\s+(declaration|definition)',
  '^\\s*function\\s+(declaration|definition)',
  '^\\s*class\\s+(declaration|definition)',
  '^\\s*import\\s+(statement|declaration)',
  '^\\s*export\\s+(statement|declaration)',
  // Skip/continue patterns
  '^\\s*skip\\s+(this|the)?\\s*(line|iteration|item|entry)?\\s*$',
  '^\\s*continue\\s+(to\\s+)?(next|the)?\\s*(iteration|item)?\\s*$',
  '^\\s*break\\s+(out\\s+)?(of\\s+)?(the\\s+)?(loop)?\\s*$',
  // Generic "for X" section markers that don't add value
  '^\\s*for\\s+(regular|normal|standard|default|other)\\s+\\w+\\s*$',
];

const rule: TSESLint.RuleModule<MessageIds, Options> = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow comments that state the obvious',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          patterns: {
            type: 'array',
            items: { type: 'string' },
            description: 'Additional regex patterns to flag as obvious comments',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      obviousComment: 'Comment states the obvious and should be removed.',
    },
  },

  defaultOptions: [{ patterns: [] }],

  create(context) {
    const options = context.options[0] || {};
    const customPatterns = options.patterns || [];

    const allPatterns = [...DEFAULT_PATTERNS, ...customPatterns].map(
      (p) => new RegExp(p, 'i')
    );

    const sourceCode = context.sourceCode;

    return {
      Program() {
        const comments = sourceCode.getAllComments();

        for (const comment of comments) {
          if (comment.type === 'Block' && comment.value.startsWith('*')) {
            continue;
          }

          const text = comment.value.trim();

          if (shouldPreserve(text)) {
            continue;
          }

          // Check against patterns
          const isObvious = allPatterns.some((pattern) => pattern.test(text));

          if (isObvious) {
            context.report({
              loc: comment.loc,
              messageId: 'obviousComment',
              fix(fixer) {
                return removeComment(fixer, comment, sourceCode);
              },
            });
          }
        }
      },
    };
  },
};

export default rule;
