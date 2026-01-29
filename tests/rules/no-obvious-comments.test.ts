import { RuleTester } from '@typescript-eslint/rule-tester';
import rule from '../../src/rules/no-obvious-comments';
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

ruleTester.run('no-obvious-comments', rule, {
  valid: [
    // Meaningful comments
    {
      code: `
        // TODO: Refactor this to use async/await
        for (const item of items) {
          process(item);
        }
      `,
    },
    {
      code: `
        // Workaround for browser bug in Safari 15
        const x = 1;
      `,
    },
    {
      code: `
        // Due to legacy API constraints, we must use callbacks here
        function handleData(cb) {}
      `,
    },
    {
      code: `
        // FIXME: This breaks when user count exceeds 10000
        function getUsers() {}
      `,
    },
    {
      code: `
        // Performance: Using Map for O(1) lookup on 1M+ records
        const cache = new Map();
      `,
    },
    // JSDoc comments (handled by other rules)
    {
      code: `
        /**
         * Gets user data
         */
        function getUserData() {}
      `,
    },
  ],

  invalid: [
    {
      code: `
        // Loop through items
        for (const item of items) {
          process(item);
        }
      `,
      output: `
        for (const item of items) {
          process(item);
        }
      `,
      errors: [{ messageId: 'obviousComment' }],
    },
    {
      code: `
        // Iterate over the array
        items.forEach(x => console.log(x));
      `,
      output: `
        items.forEach(x => console.log(x));
      `,
      errors: [{ messageId: 'obviousComment' }],
    },
    {
      code: `
        // Increment counter
        counter++;
      `,
      output: `
        counter++;
      `,
      errors: [{ messageId: 'obviousComment' }],
    },
    {
      code: `
        // Set the value
        x = 5;
      `,
      output: `
        x = 5;
      `,
      errors: [{ messageId: 'obviousComment' }],
    },
    {
      code: `
        // Return the result
        return result;
      `,
      output: `
        return result;
      `,
      errors: [{ messageId: 'obviousComment' }],
    },
    {
      code: `
        // Check if user exists
        if (user) {}
      `,
      output: `
        if (user) {}
      `,
      errors: [{ messageId: 'obviousComment' }],
    },
    {
      code: `
        // Initialize variables
        let x = 0;
      `,
      output: `
        let x = 0;
      `,
      errors: [{ messageId: 'obviousComment' }],
    },
    {
      code: `
        // Create a new array
        const arr = [];
      `,
      output: `
        const arr = [];
      `,
      errors: [{ messageId: 'obviousComment' }],
    },
    {
      code: `
        // Add to the list
        list.push(item);
      `,
      output: `
        list.push(item);
      `,
      errors: [{ messageId: 'obviousComment' }],
    },
    // Custom patterns
    {
      code: `
        // Do something custom
        doThing();
      `,
      output: `
        doThing();
      `,
      options: [{ patterns: ['^\\s*do\\s+something'] }],
      errors: [{ messageId: 'obviousComment' }],
    },
  ],
});
