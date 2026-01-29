import { RuleTester } from '@typescript-eslint/rule-tester';
import rule from '../../src/rules/no-redundant-jsdoc-params';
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

ruleTester.run('no-redundant-jsdoc-params', rule, {
  valid: [
    // No JSDoc at all - ideal for TypeScript
    {
      code: `
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
    },
    // JSDoc with description only, no @param
    {
      code: `
        /**
         * Fetches user from database with caching.
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
    },
    // No TypeScript types - @param is needed
    {
      code: `
        /**
         * @param userId - The user's unique identifier
         * @returns The user object
         */
        function getUser(userId) {
          return users[userId];
        }
      `,
    },
    // Mixed: some params typed, some not - only untyped @param allowed
    {
      code: `
        /**
         * @param callback - Function to call on completion
         */
        function fetchData(url: string, callback) {
          fetch(url).then(callback);
        }
      `,
    },
    // Class method without JSDoc
    {
      code: `
        class UserService {
          getUser(userId: string): User {
            return this.users[userId];
          }
        }
      `,
    },
    // Arrow function without JSDoc
    {
      code: `
        const getUser = (userId: string): User => users[userId];
      `,
    },
  ],

  invalid: [
    // Basic: @param with TypeScript type
    {
      code: `
        /**
         * @param userId - The user ID
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      output: `
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
    // @param without description
    {
      code: `
        /**
         * @param userId
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      output: `
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
    // @returns with TypeScript return type
    {
      code: `
        /**
         * @returns The user object
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      output: `
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [{ messageId: 'redundantReturns' }],
    },
    // @return (alias) with TypeScript return type
    {
      code: `
        /**
         * @return The user object
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      output: `
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [{ messageId: 'redundantReturns' }],
    },
    // Multiple @param tags - all redundant
    {
      code: `
        /**
         * @param orderedParts - Parts to place in order
         * @param sheets - Available sheets
         * @param options - Placement options
         */
        function place(
          orderedParts: Part[],
          sheets: Sheet[],
          options: PlacementOptions
        ): Placement {
          return doPlacement(orderedParts, sheets, options);
        }
      `,
      output: `
        function place(
          orderedParts: Part[],
          sheets: Sheet[],
          options: PlacementOptions
        ): Placement {
          return doPlacement(orderedParts, sheets, options);
        }
      `,
      errors: [
        { messageId: 'redundantParam', data: { name: 'orderedParts' } },
        { messageId: 'redundantParam', data: { name: 'sheets' } },
        { messageId: 'redundantParam', data: { name: 'options' } },
      ],
    },
    // Arrow function with @param
    {
      code: `
        /**
         * @param name - The name to greet
         */
        const greet = (name: string): string => \`Hello \${name}\`;
      `,
      output: `
        const greet = (name: string): string => \`Hello \${name}\`;
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
    // Class method with @param
    {
      code: `
        class UserService {
          /**
           * @param userId - The user ID
           */
          getUser(userId: string): User {
            return this.users[userId];
          }
        }
      `,
      output: `
        class UserService {
          getUser(userId: string): User {
            return this.users[userId];
          }
        }
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
    // Default parameter with type
    {
      code: `
        /**
         * @param limit - Maximum results
         */
        function fetchUsers(limit: number = 10): User[] {
          return users.slice(0, limit);
        }
      `,
      output: `
        function fetchUsers(limit: number = 10): User[] {
          return users.slice(0, limit);
        }
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
    // Rest parameter with type
    {
      code: `
        /**
         * @param ids - User IDs to fetch
         */
        function fetchUsers(...ids: string[]): User[] {
          return ids.map(id => users[id]);
        }
      `,
      output: `
        function fetchUsers(...ids: string[]): User[] {
          return ids.map(id => users[id]);
        }
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
    // Even detailed @param is redundant when TypeScript types exist
    {
      code: `
        /**
         * @param userId - Must be a valid UUID v4 from the auth service
         */
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      output: `
        function getUser(userId: string): User {
          return users[userId];
        }
      `,
      errors: [{ messageId: 'redundantParam' }],
    },
  ],
});
