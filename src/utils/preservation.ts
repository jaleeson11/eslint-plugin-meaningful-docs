/**
 * Preservation logic - detects comments that should NOT be flagged
 * because they contain valuable documentation patterns.
 */

const WHY_INDICATORS = [
  'because',
  'due to',
  'workaround',
  'edge case',
  'hack',
  'reason',
  'since',
  'as a result',
  'in order to avoid',
  'prevents',
  'otherwise',
  'necessary for',
  'required by',
  'needed for',
  'caused by',
];

const TASK_MARKERS = [
  'todo',
  'fixme',
  'bug',
  'hack',
  'xxx',
  'note:',
  'warning:',
  'deprecated',
  'breaking',
];

const BUSINESS_TERMS = [
  'requirement',
  'compliance',
  'legacy',
  'regulation',
  'policy',
  'contract',
  'specification',
  'spec',
  'rfc',
  'standard',
];

const WARNING_INDICATORS = [
  'warning',
  'caution',
  'danger',
  'important:',
  'critical',
  'security',
  'vulnerability',
  'unsafe',
  'side effect',
  'mutates',
  'throws',
  'may fail',
  'can fail',
  'not thread-safe',
  'not safe',
];

// Instructional phrases that guide developers - not filler
const INSTRUCTIONAL_PHRASES = [
  'override this',
  'implement this',
  'extend this',
  'call this',
  'use this',
  'pass this',
  'must extend',
  'must implement',
  'must override',
  'must call',
  'should extend',
  'should implement',
  'should override',
  'do not modify',
  'do not change',
  'do not remove',
  'do not delete',
  'see also',
  'refer to',
  'based on',
  'inspired by',
  'adapted from',
];

// Section/stage markers - organizational comments that are valuable
const SECTION_MARKER_PATTERNS = [
  /^(stage|step|phase)\s*\d+/i,
  /^={3,}/,           // === Section ===
  /^-{3,}/,           // --- Section ---
  /^#{3,}/,           // ### Section
  /^\[.*\]$/,         // [Section]
  /^part\s*\d+/i,
];

// Algorithm/math terms - comments explaining these are valuable even if they seem obvious
const ALGORITHM_TERMS = [
  'collinear',
  'perpendicular',
  'parallel',
  'orthogonal',
  'vector',
  'matrix',
  'determinant',
  'cross product',
  'dot product',
  'euclidean',
  'manhattan',
  'convex',
  'concave',
  'polygon',
  'vertex',
  'vertices',
  'interpolat',    // interpolate, interpolation
  'extrapolat',
  'recursive',
  'iteration',
  'convergence',
  'threshold',
  'epsilon',
  'tolerance',
  'precision',
  'normalize',
  'clamp',
  'lerp',
  'slerp',
  'quaternion',
  'affine',
  'transform',
  'rotation',
  'translation',
  'scale factor',
  'bounding box',
  'aabb',
  'obb',
  'collision',
  'intersection',
  'union',
  'difference',
  'offset',
  'minkowski',
  'nfp',
  'no-fit polygon',
  'genetic',
  'mutation',
  'crossover',
  'fitness',
  'heuristic',
  'optimization',
  'algorithm',
];

/**
 * Check if comment is a section/stage marker.
 */
function isSectionMarker(text: string): boolean {
  return SECTION_MARKER_PATTERNS.some((pattern) => pattern.test(text.trim()));
}

/**
 * Check if comment contains parenthetical explanation (often indicates WHY).
 * E.g., "Sort by area (try to move largest first)"
 */
function hasParentheticalExplanation(text: string): boolean {
  // Check for parenthetical content that looks like reasoning
  const parenMatch = text.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const parenContent = parenMatch[1].toLowerCase();
    // Check if parenthetical contains reasoning words
    const reasoningWords = ['try', 'ensure', 'avoid', 'prevent', 'keep', 'maintain', 'allow', 'enable', 'need', 'must', 'should', 'best', 'better', 'optimize', 'performance', 'efficiency'];
    return reasoningWords.some((word) => parenContent.includes(word));
  }
  return false;
}

/**
 * Check if comment contains algorithm/math terminology.
 */
function hasAlgorithmTerms(text: string): boolean {
  const lowerText = text.toLowerCase();
  return ALGORITHM_TERMS.some((term) => lowerText.includes(term));
}

/**
 * Check if comment contains a URL (documentation reference).
 */
function hasUrl(text: string): boolean {
  return /https?:\/\/|www\./i.test(text);
}

/**
 * Check if a comment text should be preserved (not flagged).
 * Returns true if the comment contains valuable documentation patterns.
 */
export function shouldPreserve(text: string): boolean {
  const lowerText = text.toLowerCase();

  if (isSectionMarker(text)) {
    return true;
  }

  if (hasParentheticalExplanation(text)) {
    return true;
  }

  // Check for algorithm/math terminology
  if (hasAlgorithmTerms(text)) {
    return true;
  }

  if (hasUrl(text)) {
    return true;
  }

  // Check all preservation patterns
  const allPatterns = [
    ...WHY_INDICATORS,
    ...TASK_MARKERS,
    ...BUSINESS_TERMS,
    ...WARNING_INDICATORS,
    ...INSTRUCTIONAL_PHRASES,
  ];

  return allPatterns.some((pattern) => lowerText.includes(pattern));
}

/**
 * Check if comment contains instructional guidance
 */
export function hasInstructionalPhrase(text: string): boolean {
  const lowerText = text.toLowerCase();
  return INSTRUCTIONAL_PHRASES.some((phrase) => lowerText.includes(phrase));
}

/**
 * Check if comment contains task markers (TODO, FIXME, etc.)
 */
export function hasTaskMarker(text: string): boolean {
  const lowerText = text.toLowerCase();
  return TASK_MARKERS.some((marker) => lowerText.includes(marker));
}

/**
 * Check if comment contains "why" explanations
 */
export function hasWhyExplanation(text: string): boolean {
  const lowerText = text.toLowerCase();
  return WHY_INDICATORS.some((indicator) => lowerText.includes(indicator));
}

/**
 * Check if comment contains business context
 */
export function hasBusinessContext(text: string): boolean {
  const lowerText = text.toLowerCase();
  return BUSINESS_TERMS.some((term) => lowerText.includes(term));
}

/**
 * Check if comment contains warnings about behavior
 */
export function hasWarning(text: string): boolean {
  const lowerText = text.toLowerCase();
  return WARNING_INDICATORS.some((indicator) => lowerText.includes(indicator));
}
