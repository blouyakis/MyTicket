// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  // Generated files, and the Deno edge function (checked with `deno check` instead).
  globalIgnores(['dist/*', '.expo/*', 'supabase/functions/*']),
  expoConfig,
  eslintPluginPrettierRecommended,
  {
    rules: {
      // React Compiler rules that flag existing patterns in the screens and data provider.
      // Kept as warnings so they stay visible; fix them in their own change, then make them errors.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
    },
  },
]);
