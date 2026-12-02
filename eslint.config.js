import eslint from '@eslint/js';
import globals from 'globals';

export default [
  {ignores:['dist/**','test-results/**','playwright-report/**']},
  eslint.configs.recommended,
  {files:['server/**/*.mjs','test/**/*.{mjs,js}','*.js'],languageOptions:{globals:globals.node}},
  {files:['src/**/*.{js,jsx}'],languageOptions:{globals:globals.browser,parserOptions:{ecmaFeatures:{jsx:true}}}},
  {files:['src/**/*.jsx'],rules:{'no-unused-vars':'off'}}
];
