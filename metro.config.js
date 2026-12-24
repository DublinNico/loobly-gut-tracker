// Metro = the bundler that packs our code for the phone and the browser.
// We only customise it for the BROWSER preview of the database
// (expo-sqlite's own setup notes). The phone app is unaffected.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 1. In the browser, SQLite runs as WebAssembly (a .wasm file). Tell Metro
//    it may bundle .wasm files.
if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}

// 2. expo-sqlite's setup notes also ask for these two "cross-origin isolation"
//    headers (they unlock SharedArrayBuffer, used by its synchronous API).
//    Checked in Chrome: Metro's responses get them, the HTML page doesn't,
//    and our async-only database code works either way. Kept as documented,
//    localhost only (Loobly has no website).
const enhanceMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, metroServer) => {
  const enhancedMiddleware = enhanceMiddleware ? enhanceMiddleware(middleware, metroServer) : middleware;
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return enhancedMiddleware(req, res, next);
  };
};

module.exports = config;
