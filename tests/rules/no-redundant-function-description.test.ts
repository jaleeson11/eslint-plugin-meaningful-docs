import { RuleTester } from '@typescript-eslint/rule-tester';
import rule from '../../src/rules/no-redundant-function-description';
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

ruleTester.run('no-redundant-function-description', rule, {
  valid: [
    // Meaningful description
    {
      code: `
        /**
         * Fetches from cache first, falls back to API with exponential retry.
         */
        function getUserData() {}
      `,
    },
    // Description with "why" explanation
    {
      code: `
        /**
         * Gets user data - uses cache because API has 100ms latency
         */
        function getUserData() {}
      `,
    },
    // Description with TODO
    {
      code: `
        /**
         * Gets user data. TODO: Add caching
         */
        function getUserData() {}
      `,
    },
    // No JSDoc
    {
      code: `
        function getUserData() {}
      `,
    },
    // Arrow function with meaningful description
    {
      code: `
        /**
         * Validates against schema and sanitizes HTML to prevent XSS
         */
        const validateInput = (input) => { /* ... */ };
      `,
    },
    // Description adds business context
    {
      code: `
        /**
         * Calculates total per GAAP requirements section 4.2
         */
        function calculateTotal() {}
      `,
    },
  ],

  invalid: [
    // Direct restatement
    {
      code: `
        /**
         * Gets user data
         */
        function getUserData() {}
      `,
      output: `
        function getUserData() {}
      `,
      errors: [{ messageId: 'redundantDescription' }],
    },
    // With "the"
    {
      code: `
        /**
         * Gets the user data
         */
        function getUserData() {}
      `,
      output: `
        function getUserData() {}
      `,
      errors: [{ messageId: 'redundantDescription' }],
    },
    // Slight variation
    {
      code: `
        /**
         * Retrieves user data
         */
        function getUserData() {}
      `,
      output: `
        function getUserData() {}
      `,
      errors: [{ messageId: 'redundantDescription' }],
    },
    // PascalCase function
    {
      code: `
        /**
         * Calculates the total price
         */
        function CalculateTotalPrice() {}
      `,
      output: `
        function CalculateTotalPrice() {}
      `,
      errors: [{ messageId: 'redundantDescription' }],
    },
    // Arrow function - no auto-fix for variable declarator path
    {
      code: `
        /**
         * Validates input
         */
        const validateInput = (input) => { return true; };
      `,
      errors: [{ messageId: 'redundantDescription' }],
    },
    // Method - no auto-fix for property path
    {
      code: `
        const obj = {
          /**
           * Fetches user
           */
          fetchUser() {}
        };
      `,
      errors: [{ messageId: 'redundantDescription' }],
    },
    // snake_case
    {
      code: `
        /**
         * Gets user data
         */
        function get_user_data() {}
      `,
      output: `
        function get_user_data() {}
      `,
      errors: [{ messageId: 'redundantDescription' }],
    },
  ],
});
