import type { TSESLint, TSESTree } from '@typescript-eslint/utils';

/**
 * Remove a comment from the source code, handling both inline and leading comments.
 * - Inline comments: removes the comment and preceding whitespace, keeps the newline
 * - Leading comments: removes the entire line including the newline
 */
export function removeComment(
  fixer: TSESLint.RuleFixer,
  comment: TSESTree.Comment,
  sourceCode: TSESLint.SourceCode
): TSESLint.RuleFix {
  const rangeStart = comment.range[0];
  const rangeEnd = comment.range[1];

  // Look back up to 100 chars to find the start of the line
  const textBefore = sourceCode.text.slice(
    Math.max(0, rangeStart - 100),
    rangeStart
  );
  const lastNewline = textBefore.lastIndexOf('\n');
  const lineStart = lastNewline !== -1 ? textBefore.slice(lastNewline + 1) : textBefore;

  const isInlineComment = !/^\s*$/.test(lineStart);

  if (isInlineComment) {
    // Inline comment: remove whitespace before comment + comment, but KEEP the newline
    const whitespaceMatch = lineStart.match(/\s+$/);
    const whitespaceLength = whitespaceMatch ? whitespaceMatch[0].length : 0;

    return fixer.removeRange([
      rangeStart - whitespaceLength,
      rangeEnd,
    ]);
  } else {
    // Leading comment (on its own line): remove entire line including newline
    const textAfter = sourceCode.text.slice(rangeEnd, rangeEnd + 1);
    const endOffset = textAfter === '\n' ? 1 : 0;
    const startOffset = lineStart.length;

    return fixer.removeRange([
      rangeStart - startOffset,
      rangeEnd + endOffset,
    ]);
  }
}

/**
 * Remove a JSDoc comment entirely, handling whitespace appropriately.
 */
export function removeJSDocComment(
  fixer: TSESLint.RuleFixer,
  comment: TSESTree.Comment,
  sourceCode: TSESLint.SourceCode
): TSESLint.RuleFix {
  const rangeStart = comment.range[0];
  const rangeEnd = comment.range[1];

  const textBefore = sourceCode.text.slice(
    Math.max(0, rangeStart - 100),
    rangeStart
  );
  const lastNewline = textBefore.lastIndexOf('\n');
  const lineStart = lastNewline !== -1 ? textBefore.slice(lastNewline + 1) : textBefore;

  const isInlineComment = !/^\s*$/.test(lineStart);

  if (isInlineComment) {
    // Inline comment: remove whitespace before comment + comment, but KEEP the newline
    const whitespaceMatch = lineStart.match(/\s+$/);
    const whitespaceLength = whitespaceMatch ? whitespaceMatch[0].length : 0;

    return fixer.removeRange([
      rangeStart - whitespaceLength,
      rangeEnd,
    ]);
  } else {
    // Leading comment (on its own line): remove entire line including newline
    const textAfter = sourceCode.text.slice(rangeEnd, rangeEnd + 1);
    const endOffset = textAfter === '\n' ? 1 : 0;
    const startOffset = lineStart.length;

    return fixer.removeRange([
      rangeStart - startOffset,
      rangeEnd + endOffset,
    ]);
  }
}
