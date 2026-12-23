module.exports = {
  '*.{ts,tsx}': ['oxfmt --no-error-on-unmatched-pattern', 'oxlint --fix', () => 'npm run typecheck'],
  '*.md': ['oxfmt --no-error-on-unmatched-pattern', 'markdownlint --fix'],
  '*.{json,yml,yaml}': ['oxfmt --no-error-on-unmatched-pattern'],
  '*.css': ['oxfmt --no-error-on-unmatched-pattern'],
};
