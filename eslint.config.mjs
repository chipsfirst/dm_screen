export default [
  {
    ignores: ['js/vendor/**', 'dist/**', 'src-tauri/**', 'node_modules/**'],
  },
  {
    files: ['js/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
    },
    rules: {
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-dupe-args': 'error',
      'no-duplicate-case': 'error',
      'no-fallthrough': 'error',
      'no-unreachable': 'error',
      'no-cond-assign': ['error', 'except-parens'],
      'no-self-assign': 'error',
      'no-self-compare': 'error',
      'no-constant-condition': ['error', { checkLoops: false }],
      'no-unsafe-negation': 'error',
      'valid-typeof': 'error',
      'use-isnan': 'error',
      'no-compare-neg-zero': 'error',
      'no-obj-calls': 'error',
      'no-sparse-arrays': 'error',
      'no-unexpected-multiline': 'error',
      'no-unused-vars': ['warn', { vars:'local', args:'none', caughtErrors:'none' }],
    },
  },
  {
    files: [
      'js/app/core/01-state-data.js',
      'js/app/core/02-rules.js',
      'js/app/core/03-battle-model.js',
      'js/app/core/04-schema.js',
      'js/app/ui/26-encounter.js',
    ],
    languageOptions: { sourceType: 'module' },
  },
];
