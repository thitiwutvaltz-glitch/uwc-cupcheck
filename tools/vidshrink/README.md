# vidshrink
`physio/vidshrink.js` = `shrink.js` bundled with [mediabunny](https://mediabunny.dev) 1.66.8 (MPL-2.0).
Rebuild: `npm i esbuild mediabunny@1.66.8 && npx esbuild shrink.js --bundle --minify --format=esm --target=safari16.4,chrome100 --legal-comments=inline --outfile=vidshrink.js`
The physio page loads it from one fixed commit with an integrity hash: after a rebuild, change both in `VID_LIB`.
