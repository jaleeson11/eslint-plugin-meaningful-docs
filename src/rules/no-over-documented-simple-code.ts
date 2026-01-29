import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { shouldPreserve } from '../utils/preservation';
import { getJSDocComment, countJSDocLines, isJSDocComment } from '../utils/jsdoc-parser';

type MessageIds = 'overDocumented' | 'overDocumentedAssignment';

/**
 * Keywords indicating the documentation explains side effects, consequences,
 * or important context that justifies more verbose documentation.
 */
const CONTEXT_KEYWORDS = [
  /cascade/i,
  /automatic(ally)?/i,
  /trigger/i,
  /side[\s-]?effect/i,
  /transaction/i,
  /rollback/i,
  /atomic/i,
  /foreign[\s-]?key/i,
  /constraint/i,
  /\bnull\b/i,        // explains null handling
  /\bvoid\b/i,
  /orphan/i,
  /propagat/i,        // propagate, propagation
  /note:/i,
  /warning:/i,
  /important:/i,
  /caveat/i,
  /careful/i,
  /\bwhen\b.*\bthen\b/i,  // conditional behavior explanation
  /if.*will/i,            // consequence explanation
  /also\s+(delete|update|remove|create)/i, // describes cascading actions
];

/**
 * Check if documentation contains valuable context about side effects or consequences.
 */
function hasValuableContext(docText: string): boolean {
  return CONTEXT_KEYWORDS.some((pattern) => pattern.test(docText));
}

type Options = [
  {
    maxSimpleStatements?: number;
    maxDocLines?: number;
  }
];

const rule: TSESLint.RuleModule<MessageIds, Options> = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow excessive documentation on simple code',
    },
    // Not auto-fixable - requires human judgment
    schema: [
      {
        type: 'object',
        properties: {
          maxSimpleStatements: {
            type: 'number',
            minimum: 1,
            description: 'Maximum statements for code to be considered "simple"',
          },
          maxDocLines: {
            type: 'number',
            minimum: 1,
            description: 'Maximum JSDoc lines allowed for simple code',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      overDocumented:
        'Function has only {{statements}} statement(s) but {{docLines}} lines of documentation. Consider simplifying.',
      overDocumentedAssignment:
        'Simple assignment has excessive documentation.',
    },
  },

  defaultOptions: [{ maxSimpleStatements: 1, maxDocLines: 3 }],

  create(context) {
    const options = context.options[0] || {};
    const maxSimpleStatements = options.maxSimpleStatements ?? 1;
    const maxDocLines = options.maxDocLines ?? 3;
    const sourceCode = context.sourceCode;

    function countStatements(body: TSESTree.BlockStatement | TSESTree.Expression): number {
      if (body.type === 'BlockStatement') {
        return body.body.length;
      }
      // Arrow function with expression body
      return 1;
    }

    /**
     * Calculate complexity score for a function body.
     * Higher score = more complex = more documentation is justified.
     * Uses simple heuristic: check top-level statements for complexity indicators.
     */
    function calculateComplexity(body: TSESTree.BlockStatement | TSESTree.Expression): number {
      if (body.type !== 'BlockStatement') {
        return 1; // Expression body is simple
      }

      let complexity = body.body.length;

      // Check top-level statements for complexity indicators
      for (const statement of body.body) {
        switch (statement.type) {
          case 'TryStatement':
            complexity += 2; // try/catch adds significant complexity
            break;
          case 'IfStatement':
            complexity += 1;
            if (statement.alternate?.type === 'IfStatement') {
              complexity += 1;
            }
            break;
          case 'SwitchStatement':
            complexity += statement.cases.length * 0.5;
            break;
          case 'ForStatement':
          case 'ForInStatement':
          case 'ForOfStatement':
          case 'WhileStatement':
          case 'DoWhileStatement':
            complexity += 1;
            break;
          case 'ThrowStatement':
            complexity += 0.5;
            break;
        }
      }

      return complexity;
    }

    function checkFunction(
      node: TSESTree.FunctionDeclaration | TSESTree.FunctionExpression | TSESTree.ArrowFunctionExpression,
      jsDocNode: TSESTree.Node = node
    ) {
      const jsDocComment = getJSDocComment(jsDocNode, sourceCode);
      if (!jsDocComment) return;

      if (shouldPreserve(jsDocComment.value)) {
        return;
      }

      // Skip if doc contains valuable context (side effects, consequences, warnings)
      if (hasValuableContext(jsDocComment.value)) {
        return;
      }

      const body = node.body;
      const statementCount = countStatements(body);
      const complexity = calculateComplexity(body);
      const docLines = countJSDocLines(jsDocComment);

      // Use complexity-adjusted threshold: simple code has low complexity
      // A function with try/catch or multiple branches is not "simple"
      if (statementCount <= maxSimpleStatements && complexity <= maxSimpleStatements + 1 && docLines > maxDocLines) {
        context.report({
          loc: jsDocComment.loc,
          messageId: 'overDocumented',
          data: {
            statements: String(statementCount),
            docLines: String(docLines),
          },
        });
      }
    }

    function checkVariableDeclaration(node: TSESTree.VariableDeclaration) {
      // Check for simple assignments with excessive comments
      const comments = sourceCode.getCommentsBefore(node);

      for (const comment of comments) {
        if (!isJSDocComment(comment)) continue;

        if (shouldPreserve(comment.value)) continue;

        // Skip if doc contains valuable context (side effects, consequences, warnings)
        if (hasValuableContext(comment.value)) continue;

        const declarator = node.declarations[0];
        if (!declarator || !declarator.init) continue;

        const init = declarator.init;

        if (
          init.type === 'FunctionExpression' ||
          init.type === 'ArrowFunctionExpression'
        ) {
          continue;
        }

        // For simple values, flag excessive JSDoc
        const isSimpleValue =
          init.type === 'Literal' ||
          init.type === 'Identifier' ||
          init.type === 'TemplateLiteral' ||
          (init.type === 'ArrayExpression' && init.elements.length <= 3) ||
          (init.type === 'ObjectExpression' && init.properties.length <= 3);

        if (isSimpleValue && countJSDocLines(comment) > 2) {
          context.report({
            loc: comment.loc,
            messageId: 'overDocumentedAssignment',
          });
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
        const parent = node.parent;
        if (parent.type === 'VariableDeclarator' && parent.parent.type === 'VariableDeclaration') {
          checkFunction(node, parent.parent);
        } else {
          checkFunction(node);
        }
      },

      MethodDefinition(node) {
        if (node.value.type === 'FunctionExpression') {
          checkFunction(node.value, node);
        }
      },

      Property(node) {
        // Handle object methods like { getValue() { return 1; } }
        if (
          node.value.type === 'FunctionExpression' ||
          node.value.type === 'ArrowFunctionExpression'
        ) {
          checkFunction(node.value as TSESTree.FunctionExpression, node);
        }
      },

      VariableDeclaration(node) {
        checkVariableDeclaration(node);
      },
    };
  },
};

export default rule;
