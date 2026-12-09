// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// pdf-lib (and its copy of tslib) imports tslib in a way Metro's web bundle can't interop with,
// which crashes the page with "Cannot destructure property '__extends'". Point every tslib
// import at tslib's plain ES module build, which has all the helpers both versions need.
const tslibEs6 = path.join(__dirname, 'node_modules/tslib/tslib.es6.js');
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'tslib') return { type: 'sourceFile', filePath: tslibEs6 };
  return (upstream ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
