// Oxlint has no built-in no-restricted-syntax, so this small plugin supplies it.
// It takes the same options as the ESLint rule, a list of { selector, message }.

const plugin = {
  meta: { name: 'local' },
  rules: {
    'no-restricted-syntax': {
      meta: { type: 'problem', schema: false },
      create(context) {
        return Object.fromEntries(
          context.options.map(({ selector, message }) => [selector, (node) => context.report({ node, message })])
        );
      },
    },
  },
};

export default plugin;
