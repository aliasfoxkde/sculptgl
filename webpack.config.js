var CopyWebpackPlugin = require('copy-webpack-plugin');
var path = require('path');

module.exports = function (env) {
  env = env || {};

  var config = {
    entry: './main.js',
    output: {
      library: 'sculptgl',
      libraryTarget: 'umd',
      path: path.resolve(__dirname, 'app'),
      filename: 'sculptgl.js',
      clean: true // Clean output directory before build
    },
    resolve: {
      modules: [
        path.join(__dirname, 'src'),
        path.join(__dirname, 'lib'),
        path.join(__dirname, 'node_modules')
      ]
    },
    module: {
      rules: [{
        test: /\.glsl$/,
        loader: 'raw-loader'
      }]
    },
    plugins: [],
    optimization: {
      splitChunks: false, // Keep as single bundle for simplicity
      minimize: env.release || env.website,

    }
  };

  config.mode = (env.release || env.website) ? 'production' : 'development';

  // Performance configuration
  config.performance = {
    hints: env.release || env.website ? 'warning' : false,
    maxEntrypointSize: 1024000, // 1 MB - increased for WebGL app
    maxAssetSize: 1024000, // 1 MB
    assetFilter: function(assetFilename) {
      // Only warn about JS bundles, not images/textures
      return assetFilename.endsWith('.js');
    }
  };

  var indexFile;
  if (env.release) {
    indexFile = 'tools/index.release.html';
  } else if (env.website) {
    indexFile = 'tools/index.website.html';
  } else {
    indexFile = 'tools/index.dev.html';
  }

  // Copy static assets and PWA files
  var copyPatterns = [
    { from: 'tools/authSuccess.html', to: 'authSuccess.html' },
    { from: indexFile, to: 'index.html' },
    { from: 'app/css', to: 'css' },
    { from: 'app/resources', to: 'resources' },
    { from: 'app/worker', to: 'worker' },
    { from: 'lib', to: 'lib' },
    // PWA files
    { from: 'app/manifest.json', to: 'manifest.json' },
    { from: 'app/sw.js', to: 'sw.js' },
    { from: 'app/404.html', to: '404.html' }
  ];

  // Add icons if they exist
  try {
    if (require('fs').existsSync(path.join(__dirname, 'app/icons'))) {
      copyPatterns.push({ from: 'app/icons', to: 'icons' });
    }
  } catch (e) {
    // Icons directory doesn't exist yet
  }

  // Add Cloudflare Pages configuration files for production builds
  if (env.release || env.website) {
    copyPatterns.push(
      { from: '_redirects', to: '_redirects', toType: 'file' },
      { from: '_headers', to: '_headers', toType: 'file' }
    );
  }

  config.plugins.push(new CopyWebpackPlugin({
    patterns: copyPatterns
  }));

  if (env.release) {
    config.module.rules.push({
      test: /\.js$/,
      use: [{
        loader: 'babel-loader',
        options: {
          presets: ['@babel/preset-env']
        }
      }]
    });
  }

  return config;
};
