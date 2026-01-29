/**
 * Text similarity utilities for comparing function names with documentation.
 */

/**
 * Common words to ignore when comparing text - articles, prepositions, etc.
 * Exported for use in other rules that need word filtering.
 */
export const COMMON_WORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'could',
  'should',
  'may',
  'might',
  'must',
  'shall',
  'can',
  'of',
  'to',
  'in',
  'for',
  'on',
  'with',
  'at',
  'by',
  'from',
  'it',
  'its',
  'this',
  'that',
  'these',
  'those',
  'and',
  'or',
  'but',
  'if',
  'then',
  'else',
  'when',
  'where',
  'which',
  'what',
  'who',
  'whom',
  'how',
  'all',
  'each',
  'every',
  'both',
  'few',
  'more',
  'most',
  'other',
  'some',
  'such',
  'no',
  'not',
  'only',
  'same',
  'so',
  'than',
  'too',
  'very',
  'just',
  'already',
]);

const FUNCTION_VERBS = new Set([
  'get',
  'gets',
  'set',
  'sets',
  'fetch',
  'fetches',
  'retrieve',
  'retrieves',
  'load',
  'loads',
  'save',
  'saves',
  'create',
  'creates',
  'update',
  'updates',
  'delete',
  'deletes',
  'remove',
  'removes',
  'add',
  'adds',
  'find',
  'finds',
  'search',
  'searches',
  'check',
  'checks',
  'validate',
  'validates',
  'handle',
  'handles',
  'process',
  'processes',
  'parse',
  'parses',
  'format',
  'formats',
  'convert',
  'converts',
  'transform',
  'transforms',
  'calculate',
  'calculates',
  'compute',
  'computes',
  'generate',
  'generates',
  'build',
  'builds',
  'make',
  'makes',
  'init',
  'initialize',
  'initializes',
  'setup',
  'render',
  'renders',
  'display',
  'displays',
  'show',
  'shows',
  'hide',
  'hides',
  'enable',
  'enables',
  'disable',
  'disables',
  'start',
  'starts',
  'stop',
  'stops',
  'open',
  'opens',
  'close',
  'closes',
  'read',
  'reads',
  'write',
  'writes',
  'send',
  'sends',
  'receive',
  'receives',
  'return',
  'returns',
]);

/**
 * Split a camelCase or PascalCase string into words.
 * Also handles snake_case and kebab-case.
 */
export function splitIdentifier(name: string): string[] {
  return name
    .replace(/([a-z])([A-Z])/g, '$1 $2') // camelCase
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2') // XMLParser -> XML Parser
    .replace(/[_-]/g, ' ') // snake_case and kebab-case
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 0);
}

/**
 * Extract meaningful words from text, removing common words.
 */
export function extractMeaningfulWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 1 && !COMMON_WORDS.has(word));
}

/**
 * Check if a description merely restates the function name.
 * Returns true if the description is redundant.
 */
export function isRedundantDescription(
  functionName: string,
  description: string
): boolean {
  const nameWords = splitIdentifier(functionName);
  const descWords = extractMeaningfulWords(description);

  if (nameWords.length === 0 || descWords.length === 0) {
    return false;
  }

  const nameWordsFiltered = nameWords.filter((w) => !FUNCTION_VERBS.has(w));
  const descWordsFiltered = descWords.filter((w) => !FUNCTION_VERBS.has(w));

  if (nameWordsFiltered.length === 0 && descWordsFiltered.length === 0) {
    // Both are just verbs, like "get" -> "Gets"
    return true;
  }

  const nameWordSet = new Set(nameWords);
  const matchingWords = descWords.filter(
    (w) => nameWordSet.has(w) || FUNCTION_VERBS.has(w)
  );

  // If most description words come from the function name, it's redundant
  const matchRatio = matchingWords.length / descWords.length;
  return matchRatio >= 0.7;
}

/**
 * Calculate Jaccard similarity between two word sets.
 */
export function jaccardSimilarity(words1: string[], words2: string[]): number {
  const set1 = new Set(words1);
  const set2 = new Set(words2);

  const intersection = new Set([...set1].filter((x) => set2.has(x)));
  const union = new Set([...set1, ...set2]);

  if (union.size === 0) return 0;
  return intersection.size / union.size;
}

/**
 * Check if a description adds no value beyond the type name.
 * E.g., @param userId - The user ID (where type is string)
 */
export function isRedundantParamDescription(
  paramName: string,
  typeName: string | undefined,
  description: string
): boolean {
  const descWords = extractMeaningfulWords(description);
  if (descWords.length === 0) return true;

  const paramWords = splitIdentifier(paramName);
  const typeWords = typeName ? splitIdentifier(typeName) : [];

  const allKnownWords = new Set([...paramWords, ...typeWords]);

  const novelWords = descWords.filter((w) => !allKnownWords.has(w));

  return novelWords.length === 0;
}
