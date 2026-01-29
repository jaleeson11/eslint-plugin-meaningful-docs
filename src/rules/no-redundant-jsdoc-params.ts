import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { getJSDocComment, parseJSDoc } from '../utils/jsdoc-parser';
import { removeJSDocComment } from '../utils/fixer';

type MessageIds = 'redundantParam' | 'redundantReturns';

const rule: TSESLint.RuleModule<MessageIds, []> = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow @param and @returns in JSDoc when TypeScript types already provide this information',
    },
    fixable: 'code',
    schema: [],
    messages: {
      redundantParam:
        'JSDoc @param "{{name}}" is redundant - TypeScript type annotation already documents this parameter.',
      redundantReturns:
        'JSDoc @returns is redundant - TypeScript return type annotation already documents this.',
    },
  },

  defaultOptions: [],

  create(context) {
    const sourceCode = context.sourceCode;

    function hasTypeAnnotation(param: TSESTree.Parameter): boolean {
      switch (param.type) {
        case 'Identifier':
          return param.typeAnnotation !== undefined;
        case 'AssignmentPattern':
          if (param.left.type === 'Identifier') {
            return param.left.typeAnnotation !== undefined;
          }
          return false;
        case 'RestElement':
          // Type annotation can be on RestElement or on the inner Identifier
          if (param.typeAnnotation !== undefined) {
            return true;
          }
          if (param.argument.type === 'Identifier') {
            return param.argument.typeAnnotation !== undefined;
          }
          return false;
        case 'ObjectPattern':
        case 'ArrayPattern':
          return param.typeAnnotation !== undefined;
        default:
          return false;
      }
    }

    function getParamName(param: TSESTree.Parameter): string | null {
      switch (param.type) {
        case 'Identifier':
          return param.name;
        case 'AssignmentPattern':
          if (param.left.type === 'Identifier') {
            return param.left.name;
          }
          return null;
        case 'RestElement':
          if (param.argument.type === 'Identifier') {
            return param.argument.name;
          }
          return null;
        default:
          return null;
      }
    }

    function checkFunction(
      node:
        | TSESTree.FunctionDeclaration
        | TSESTree.FunctionExpression
        | TSESTree.ArrowFunctionExpression,
      jsDocNode: TSESTree.Node = node
    ) {
      const jsDocComment = getJSDocComment(jsDocNode, sourceCode);
      if (!jsDocComment) return;

      const parsed = parseJSDoc(jsDocComment);
      if (!parsed) return;

      const typedParams = new Map<string, boolean>();
      for (const param of node.params) {
        const name = getParamName(param);
        if (name) {
          typedParams.set(name, hasTypeAnnotation(param));
        }
      }

      const redundantParamNames: string[] = [];
      let hasRedundantReturns = false;

      for (const tag of parsed.tags) {
        if (tag.tag === 'param' && tag.name) {
          const hasType = typedParams.get(tag.name);
          if (hasType) {
            redundantParamNames.push(tag.name);
          }
        }

        if ((tag.tag === 'returns' || tag.tag === 'return') && node.returnType) {
          hasRedundantReturns = true;
        }
      }

      for (const name of redundantParamNames) {
        context.report({
          loc: jsDocComment.loc,
          messageId: 'redundantParam',
          data: { name },
          fix(fixer) {
            return removeTagsFromJSDoc(fixer, jsDocComment, redundantParamNames, hasRedundantReturns, sourceCode);
          },
        });
      }

      if (hasRedundantReturns) {
        context.report({
          loc: jsDocComment.loc,
          messageId: 'redundantReturns',
          fix(fixer) {
            return removeTagsFromJSDoc(fixer, jsDocComment, redundantParamNames, hasRedundantReturns, sourceCode);
          },
        });
      }
    }

    function removeTagsFromJSDoc(
      fixer: TSESLint.RuleFixer,
      comment: TSESTree.Comment,
      paramNames: string[],
      removeReturns: boolean,
      sourceCode: TSESLint.SourceCode
    ): TSESLint.RuleFix | null {
      const lines = comment.value.split('\n');
      const newLines: string[] = [];

      for (const line of lines) {
        const trimmed = line.replace(/^\s*\*?\s?/, '').trim();

        const paramMatch = trimmed.match(/^@param\s+(?:\{[^}]*\}\s+)?(\w+)/);
        if (paramMatch && paramNames.includes(paramMatch[1])) {
          continue;
        }

        if (removeReturns && /^@returns?\b/.test(trimmed)) {
          continue;
        }

        newLines.push(line);
      }

      const hasContent = newLines.some((line) => {
        const content = line.replace(/^\s*\*?\s?/, '').replace(/\*\/\s*$/, '').trim();
        return content && !content.match(/^\/?\*+\/?$/) && content !== '/**';
      });

      if (!hasContent) {
        return removeJSDocComment(fixer, comment, sourceCode);
      }

      // Rebuild JSDoc without the removed tags
      // Remove trailing whitespace-only lines (before the closing */)
      while (newLines.length > 0) {
        const lastLine = newLines[newLines.length - 1];
        if (lastLine.replace(/^\s*\*?\s*$/, '') === '') {
          newLines.pop();
        } else {
          break;
        }
      }

      // Detect the indentation used in the JSDoc
      let baseIndent = '';
      for (const line of newLines) {
        const match = line.match(/^(\s*)\*/);
        if (match) {
          baseIndent = match[1];
          break;
        }
      }

      // Ensure proper closing with consistent indentation
      let newComment = '/*' + newLines.join('\n');
      if (!newComment.includes('*/')) {
        newComment += '\n' + baseIndent + ' */';
      }
      return fixer.replaceTextRange(comment.range, newComment);
    }

    return {
      FunctionDeclaration(node) {
        checkFunction(node);
      },

      FunctionExpression(node) {
        const parent = node.parent;
        if (parent.type === 'MethodDefinition') {
          return;
        }
        if (parent.type === 'Property') {
          checkFunction(node, parent);
        } else {
          checkFunction(node);
        }
      },

      ArrowFunctionExpression(node) {
        const parent = node.parent;
        if (parent.type === 'VariableDeclarator') {
          const grandparent = parent.parent;
          if (grandparent.type === 'VariableDeclaration') {
            checkFunction(node, grandparent);
          }
        } else if (parent.type === 'Property') {
          checkFunction(node, parent);
        } else {
          checkFunction(node);
        }
      },

      MethodDefinition(node) {
        if (
          node.value.type === 'FunctionExpression' ||
          node.value.type === 'TSEmptyBodyFunctionExpression'
        ) {
          checkFunction(node.value as TSESTree.FunctionExpression, node);
        }
      },
    };
  },
};

export default rule;
