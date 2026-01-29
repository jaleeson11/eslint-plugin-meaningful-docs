import type { TSESTree } from '@typescript-eslint/utils';

export interface JSDocTag {
  tag: string;
  name?: string;
  type?: string;
  description: string;
  range: [number, number];
}

export interface ParsedJSDoc {
  description: string;
  descriptionRange: [number, number] | null;
  tags: JSDocTag[];
  raw: string;
  range: [number, number];
}

/**
 * Parse a JSDoc comment block into structured data.
 */
export function parseJSDoc(comment: TSESTree.Comment): ParsedJSDoc | null {
  if (comment.type !== 'Block' || !comment.value.startsWith('*')) {
    return null;
  }

  const raw = comment.value;
  const range: [number, number] = comment.range;

  // Remove the leading * from each line and normalize
  const lines = raw
    .split('\n')
    .map((line) => line.replace(/^\s*\*\s?/, '').trim());

  const content = lines.join('\n').trim();

  // Extract tags
  const tags: JSDocTag[] = [];
  const tagRegex = /@(\w+)(?:\s+\{([^}]+)\})?\s*(?:(\w+)\s*[-–—]?\s*)?(.*)$/gm;

  let match;
  while ((match = tagRegex.exec(content)) !== null) {
    tags.push({
      tag: match[1],
      type: match[2] || undefined,
      name: match[3] || undefined,
      description: match[4]?.trim() || '',
      range: [match.index, match.index + match[0].length],
    });
  }

  const firstTagMatch = content.match(/@\w+/);
  const descriptionEndIndex = firstTagMatch ? firstTagMatch.index! : content.length;
  const description = content.slice(0, descriptionEndIndex).trim();

  // Calculate description range within the comment
  let descriptionRange: [number, number] | null = null;
  if (description) {
    const descStart = raw.indexOf(description.split('\n')[0]);
    if (descStart !== -1) {
      // +3 for "/*" at start
      descriptionRange = [
        range[0] + 3 + descStart,
        range[0] + 3 + descStart + description.length,
      ];
    }
  }
  return {
    description,
    descriptionRange,
    tags,
    raw,
    range,
  };
}

/**
 * Get the leading JSDoc comment for a node.
 */
export function getJSDocComment(
  node: TSESTree.Node,
  sourceCode: { getAllComments(): TSESTree.Comment[]; getCommentsBefore(node: TSESTree.Node): TSESTree.Comment[] }
): TSESTree.Comment | null {
  const comments = sourceCode.getCommentsBefore(node);

  if (comments.length === 0) return null;

  // Get the last comment before the node
  const lastComment = comments[comments.length - 1];

  if (lastComment.type !== 'Block' || !lastComment.value.startsWith('*')) {
    return null;
  }

  return lastComment;
}

/**
 * Check if a comment is a JSDoc comment.
 */
export function isJSDocComment(comment: TSESTree.Comment): boolean {
  return comment.type === 'Block' && comment.value.startsWith('*');
}

/**
 * Extract the first line/sentence of a JSDoc description.
 */
export function getFirstSentence(description: string): string {
  // Get first line or first sentence (ending with period)
  const firstLine = description.split('\n')[0].trim();
  const periodIndex = firstLine.indexOf('.');

  if (periodIndex > 0 && periodIndex < firstLine.length - 1) {
    return firstLine.slice(0, periodIndex + 1);
  }

  return firstLine;
}

/**
 * Count the number of lines in a JSDoc comment.
 */
export function countJSDocLines(comment: TSESTree.Comment): number {
  return comment.value.split('\n').length;
}
