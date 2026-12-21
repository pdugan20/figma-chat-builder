#!/bin/bash
# iMessage AI Chat Builder - Local Development Setup Script

set -e  # Exit on any error

echo "iMessage AI Chat Builder - Development Setup"
echo "============================================="

CDPATH= cd "$(dirname "$0")/.."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Install version $(cat .nvmrc) from https://nodejs.org/"
    exit 1
fi

# Check the Node.js version against engines.node in package.json. This runs
# before npm install, so it can't use the semver package.
REQUIRED_NODE=$(node -p 'require("./package.json").engines.node')
if ! node -e '
  function compare(a, b) {
    a = a.split(".");
    b = b.split(".");
    for (var i = 0; i < 3; i++) {
      var difference = (Number(a[i]) || 0) - (Number(b[i]) || 0);
      if (difference) return difference;
    }
    return 0;
  }
  var matches = process.argv[1].split(" ").every(function (part) {
    var bound = /^(>=|<)([0-9]+([.][0-9]+){0,2})$/.exec(part);
    if (!bound) throw new Error("Unsupported Node.js range in package.json: " + part);
    var difference = compare(process.versions.node, bound[2]);
    return bound[1] === ">=" ? difference >= 0 : difference < 0;
  });
  process.exit(matches ? 0 : 1);
' "$REQUIRED_NODE"; then
    echo "❌ Node.js $REQUIRED_NODE is required. Current version: $(node -v)"
    exit 1
fi

echo "✅ Node.js $(node -v) detected"

# Check if npm is available
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not available"
    exit 1
fi

echo "✅ npm $(npm -v) detected"

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Check if TypeScript is available globally or locally
if ! command -v tsc &> /dev/null && ! npx tsc --version &> /dev/null; then
    echo "⚠️  TypeScript not found globally, using local version via npx"
fi

# Run initial checks
echo "🔍 Running code quality checks..."

# Format code
echo "  • Running Prettier..."
npm run style:write || { echo "❌ Prettier failed"; exit 1; }

# Lint code
echo "  • Running ESLint..."
npm run lint:fix || { echo "❌ ESLint failed"; exit 1; }

# Type check
echo "  • Running TypeScript type check..."
npx tsc --noEmit --skipLibCheck || { echo "❌ TypeScript check failed"; exit 1; }

# Run tests
echo "  • Running tests..."
npm test -- --passWithNoTests || { echo "❌ Tests failed"; exit 1; }

# Setup git hooks
echo "⚙️  Setting up git hooks..."
chmod +x .githooks/pre-commit
chmod +x dev-scripts/setup-hooks.sh
./dev-scripts/setup-hooks.sh

# Make other scripts executable
chmod +x dev-scripts/*.sh

echo "✅ Installation complete!"
echo ""
echo "Next steps:"
echo "1. Start development: 'npm run watch'"
echo "2. Build for production: 'npm run build'"
echo "3. Test the plugin in Figma"
echo ""
echo "🎉 Your Figma plugin development environment is ready!"