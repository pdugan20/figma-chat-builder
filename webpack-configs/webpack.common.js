const HtmlInlineScriptPlugin = require('html-inline-script-webpack-plugin');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CaseSensitivePathsPlugin = require('case-sensitive-paths-webpack-plugin');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const { DefinePlugin } = require('webpack');

const paths = require('./paths.js');

module.exports = (env, argv) => ({
  entry: {
    ui: paths.uiIndex,
    plugin: paths.pluginIndex,
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        // The typescript7 alias is TypeScript 7. The typescript package stays on 6 for ESLint.
        use: { loader: 'ts-loader', options: { compiler: 'typescript7' } },
        exclude: /node_modules/,
      },
      {
        test: /\.css$/i,
        use: ['style-loader', 'css-loader', 'postcss-loader'],
      },
      {
        test: /\.(png|jpg|gif|webp|svg)$/,
        loader: 'url-loader',
      },
      {
        test: /\.(woff|woff2|eot|ttf|otf)$/,
        type: 'asset/resource',
      },
    ],
  },
  resolve: { extensions: ['.tsx', '.ts', '.jsx', '.js'] },
  output: {
    filename: '[name].js',
    path: paths.appBuild,
    publicPath: '/',
    assetModuleFilename: '[name][ext]',
  },
  plugins: [
    new CleanWebpackPlugin(),
    new CaseSensitivePathsPlugin(),
    new DefinePlugin({
      'process.env.NODE_ENV': JSON.stringify(argv.mode || 'development'),
      'process.env.USE_TEST_DATA': JSON.stringify(env?.testdata ? 'true' : 'false'),
      'process.env.SHOW_DEBUG': JSON.stringify(env?.debug ? 'true' : 'false'),
    }),
    new HtmlWebpackPlugin({
      template: paths.uiHtml,
      filename: 'ui.html',
      chunks: ['ui'],
      cache: false,
    }),
    new HtmlInlineScriptPlugin({
      scriptMatchPattern: [/ui\.js$/],
    }),
  ],
});
