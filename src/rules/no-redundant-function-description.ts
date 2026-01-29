import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { shouldPreserve } from '../utils/preservation';
import {
  parseJSDoc,
  getJSDocComment,
  getFirstSentence,
} from '../utils/jsdoc-parser';
import { isRedundantDescription } from '../utils/text-similarity';
import { removeJSDocComment } from '../utils/fixer';

type MessageIds = 'redundantDescription';

type Options = [
  {
    threshold?: number;
  }
];

const rule: TSESLint.RuleModule<MessageIds, Options> = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow JSDoc descriptions that merely restate the function name',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          threshold: {
            type: 'number',
            minimum: 0,
            maximum: 1,
            description: 'Similarity threshold (0-1) above which descriptions are flagged',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      redundantDescription:
        'JSDoc description "{{description}}" merely restates the function name "{{name}}".',
    },
  },

  defaultOptions: [{ threshold: 0.7 }],

  create(context) {
    const sourceCode = context.sourceCode;

    function checkFunction(
      node: TSESTree.FunctionDeclaration | TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression,
      name: string | null
    ) {
      if (!name) return;

      const jsDocComment = getJSDocComment(node, sourceCode);
      if (!jsDocComment) return;

      const parsed = parseJSDoc(jsDocComment);
      if (!parsed || !parsed.description) return;

      if (shouldPreserve(parsed.description)) {
        return;
      }

      const firstSentence = getFirstSentence(parsed.description);
      if (!firstSentence) return;

      if (isRedundantDescription(name, firstSentence)) {
        context.report({
          loc: jsDocComment.loc,
          messageId: 'redundantDescription',
          data: {
            description: firstSentence.slice(0, 50) + (firstSentence.length > 50 ? '...' : ''),
            name,
          },
          fix(fixer) {
            // Remove the description from the JSDoc
            // This is complex - we need to rebuild the JSDoc without the description
            const lines = jsDocComment.value.split('\n');
            const newLines: string[] = [];
            let inDescription = true;
            let removedDescription = false;

            for (const line of lines) {
              const trimmed = line.replace(/^\s*\*\s?/, '').trim();

              // If we hit a tag, stop removing
              if (trimmed.startsWith('@')) {
                inDescription = false;
              }

              if (inDescription && trimmed && !trimmed.startsWith('@')) {
                // Skip description lines
                removedDescription = true;
                continue;
              }

              newLines.push(line);
            }

            // If we removed something, rebuild the comment
            if (removedDescription) {
              while (
                newLines.length > 1 &&
                newLines[1].replace(/^\s*\*\s?/, '').trim() === ''
              ) {
                newLines.splice(1, 1);
              }

              // If only /** and */ remain with no content, remove entire comment
              const hasContent = newLines.some((line, i) => {
                if (i === 0) return false; // Skip /**
                const content = line.replace(/^\s*\*?\s?/, '').replace(/\*\/\s*$/, '').trim();
                return content && !content.match(/^\/?\*+\/?$/);
              });

              if (!hasContent) {
                return removeJSDocComment(fixer, jsDocComment, sourceCode);
              }

              const newComment = '/*' + newLines.join('\n') + (newLines[newLines.length - 1].includes('*/') ? '' : '*/');
              return fixer.replaceTextRange(jsDocComment.range, newComment);
            }

            return null;
          },
        });
      }
    }

    return {
      FunctionDeclaration(node) {
        checkFunction(node, node.id?.name || null);
      },

      VariableDeclarator(node) {
        if (
          node.init &&
          (node.init.type === 'FunctionExpression' ||
            node.init.type === 'ArrowFunctionExpression') &&
          node.id.type === 'Identifier'
        ) {
          // Get JSDoc from the variable declaration, not the function
          const parent = node.parent;
          if (parent.type === 'VariableDeclaration') {
            const jsDocComment = getJSDocComment(parent, sourceCode);
            if (jsDocComment) {
              const parsed = parseJSDoc(jsDocComment);
              if (parsed?.description && !shouldPreserve(parsed.description)) {
                const firstSentence = getFirstSentence(parsed.description);
                if (firstSentence && isRedundantDescription(node.id.name, firstSentence)) {
                  context.report({
                    loc: jsDocComment.loc,
                    messageId: 'redundantDescription',
                    data: {
                      description: firstSentence.slice(0, 50) + (firstSentence.length > 50 ? '...' : ''),
                      name: node.id.name,
                    },
                  });
                }
              }
            }
          }
        }
      },

      MethodDefinition(node) {
        if (
          node.key.type === 'Identifier' &&
          (node.value.type === 'FunctionExpression' ||
            node.value.type === 'ArrowFunctionExpression' as never)
        ) {
          // JSDoc is attached to MethodDefinition, not the inner FunctionExpression
          const jsDocComment = getJSDocComment(node, sourceCode);
          if (jsDocComment) {
            const parsed = parseJSDoc(jsDocComment);
            if (parsed?.description && !shouldPreserve(parsed.description)) {
              const firstSentence = getFirstSentence(parsed.description);
              const methodName = node.key.name;

              if (isRedundantDescription(firstSentence, methodName)) {
                context.report({
                  loc: jsDocComment.loc,
                  messageId: 'redundantDescription',
                  data: {
                    name: methodName,
                    description: firstSentence,
                  },
                  fix(fixer) {
                    const newLines = jsDocComment.value.split('\n').filter((line) => {
                      const trimmed = line.replace(/^\s*\*?\s?/, '').trim();
                      if (!trimmed || trimmed === '/**' || trimmed === '*/' || trimmed === '*') {
                        return true;
                      }
                      if (trimmed.startsWith('@')) {
                        return true;
                      }
                      return false;
                    });

                    const hasContent = newLines.some((line, i) => {
                      if (i === 0) return false;
                      const content = line.replace(/^\s*\*?\s?/, '').replace(/\*\/\s*$/, '').trim();
                      return content && !content.match(/^\/?\*+\/?$/);
                    });

                    if (!hasContent) {
                      return removeJSDocComment(fixer, jsDocComment, sourceCode);
                    }

                    const newComment = '/*' + newLines.join('\n') + (newLines[newLines.length - 1].includes('*/') ? '' : '*/');
                    return fixer.replaceTextRange(jsDocComment.range, newComment);
                  },
                });
              }
            }
          }
        }
      },

      Property(node) {
        if (
          node.key.type === 'Identifier' &&
          (node.value.type === 'FunctionExpression' ||
            node.value.type === 'ArrowFunctionExpression')
        ) {
          const jsDocComment = getJSDocComment(node, sourceCode);
          if (jsDocComment) {
            const parsed = parseJSDoc(jsDocComment);
            if (parsed?.description && !shouldPreserve(parsed.description)) {
              const firstSentence = getFirstSentence(parsed.description);
              if (firstSentence && isRedundantDescription(node.key.name, firstSentence)) {
                context.report({
                  loc: jsDocComment.loc,
                  messageId: 'redundantDescription',
                  data: {
                    description: firstSentence.slice(0, 50) + (firstSentence.length > 50 ? '...' : ''),
                    name: node.key.name,
                  },
                });
              }
            }
          }
        }
      },
    };
  },
};

export default rule;
