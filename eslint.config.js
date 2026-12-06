import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/'] },
  js.configs.recommended,
  {
    languageOptions: { globals: globals.browser },
  },
  {
    // Config files run in Node.
    files: ['*.config.js'],
    languageOptions: { globals: globals.node },
  },
];
