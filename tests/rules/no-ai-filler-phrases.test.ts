import { RuleTester } from '@typescript-eslint/rule-tester';
import rule from '../../src/rules/no-ai-filler-phrases';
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

ruleTester.run('no-ai-filler-phrases', rule, {
  valid: [
    // Meaningful JSDoc
    {
      code: `
        /**
         * Fetches from cache first, falls back to API with retry logic.
         * Caches result for 5 minutes to reduce API load.
         */
        function getUserData() {}
      `,
    },
    // Preserved comments
    {
      code: `
        /**
         * This function workaround for Safari bug
         */
        function hackyFix() {}
      `,
    },
    {
      code: `
        // TODO: This function needs refactoring
        function oldCode() {}
      `,
    },
    {
      code: `
        /**
         * FIXME: Note that this breaks on edge case
         */
        function buggy() {}
      `,
    },
    // Business context
    {
      code: `
        /**
         * This function handles compliance requirement CR-2023-45
         */
        function auditLog() {}
      `,
    },
  ],

  invalid: [
    // "This function" filler
    {
      code: `
        /**
         * This function retrieves the user.
         */
        function getUser() {}
      `,
      errors: [{ messageId: 'fillerPhrase' }],
    },
    // "Note that" filler
    {
      code: `
        // Note that we call the API here
        fetch('/api');
      `,
      errors: [{ messageId: 'fillerPhrase' }],
    },
    // "It should be noted" filler
    {
      code: `
        /**
         * It should be noted that this validates input
         */
        function validate() {}
      `,
      errors: [{ messageId: 'fillerPhrase' }],
    },
    // "Importantly" filler
    {
      code: `
        // Importantly, we must handle errors
        try {} catch(e) {}
      `,
      errors: [{ messageId: 'fillerPhrase' }],
    },
    // "In order to" filler
    {
      code: `
        /**
         * In order to get the data, we call the API
         */
        function getData() {}
      `,
      errors: [{ messageId: 'fillerPhrase' }],
    },
    // Entirely filler - meaningless comment
    {
      code: `
        /**
         * Gets the user.
         */
        function getUser() {}
      `,
      output: `
        function getUser() {}
      `,
      errors: [{ messageId: 'entirelyFiller' }],
    },
    // Custom phrases
    {
      code: `
        // As per usual, we do the thing
        doThing();
      `,
      options: [{ phrases: ['as per usual'] }],
      errors: [{ messageId: 'fillerPhrase' }],
    },
  ],
});
