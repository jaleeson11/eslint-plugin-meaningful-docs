import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { shouldPreserve } from '../utils/preservation';
import { parseJSDoc, getJSDocComment } from '../utils/jsdoc-parser';
import { isRedundantParamDescription, splitIdentifier } from '../utils/text-similarity';

type MessageIds = 'redundantParam' | 'redundantReturns';

type Options = [
  {
    allowDescriptiveParams?: boolean;
  }
];

const rule: TSESLint.RuleModule<MessageIds, Options> = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow @param and @returns tags that merely restate TypeScript types',
    },
    fixable: 'code',
    schema: [
      {
        type: 'object',
        properties: {
          allowDescriptiveParams: {
            type: 'boolean',
            description: 'Allow @param tags that add meaningful description beyond the type',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      redundantParam:
        '@param {{name}} merely restates the type. TypeScript already documents this.',
      redundantReturns:
        '@returns merely restates the return type. TypeScript already documents this.',
    },
  },

  defaultOptions: [{ allowDescriptiveParams: true }],

  create(context) {
    const options = context.options[0] || {};
    const allowDescriptiveParams = options.allowDescriptiveParams ?? true;
    const sourceCode = context.sourceCode;

    function getFunctionParams(
      node: TSESTree.FunctionDeclaration | TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression
    ): Map<string, string | undefined> {
      const params = new Map<string, string | undefined>();

      for (const param of node.params) {
        if (param.type === 'Identifier') {
          const typeName = param.typeAnnotation
            ? sourceCode.getText(param.typeAnnotation.typeAnnotation)
            : undefined;
          params.set(param.name, typeName);
        } else if (param.type === 'AssignmentPattern' && param.left.type === 'Identifier') {
          const typeName = param.left.typeAnnotation
            ? sourceCode.getText(param.left.typeAnnotation.typeAnnotation)
            : undefined;
          params.set(param.left.name, typeName);
        } else if (param.type === 'RestElement' && param.argument.type === 'Identifier') {
          const typeName = param.typeAnnotation
            ? sourceCode.getText(param.typeAnnotation.typeAnnotation)
            : undefined;
          params.set(param.argument.name, typeName);
        }
      }

      return params;
    }

    function getReturnType(
      node: TSESTree.FunctionDeclaration | TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression
    ): string | undefined {
      if (node.returnType) {
        return sourceCode.getText(node.returnType.typeAnnotation);
      }
      return undefined;
    }

    function checkFunction(
      node: TSESTree.FunctionDeclaration | TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression,
      jsDocNode: TSESTree.Node = node
    ) {
      const jsDocComment = getJSDocComment(jsDocNode, sourceCode);
      if (!jsDocComment) return;

      const parsed = parseJSDoc(jsDocComment);
      if (!parsed) return;

      const params = getFunctionParams(node);
      const returnType = getReturnType(node);

      for (const tag of parsed.tags) {
        if (tag.tag === 'param' && tag.name) {
          const typeName = params.get(tag.name);

          if (typeName !== undefined) {
            if (tag.description && shouldPreserve(tag.description)) {
              continue;
            }

            if (allowDescriptiveParams && tag.description) {
              if (!isRedundantParamDescription(tag.name, typeName, tag.description)) {
                continue; // Description adds value, don't flag
              }
            }

            if (!tag.description || isRedundantParamDescription(tag.name, typeName, tag.description)) {
              context.report({
                loc: jsDocComment.loc,
                messageId: 'redundantParam',
                data: { name: tag.name },
              });
            }
          }
        }

        if ((tag.tag === 'returns' || tag.tag === 'return') && returnType) {
          if (tag.description && shouldPreserve(tag.description)) {
            continue;
          }

          const returnWords = splitIdentifier(returnType);
          const descWords = tag.description
            ? tag.description.toLowerCase().split(/\s+/).filter(w => w.length > 2)
            : [];

          // If description is empty or just restates return type
          if (
            !tag.description ||
            descWords.every(
              (w) =>
                returnWords.includes(w) ||
                ['the', 'a', 'an', 'return', 'returns', 'value', 'result', 'object', 'data'].includes(w)
            )
          ) {
            context.report({
              loc: jsDocComment.loc,
              messageId: 'redundantReturns',
            });
          }
        }
      }
    }

    return {
      FunctionDeclaration(node) {
        checkFunction(node);
      },

      FunctionExpression(node) {
        if (node.parent.type === 'MethodDefinition') {
          return;
        }
        checkFunction(node);
      },

      ArrowFunctionExpression(node) {
        // For arrow functions in variable declarations, check JSDoc on parent
        const parent = node.parent;
        if (parent.type === 'VariableDeclarator' && parent.parent.type === 'VariableDeclaration') {
          checkFunction(node, parent.parent);
        } else {
          checkFunction(node);
        }
      },

      MethodDefinition(node) {
        if (
          node.value.type === 'FunctionExpression'
        ) {
          checkFunction(node.value, node);
        }
      },
    };
  },
};

export default rule;
