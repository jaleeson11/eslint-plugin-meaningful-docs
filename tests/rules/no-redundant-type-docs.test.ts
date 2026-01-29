import { RuleTester } from '@typescript-eslint/rule-tester';
import rule from '../../src/rules/no-redundant-type-docs';
import * as vitest from 'vitest';
import * as tsParser from '@typescript-eslint/parser';

RuleTester.afterAll = vitest.afterAll;
RuleTester.it = vitest.it;
RuleTester.itOnly = vitest.it.only;
RuleTester.describe = vitest.describe;

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
    parser: tsParser,
  },
});

ruleTester.run('no-redundant-type-docs', rule, {
  valid: [
    // No JSDoc
    {
      code: `
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
    },
    // @param adds meaningful info
    {
      code: `
        /**
         * @param userId - Must be a v4 UUID from the auth service
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
    },
    // @param with business context
    {
      code: `
        /**
         * @param userId - The customer ID from Salesforce (legacy format)
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
    },
    // @returns with useful info
    {
      code: `
        /**
         * @returns The user or null if rate limited (max 100 req/min)
         */
        function getUser(userId: string): User | null {
          return users[userId];
        }
      `,
    },
    // No TypeScript types (JavaScript)
    {
      code: `
        /**
         * @param userId - The user ID
         * @returns The user
         */
        function getUser(userId) {
          return users[userId];
        }
      `,
    },
    // Preserved due to warning
    {
      code: `
        /**
         * @param userId - Warning: may throw if invalid format
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
    },
    // @param with TODO
    {
      code: `
        /**
         * @param userId - TODO: validate format
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
    },
  ],

  invalid: [
    // @param just restates type
    {
      code: `
        /**
         * @param userId - The user ID
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
    // @param with no description
    {
      code: `
        /**
         * @param userId
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
    // @returns just restates type
    {
      code: `
        /**
         * @returns The user
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [{ messageId: 'redundantReturns' }],
    },
    // @returns with type name
    {
      code: `
        /**
         * @returns User object
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [{ messageId: 'redundantReturns' }],
    },
    // Both redundant
    {
      code: `
        /**
         * @param userId - The user ID
         * @returns The user
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [
        { messageId: 'redundantParam' },
        { messageId: 'redundantReturns' },
      ],
    },
    // Arrow function
    {
      code: `
        /**
         * @param name - The name string
         */
        const greet = (name: string): string => \`Hello \${name}\`;
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
  ],
});
