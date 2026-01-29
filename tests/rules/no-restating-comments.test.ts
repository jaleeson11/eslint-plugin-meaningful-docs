import { RuleTester } from '@typescript-eslint/rule-tester';
import rule from '../../src/rules/no-restating-comments';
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

ruleTester.run('no-restating-comments', rule, {
  valid: [
    // Comment explains "why", not "what"
    {
      code: `
        // Workaround for race condition in concurrent requests
        if (job.status === 'pending') {
          handle();
        }
      `,
    },
    // Comment has TODO
    {
      code: `
        // TODO: handle edge case where job was cancelled
        if (job.status === 'failed') {
          handle();
        }
      `,
    },
    // Comment explains purpose, not code
    {
      code: `
        // Prevent infinite recursion in nested structures
        if (depth > 100) {
          return;
        }
      `,
    },
    // Short comment (less than 10 chars)
    {
      code: `
        // ok
        x = 1;
      `,
    },
  ],

  invalid: [
    // Comment restates the assignment
    {
      code: `
        // Mark as in progress
        job.status = 'in_progress';
      `,
      output: `
        job.status = 'in_progress';
      `,
      errors: [{ messageId: 'restatingComment' }],
    },
    // Comment restates the if condition
    {
      code: `
        // If status is pending
        if (status === 'pending') {
          handle();
        }
      `,
      output: `
        if (status === 'pending') {
          handle();
        }
      `,
      errors: [{ messageId: 'restatingComment' }],
    },
    // Comment restates variable declaration
    {
      code: `
        // Initialize the user count
        const userCount = initialCount;
      `,
      output: `
        const userCount = initialCount;
      `,
      errors: [{ messageId: 'restatingComment' }],
    },
    // Comment restates if with multiple conditions
    {
      code: `
        // If already completed, failed, or stopped
        if (status === 'completed' || status === 'failed' || status === 'stopped') {
          return;
        }
      `,
      output: `
        if (status === 'completed' || status === 'failed' || status === 'stopped') {
          return;
        }
      `,
      errors: [{ messageId: 'restatingComment' }],
    },
  ],
});
