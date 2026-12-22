module.exports = {
  '*.{ts,tsx}': ['prettier --write', 'eslint --fix', () => 'npm run typecheck'],
  '*.md': ['prettier --write', 'markdownlint --fix'],
  '*.{json,yml,yaml}': ['prettier --write'],
  '*.css': ['prettier --write'],
};
