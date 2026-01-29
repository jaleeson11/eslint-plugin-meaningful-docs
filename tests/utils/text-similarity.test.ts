import { describe, it, expect } from 'vitest';
import {
  splitIdentifier,
  extractMeaningfulWords,
  isRedundantDescription,
  jaccardSimilarity,
  isRedundantParamDescription,
} from '../../src/utils/text-similarity';

describe('splitIdentifier', () => {
  it('splits camelCase', () => {
    expect(splitIdentifier('getUserData')).toEqual(['get', 'user', 'data']);
  });

  it('splits PascalCase', () => {
    expect(splitIdentifier('GetUserData')).toEqual(['get', 'user', 'data']);
  });

  it('splits snake_case', () => {
    expect(splitIdentifier('get_user_data')).toEqual(['get', 'user', 'data']);
  });

  it('splits kebab-case', () => {
    expect(splitIdentifier('get-user-data')).toEqual(['get', 'user', 'data']);
  });

  it('handles acronyms', () => {
    expect(splitIdentifier('parseXMLDocument')).toEqual(['parse', 'xml', 'document']);
  });

  it('handles consecutive caps', () => {
    expect(splitIdentifier('getHTTPResponse')).toEqual(['get', 'http', 'response']);
  });
});

describe('extractMeaningfulWords', () => {
  it('removes common words', () => {
    expect(extractMeaningfulWords('Gets the user data')).toEqual(['gets', 'user', 'data']);
  });

  it('removes punctuation', () => {
    expect(extractMeaningfulWords('Gets user data.')).toEqual(['gets', 'user', 'data']);
  });

  it('handles empty string', () => {
    expect(extractMeaningfulWords('')).toEqual([]);
  });

  it('removes single-letter words', () => {
    expect(extractMeaningfulWords('a b c data')).toEqual(['data']);
  });
});

describe('isRedundantDescription', () => {
  it('detects direct restatement', () => {
    expect(isRedundantDescription('getUserData', 'Gets user data')).toBe(true);
  });

  it('detects restatement with "the"', () => {
    expect(isRedundantDescription('getUserData', 'Gets the user data')).toBe(true);
  });

  it('detects verb variations', () => {
    expect(isRedundantDescription('getUserData', 'Retrieves user data')).toBe(true);
  });

  it('allows meaningful descriptions', () => {
    expect(
      isRedundantDescription('getUserData', 'Fetches from cache with retry logic')
    ).toBe(false);
  });

  it('allows descriptions with additional context', () => {
    expect(
      isRedundantDescription('calculateTotal', 'Calculates total including tax and shipping')
    ).toBe(false);
  });

  it('detects simple verb-only redundancy', () => {
    expect(isRedundantDescription('validate', 'Validates')).toBe(true);
  });
});

describe('jaccardSimilarity', () => {
  it('returns 1 for identical sets', () => {
    expect(jaccardSimilarity(['a', 'b', 'c'], ['a', 'b', 'c'])).toBe(1);
  });

  it('returns 0 for disjoint sets', () => {
    expect(jaccardSimilarity(['a', 'b'], ['c', 'd'])).toBe(0);
  });

  it('returns correct value for partial overlap', () => {
    expect(jaccardSimilarity(['a', 'b', 'c'], ['a', 'b', 'd'])).toBe(0.5);
  });

  it('returns 0 for empty sets', () => {
    expect(jaccardSimilarity([], [])).toBe(0);
  });
});

describe('isRedundantParamDescription', () => {
  it('detects description that just restates param name', () => {
    expect(isRedundantParamDescription('userId', 'string', 'The user ID')).toBe(true);
  });

  it('detects description that restates type', () => {
    expect(isRedundantParamDescription('count', 'number', 'A number')).toBe(true);
  });

  it('allows meaningful descriptions', () => {
    expect(
      isRedundantParamDescription('userId', 'string', 'Must be a v4 UUID from auth service')
    ).toBe(false);
  });

  it('detects empty descriptions', () => {
    expect(isRedundantParamDescription('userId', 'string', '')).toBe(true);
  });

  it('handles undefined type', () => {
    expect(isRedundantParamDescription('userId', undefined, 'The user ID')).toBe(true);
  });
});
