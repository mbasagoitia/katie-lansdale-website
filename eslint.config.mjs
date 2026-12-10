import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/preview-engine/**",
  ]),
  // Studio navigation is handled by Sanity; plain links deliberately reload it.
  {files: ["sanity/components/HonorsEditorNotice.tsx", "sanity/components/MusicStoreNotice.tsx"], rules: {"@next/next/no-html-link-for-pages": "off"}},
]);

export default eslintConfig;
