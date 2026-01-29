import { RuleTester } from '@typescript-eslint/rule-tester';
import rule from '../../src/rules/no-over-documented-simple-code';
import * as vitest from 'vitest';

RuleTester.afterAll = vitest.afterAll;
RuleTester.it = vitest.it;
RuleTester.itOnly = vitest.it.only;
RuleTester.describe = vitest.describe;

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
});

ruleTester.run('no-over-documented-simple-code', rule, {
  valid: [
    // Simple function with simple doc
    {
      code: `
        /** Returns the sum */
        function add(a, b) {
          return a + b;
        }
      `,
    },
    // Complex function with detailed doc
    {
      code: `
        /**
         * Validates user input.
         * Checks for XSS, SQL injection, and format.
         * @param input - The raw user input
         * @returns Sanitized input or throws
         */
        function validateInput(input) {
          const sanitized = sanitize(input);
          if (!isValid(sanitized)) {
            throw new Error('Invalid');
          }
          return sanitized;
        }
      `,
    },
    // Preserved due to TODO
    {
      code: `
        /**
         * Gets the value.
         * TODO: Add caching
         * Note: Currently slow
         * @deprecated
         */
        function getValue() {
          return 1;
        }
      `,
    },
    // Preserved due to workaround
    {
      code: `
        /**
         * Gets the value.
         * Workaround for browser bug.
         * This is necessary because...
         * See: https://bugs.webkit.org/123
         */
        function getValue() {
          return 1;
        }
      `,
    },
    // Simple variable with simple comment
    {
      code: `
        /** Default timeout */
        const TIMEOUT = 5000;
      `,
    },
    // No JSDoc
    {
      code: `
        function getValue() {
          return 1;
        }
      `,
    },
  ],

  invalid: [
    // One-liner with excessive docs
    {
      code: `
        /**
         * Gets the current value from the store.
         * This function retrieves the value.
         * It returns the value as-is.
         * @returns The value
         */
        function getValue() {
          return 1;
        }
      `,
      errors: [{ messageId: 'overDocumented' }],
    },
    // Arrow function one-liner
    {
      code: `
        /**
         * Adds two numbers together.
         * Takes two parameters.
         * Returns their sum.
         * Simple arithmetic.
         */
        const add = (a, b) => a + b;
      `,
      errors: [{ messageId: 'overDocumented' }],
    },
    // Simple assignment with JSDoc
    {
      code: `
        /**
         * The default timeout value in milliseconds.
         * Used for API calls.
         * Can be overridden.
         */
        const TIMEOUT = 5000;
      `,
      errors: [{ messageId: 'overDocumentedAssignment' }],
    },
    // Custom thresholds
    {
      code: `
        /**
         * Gets value
         * Line 2
         */
        function getValue() {
          return 1;
        }
      `,
      options: [{ maxSimpleStatements: 1, maxDocLines: 1 }],
      errors: [{ messageId: 'overDocumented' }],
    },
    // Method in object
    {
      code: `
        const obj = {
          /**
           * Gets the value.
           * This is the value getter.
           * It returns a number.
           * Always returns 1.
           */
          getValue() {
            return 1;
          }
        };
      `,
      errors: [{ messageId: 'overDocumented' }],
    },
  ],
});
