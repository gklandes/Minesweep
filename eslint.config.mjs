import nx from '@nx/eslint-plugin';

export default [
  ...nx.configs['flat/react'],
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    // The service worker runs off the page, where `self` is the global it is
    // meant to use and the DOM is not there at all.
    files: ['src/sw.js'],
    languageOptions: {
      globals: {
        self: 'readonly',
        caches: 'readonly',
        fetch: 'readonly',
        URL: 'readonly',
      },
    },
    rules: {
      'no-restricted-globals': 'off',
    },
  },
];
