import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { shouldPreserve } from '../utils/preservation';
import { parseJSDoc, isJSDocComment } from '../utils/jsdoc-parser';
import { removeComment } from '../utils/fixer';

type MessageIds = 'fillerPhrase' | 'entirelyFiller';

type Options = [
  {
    phrases?: string[];
  }
];

const DEFAULT_FILLER_PHRASES = [
  'this function',
  'this method',
  'this class',
  'this module',
  'this component',
  'this hook',
  'this utility',
  'this helper',
  'note that',
  'it should be noted',
  'it is worth noting',
  'please note',
  'importantly',
  'it is important to',
  'it is important that',
  'in order to',
  // Note: "used to" patterns refined - only flag when clearly filler at start of description
  // "Temp ID - used to map dependencies" is fine (explains purpose mid-sentence)
  // "This method is used to save" is filler (should just say "saves")
  'basically',
  'essentially',
  // Note: 'simply' and 'just' removed - too many false positives in legitimate explanations
  // 'simply' often clarifies algorithm behavior, 'just' matches 'adjust'
  'obviously',
  'clearly',
  'as you can see',
  'as mentioned',
  'as stated',
  'the following',
  'below is',
  'above is',
];

const MEANINGLESS_PATTERNS = [
  /^this\s+(function|method|class|module|component|hook)\s+(is\s+)?(used\s+)?(to|for)\s*$/i,
  /^(returns?|gets?|sets?|creates?|handles?|processes?|validates?)\s+(the\s+)?\w+\s*\.?$/i,
];

// "Used to" is only filler when it follows a subject + be-verb at the start
// Flag: "This is used to save..." or "Method is used to..."
const USED_TO_FILLER_PATTERN = /^(this|it|the\s+\w+)\s+(is|are|was|were)\s+used\s+(to|for)\b/i;

const rule: TSESLint.RuleModule<MessageIds, Options> = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow AI-style filler phrases in comments and documentation',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          phrases: {
            type: 'array',
            items: { type: 'string' },
            description: 'Additional filler phrases to detect',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      fillerPhrase: 'Comment contains filler phrase "{{phrase}}" that should be removed.',
      entirelyFiller: 'Comment is entirely filler and should be removed.',
    },
  },

  defaultOptions: [{ phrases: [] }],

  create(context) {
    const options = context.options[0] || {};
    const customPhrases = options.phrases || [];
    const allPhrases = [...DEFAULT_FILLER_PHRASES, ...customPhrases];

    const sourceCode = context.sourceCode;

    function checkComment(comment: TSESTree.Comment) {
      const text = comment.value.trim();

      if (shouldPreserve(text)) {
        return;
      }

      if (isJSDocComment(comment)) {
        const parsed = parseJSDoc(comment);
        if (!parsed || !parsed.description) return;

        checkText(parsed.description, comment);
        return;
      }

      checkText(text, comment);
    }

    function checkText(text: string, comment: TSESTree.Comment) {
      const lowerText = text.toLowerCase();

      for (const pattern of MEANINGLESS_PATTERNS) {
        if (pattern.test(text.trim())) {
          context.report({
            loc: comment.loc,
            messageId: 'entirelyFiller',
            fix(fixer) {
              return removeComment(fixer, comment, sourceCode);
            },
          });
          return;
        }
      }

      if (USED_TO_FILLER_PATTERN.test(text.trim())) {
        context.report({
          loc: comment.loc,
          messageId: 'fillerPhrase',
          data: { phrase: 'is used to' },
        });
        return;
      }

      for (const phrase of allPhrases) {
        const phraseIndex = lowerText.indexOf(phrase.toLowerCase());
        if (phraseIndex !== -1) {
          const withoutPhrase = (
            text.slice(0, phraseIndex) + text.slice(phraseIndex + phrase.length)
          ).trim();

          // If nothing meaningful remains, suggest removing entire comment
          if (withoutPhrase.length < 5 || /^[\s.,;:!?-]*$/.test(withoutPhrase)) {
            context.report({
              loc: comment.loc,
              messageId: 'entirelyFiller',
              fix(fixer) {
                return removeComment(fixer, comment, sourceCode);
              },
            });
          } else {
            context.report({
              loc: comment.loc,
              messageId: 'fillerPhrase',
              data: { phrase },
              // Don't auto-fix partial phrases - too risky
            });
          }
          return; // Only report first issue per comment
        }
      }
    }

    return {
      Program() {
        const comments = sourceCode.getAllComments();
        for (const comment of comments) {
          if (comment.loc.start.line === 1) {
            continue;
          }
          checkComment(comment);
        }
      },
    };
  },
};

export default rule;
