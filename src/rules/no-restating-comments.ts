import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import { shouldPreserve } from '../utils/preservation';
import { removeComment } from '../utils/fixer';
import { COMMON_WORDS, splitIdentifier } from '../utils/text-similarity';

type MessageIds = 'restatingComment';

type Options = [
  {
    threshold?: number;
  }
];

// Common comment prefixes that don't add meaning
const COMMENT_PREFIXES = [
  /^check\s+(if|whether)\s+/i,
  /^see\s+if\s+/i,
  /^verify\s+(that|if)?\s*/i,
  /^ensure\s+(that|if)?\s*/i,
  /^make\s+sure\s+(that|if)?\s*/i,
  /^handle\s+(the\s+)?case\s+(where|when|if)\s+/i,
  /^if\s+/i,
  /^when\s+/i,
  /^mark\s+(as\s+)?/i,
  /^set\s+(the\s+)?/i,
  /^update\s+(the\s+)?/i,
  /^assign\s+(the\s+)?/i,
  /^get\s+(the\s+)?/i,
  /^return\s+(the\s+)?/i,
  /^safety\s+check:?\s*/i,
  /^clear\s+(the\s+)?/i,
  /^reset\s+(the\s+)?/i,
  /^parse\s+(the\s+)?/i,
  /^retry\s+(the\s+)?/i,
  /^remove\s+(the\s+)?/i,
  /^any\s+other\s+/i,
  /^for\s+(the\s+)?\w+\s*(comments?|cases?|values?|items?|elements?)?\s*$/i,
  /^skip\s+(if\s+|when\s+|this\s+)?/i,
  /^collect\s+(all\s+|the\s+)?/i,
];

/**
 * Verb-to-code pattern mapping.
 * If comment contains the verb AND the code matches the pattern, it's likely restating.
 */
const VERB_CODE_PATTERNS: Array<{ verbs: RegExp; codePatterns: RegExp[] }> = [
  {
    verbs: /\b(check|verify|ensure|validate|safety)\b/i,
    codePatterns: [
      /^\s*if\s*\(/,
      /\?\s*.*:/,  // ternary
      /\|\|/,      // logical or (default value check)
      /&&/,        // logical and (guard check)
    ],
  },
  {
    verbs: /\b(skip|ignore|bypass)\b/i,
    codePatterns: [
      /\bcontinue\b/,
      /\breturn\b/,
    ],
  },
  {
    verbs: /\b(collect|gather|accumulate)\b/i,
    codePatterns: [
      /=\s*\[\]/,
      /\.push\(/,
      /\.concat\(/,
    ],
  },
  {
    verbs: /\b(parse|parsing)\b/i,
    codePatterns: [
      /JSON\.parse/,
      /parseInt|parseFloat/,
      /\.parse\(/,
      /new\s+(URL|Date|RegExp)\(/,
    ],
  },
  {
    verbs: /\b(clear|reset|nullify|empty)\b/i,
    codePatterns: [
      /=\s*(null|undefined)\b/,
      /=\s*(\[\]|\{\}|''|"")/,
      /\.clear\(/,
      /\.reset\(/,
      /\.length\s*=\s*0/,
    ],
  },
  {
    verbs: /\b(return|send|respond)\b/i,
    codePatterns: [
      /^\s*return\s/,
      /\.send\(/,
      /\.json\(/,
      /\.respond\(/,
    ],
  },
  {
    verbs: /\b(throw|raise|error)\b/i,
    codePatterns: [
      /^\s*throw\s/,
      /throw\s+new\s/,
    ],
  },
  {
    verbs: /\b(await|wait)\b/i,
    codePatterns: [
      /await\s/,
      /\.then\(/,
    ],
  },
  {
    verbs: /\b(loop|iterate|traverse|each)\b/i,
    codePatterns: [
      /for\s*\(/,
      /\.forEach\(/,
      /\.map\(/,
      /while\s*\(/,
      /for\s+.*\s+of\s/,
      /for\s+.*\s+in\s/,
    ],
  },
  {
    verbs: /\b(create|initialize|init|construct|build|make)\b/i,
    codePatterns: [
      /new\s+\w+/,
      /=\s*\{/,
      /=\s*\[/,
      /\.create\(/,
      /\.build\(/,
    ],
  },
  {
    verbs: /\b(filter|remove|exclude|keep)\b/i,
    codePatterns: [
      /\.filter\(/,
      /\.reject\(/,
      /\.remove\(/,
    ],
  },
  {
    verbs: /\b(sort|order)\b/i,
    codePatterns: [
      /\.sort\(/,
      /\.orderBy\(/,
    ],
  },
  {
    verbs: /\b(map|transform|convert)\b/i,
    codePatterns: [
      /\.map\(/,
      /\.reduce\(/,
      /\.from\(/,
      /as\s+\w+/,           // type casting
      /To[A-Z]\w*\(/,       // toJSON, toString, toArray, etc.
      /from[A-Z]\w*\(/,     // fromJSON, fromString, etc.
    ],
  },
  {
    verbs: /\b(log|print|debug|console)\b/i,
    codePatterns: [
      /console\.(log|warn|error|info|debug)/,
      /logger\./,
      /\.log\(/,
    ],
  },
  {
    verbs: /\b(increment|increase|add\s+to)\b/i,
    codePatterns: [
      /\+\+/,
      /\+=\s*\d/,
    ],
  },
  {
    verbs: /\b(decrement|decrease|subtract)\b/i,
    codePatterns: [
      /--/,
      /-=\s*\d/,
    ],
  },
  {
    verbs: /\b(assign|set)\b/i,
    codePatterns: [
      /\w+\s*=\s*[^=]/,
    ],
  },
  {
    verbs: /\b(generate|create|produce)\b/i,
    codePatterns: [
      /generate\w*\(/i,
      /create\w*\(/i,
      /uuid|nanoid|random/i,
      /Date\.now\(/,
      /Math\.random\(/,
      /crypto\./,
    ],
  },
  {
    verbs: /\b(fetch|load|retrieve|get)\b/i,
    codePatterns: [
      /fetch\(/,
      /\.get\w*\(/,         // get, getItem, getElementById, etc.
      /\.load\(/,
      /\.find\(/,
      /\.query\(/,
      /\.read\w*\(/,        // read, readFile, readFileSync, etc.
      /\.stat\(/,           // fs.stat for file info
      /axios\./,
      /await\s+\w+\(/,
    ],
  },
  {
    verbs: /\b(save|store|persist|write)\b/i,
    codePatterns: [
      /\.save\(/,
      /\.store\(/,
      /\.write\w*\(/,       // write, writeFile, writeFileSync, etc.
      /\.set\(/,
      /\.put\(/,
      /\.insert\(/,
      /\.update\(/,
      /localStorage\./,
      /sessionStorage\./,
      /fs\.write/,          // fs.writeFile, fs.writeFileSync
    ],
  },
  {
    verbs: /\b(update|modify|change)\b/i,
    codePatterns: [
      /\.update\(/,
      /\.set\(/,
      /\.patch\(/,
      /\.modify\(/,
      /setState\(/,
      /\w+\s*=\s*[^=]/,
      /\+\+/,
      /--/,
      /\+=|-=/,             // compound assignment
    ],
  },
  {
    verbs: /\b(delete|remove|destroy|cleanup|clean)\b/i,
    codePatterns: [
      /\.delete\(/,
      /\.remove\(/,
      /\.destroy\(/,
      /\.dispose\(/,
      /\.cleanup\(/,
      /\.clean\(/,
      /delete\s+\w+/,
      /=\s*(null|undefined)\b/,
    ],
  },
  {
    verbs: /\b(stop|cancel|abort|terminate)\b/i,
    codePatterns: [
      /\.stop\(/,
      /\.cancel\(/,
      /\.abort\(/,
      /\.terminate\(/,
      /\.close\(/,
      /\.end\(/,
      /clearTimeout\(/,
      /clearInterval\(/,
    ],
  },
  {
    verbs: /\b(start|begin|run|execute)\b/i,
    codePatterns: [
      /\.start\(/,
      /\.begin\(/,
      /\.run\(/,
      /\.execute\(/,
      /\.launch\(/,
      /\.init\(/,
      /\.play\(/,
    ],
  },
  {
    verbs: /\b(handle|process)\b/i,
    codePatterns: [
      /\.handle\(/,
      /\.process\(/,
      /handler\w*\(/i,
      /on[A-Z]\w*\(/,       // onClick, onSubmit, etc.
      /handle[A-Z]\w*\(/,   // handleClick, handleSubmit, etc.
    ],
  },
  {
    verbs: /\b(setup|configure|initialize|init)\b/i,
    codePatterns: [
      /\.setup\(/,
      /\.configure\(/,
      /\.init\(/,
      /\.initialize\(/,
      /config\s*=/,
      /options\s*=/,
      /settings\s*=/,
    ],
  },
  {
    verbs: /\b(register|subscribe|listen|attach)\b/i,
    codePatterns: [
      /\.register\(/,
      /\.subscribe\(/,
      /\.listen\(/,
      /\.on\(/,
      /\.addEventListener\(/,
      /\.attach\(/,
    ],
  },
  {
    verbs: /\b(notify|emit|dispatch|publish|trigger)\b/i,
    codePatterns: [
      /\.emit\(/,
      /\.dispatch\(/,
      /\.publish\(/,
      /\.notify\(/,
      /\.trigger\(/,
      /\.fire\(/,
      /dispatchEvent\(/,
    ],
  },
  {
    verbs: /\b(calculate|compute|evaluate)\b/i,
    codePatterns: [
      /\.calculate\(/,
      /\.compute\(/,
      /\.evaluate\(/,
      /Math\./,
      /[\+\-\*\/]\s*\w+/,   // arithmetic operations
      /reduce\(/,
    ],
  },
  {
    verbs: /\b(extract|parse|split)\b/i,
    codePatterns: [
      /\.extract\(/,
      /\.split\(/,
      /\.slice\(/,
      /\.substring\(/,
      /\.match\(/,
      /\.exec\(/,
      /RegExp/,
    ],
  },
  {
    verbs: /\b(apply|use|utilize)\b/i,
    codePatterns: [
      /\.apply\(/,
      /\.call\(/,
      /\.bind\(/,
      /\.use\(/,
    ],
  },
  {
    verbs: /\b(copy|clone|duplicate)\b/i,
    codePatterns: [
      /\.clone\(/,
      /\.copy\(/,
      /\.slice\(/,
      /\[\.\.\./,           // spread operator
      /Object\.assign\(/,
      /structuredClone\(/,
    ],
  },
  {
    verbs: /\b(merge|combine|concat|join)\b/i,
    codePatterns: [
      /\.merge\(/,
      /\.concat\(/,
      /\.join\(/,
      /\.assign\(/,
      /\[\.\.\.\w+,\s*\.\.\./,  // spread merge
      /\{\s*\.\.\./,            // object spread
    ],
  },
  {
    verbs: /\b(export|send|transmit|post)\b/i,
    codePatterns: [
      /export\s+(default\s+)?/,
      /\.post\(/,
      /\.send\(/,
      /\.submit\(/,
      /\.upload\(/,
    ],
  },
  {
    verbs: /\b(import|require|load)\b/i,
    codePatterns: [
      /import\s+/,
      /require\(/,
      /\.import\(/,
      /dynamic\s*import/i,
    ],
  },
  {
    verbs: /\b(add|append|insert|push|include)\b/i,
    codePatterns: [
      /\.add\(/,
      /\.append\(/,
      /\.push\(/,
      /\.insert\(/,
      /\.set\(/,
      /\.unshift\(/,
      /\+=\s*/,
    ],
  },
  {
    verbs: /\b(navigate|go|redirect|route|jump)\b/i,
    codePatterns: [
      /\.navigate\(/,
      /\.push\(/,
      /\.replace\(/,
      /router\./,
      /history\./,
      /location\./,
      /postMessage\(/,
      /navigate\w*\s*[=(]/,
    ],
  },
];

/**
 * Check if comment verb matches code pattern (high-confidence restating detection)
 */
function matchesVerbCodePattern(commentText: string, codeText: string): boolean {
  const lowerComment = commentText.toLowerCase();

  for (const { verbs, codePatterns } of VERB_CODE_PATTERNS) {
    if (verbs.test(lowerComment)) {
      for (const codePattern of codePatterns) {
        if (codePattern.test(codeText)) {
          return true;
        }
      }
    }
  }

  return false;
}

/**
 * Extract meaningful words from text (comment or code identifier).
 * Uses splitIdentifier for camelCase/snake_case handling.
 */
function extractWords(text: string): Set<string> {
  // Remove code punctuation first
  const cleaned = text.replace(/[./=!<>|&'"`;:(),\[\]{}]+/g, ' ');

  // Split each part using splitIdentifier (handles camelCase, snake_case, etc.)
  const words: string[] = [];
  for (const part of cleaned.split(/\s+/)) {
    if (part) {
      words.push(...splitIdentifier(part));
    }
  }

  return new Set(words.filter(w =>
    w.length > 1 && !COMMON_WORDS.has(w) && !/^\d+$/.test(w)
  ));
}

/**
 * Remove common comment prefixes that don't contribute to meaning comparison.
 */
function stripCommentPrefixes(text: string): string {
  let result = text;
  for (const prefix of COMMENT_PREFIXES) {
    result = result.replace(prefix, '');
  }
  return result.trim();
}

/**
 * Extract words from an AST node (recursively gets all identifiers and literals).
 */
function extractWordsFromNode(node: TSESTree.Node, sourceCode: TSESLint.SourceCode): Set<string> {
  const words = new Set<string>();
  const code = sourceCode.getText(node);

  const codeWords = extractWords(code);
  codeWords.forEach(w => words.add(w));

  return words;
}

/**
 * Calculate overlap ratio between two word sets.
 * Returns the higher of:
 * - Percentage of comment words that appear in code
 * - Percentage of code words that appear in comment (catches "code fully described")
 */
function calculateOverlap(commentWords: Set<string>, codeWords: Set<string>): number {
  if (commentWords.size === 0 || codeWords.size === 0) return 0;

  // Count comment words that appear in code
  let commentMatches = 0;
  for (const word of commentWords) {
    if (codeWords.has(word)) {
      commentMatches++;
    } else {
      // Partial match
      for (const codeWord of codeWords) {
        if (word.includes(codeWord) || codeWord.includes(word)) {
          commentMatches += 0.5;
          break;
        }
      }
    }
  }

  // Count code words that appear in comment (reverse check)
  let codeMatches = 0;
  for (const word of codeWords) {
    if (commentWords.has(word)) {
      codeMatches++;
    } else {
      // Partial match
      for (const commentWord of commentWords) {
        if (word.includes(commentWord) || commentWord.includes(word)) {
          codeMatches += 0.5;
          break;
        }
      }
    }
  }

  const commentOverlap = commentMatches / commentWords.size;
  const codeOverlap = codeMatches / codeWords.size;

  // Return the higher overlap - if either direction shows high similarity, flag it
  return Math.max(commentOverlap, codeOverlap);
}

const rule: TSESLint.RuleModule<MessageIds, Options> = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow comments that simply restate the code they describe',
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
            description: 'Overlap threshold (0-1) above which comments are flagged. Default 0.4',
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      restatingComment: 'Comment restates the code. Either remove it or explain why/when this matters.',
    },
  },

  defaultOptions: [{ threshold: 0.4 }],

  create(context) {
    const options = context.options[0] || {};
    const threshold = options.threshold ?? 0.6;
    const sourceCode = context.sourceCode;

    function checkCommentAgainstNode(
      comment: TSESTree.Comment,
      node: TSESTree.Node
    ) {
      const commentText = comment.value.trim();

      // Skip preserved comments (TODO, FIXME, because, etc.)
      if (shouldPreserve(commentText)) {
        return;
      }

      // Skip very short comments (less than 6 chars is likely a marker like "TODO")
      if (commentText.length < 6) {
        return;
      }

      const codeText = sourceCode.getText(node);

      // Check 1: Verb-code pattern matching (high confidence)
      const verbMatch = matchesVerbCodePattern(commentText, codeText);

      // Check 2: Word overlap analysis
      const strippedComment = stripCommentPrefixes(commentText);
      const commentWords = extractWords(strippedComment);
      const codeWords = extractWordsFromNode(node, sourceCode);

      let overlap = 0;
      if (commentWords.size > 0 && codeWords.size > 0) {
        overlap = calculateOverlap(commentWords, codeWords);
      }

      // Flag if: verb pattern matches OR overlap exceeds threshold
      if (verbMatch || overlap >= threshold) {
        context.report({
          loc: comment.loc,
          messageId: 'restatingComment',
          fix(fixer) {
            return removeComment(fixer, comment, sourceCode);
          },
        });
      }
    }

    function getLeadingComment(node: TSESTree.Node): TSESTree.Comment | null {
      const comments = sourceCode.getCommentsBefore(node);
      if (comments.length === 0) return null;

      const lastComment = comments[comments.length - 1];

      if (lastComment.type === 'Block' && lastComment.value.startsWith('*')) {
        return null;
      }

      // Make sure comment is on the line immediately before the node
      const commentEndLine = lastComment.loc.end.line;
      const nodeStartLine = node.loc.start.line;

      if (nodeStartLine - commentEndLine > 1) {
        return null; // Comment is not immediately before the node
      }

      return lastComment;
    }

    function getInlineComment(node: TSESTree.Node): TSESTree.Comment | null {
      const comments = sourceCode.getCommentsAfter(node);
      if (comments.length === 0) return null;

      const firstComment = comments[0];

      if (firstComment.type === 'Block' && firstComment.value.startsWith('*')) {
        return null;
      }

      // Only match comments on the same line as the node ends
      if (firstComment.loc.start.line !== node.loc.end.line) {
        return null;
      }

      return firstComment;
    }

    function checkNode(node: TSESTree.Node) {
      const leadingComment = getLeadingComment(node);
      if (leadingComment) {
        checkCommentAgainstNode(leadingComment, node);
      }

      const inlineComment = getInlineComment(node);
      if (inlineComment) {
        checkCommentAgainstNode(inlineComment, node);
      }
    }

    return {
      // Check comments before/after if statements
      IfStatement(node) {
        const leadingComment = getLeadingComment(node);
        if (leadingComment) {
          // Check against the whole if statement (including body) for better word overlap
          checkCommentAgainstNode(leadingComment, node);
        }
        // Inline comments on if statements are rare, skip for now
      },

      // Check comments before/after assignments
      ExpressionStatement(node) {
        if (node.expression.type === 'AssignmentExpression') {
          checkNode(node.expression);
        }
      },

      // Check comments before/after variable declarations
      VariableDeclaration(node) {
        checkNode(node);
      },

      // Check comments before/after return statements
      ReturnStatement(node) {
        if (node.argument) {
          const leadingComment = getLeadingComment(node);
          if (leadingComment) {
            checkCommentAgainstNode(leadingComment, node.argument);
          }
          const inlineComment = getInlineComment(node);
          if (inlineComment) {
            checkCommentAgainstNode(inlineComment, node.argument);
          }
        }
      },

      // Check comments before/after function calls
      'ExpressionStatement > CallExpression'(node: TSESTree.CallExpression) {
        const parent = node.parent as TSESTree.ExpressionStatement;
        const leadingComment = getLeadingComment(parent);
        if (leadingComment) {
          checkCommentAgainstNode(leadingComment, node);
        }
        const inlineComment = getInlineComment(parent);
        if (inlineComment) {
          checkCommentAgainstNode(inlineComment, node);
        }
      },

      // Check comments before/after await expressions
      'ExpressionStatement > AwaitExpression'(node: TSESTree.AwaitExpression) {
        const parent = node.parent as TSESTree.ExpressionStatement;
        const leadingComment = getLeadingComment(parent);
        if (leadingComment) {
          checkCommentAgainstNode(leadingComment, node);
        }
        const inlineComment = getInlineComment(parent);
        if (inlineComment) {
          checkCommentAgainstNode(inlineComment, node);
        }
      },

      // Check comments before/after update expressions (i++, i--)
      'ExpressionStatement > UpdateExpression'(node: TSESTree.UpdateExpression) {
        const parent = node.parent as TSESTree.ExpressionStatement;
        const leadingComment = getLeadingComment(parent);
        if (leadingComment) {
          checkCommentAgainstNode(leadingComment, node);
        }
        const inlineComment = getInlineComment(parent);
        if (inlineComment) {
          checkCommentAgainstNode(inlineComment, node);
        }
      },

      // Check comments before for loops
      ForStatement(node) {
        checkNode(node);
      },

      ForOfStatement(node) {
        checkNode(node);
      },

      ForInStatement(node) {
        checkNode(node);
      },

      // Check comments before while loops
      WhileStatement(node) {
        checkNode(node);
      },

      DoWhileStatement(node) {
        checkNode(node);
      },

      // Check comments on continue/break/throw statements
      ContinueStatement(node) {
        checkNode(node);
      },

      BreakStatement(node) {
        checkNode(node);
      },

      ThrowStatement(node) {
        checkNode(node);
      },
    };
  },
};

export default rule;
