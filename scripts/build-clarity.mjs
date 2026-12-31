// Generate the browser script and its original module URL from the same SDK. Pages builds
// exclude node_modules, so this small assembly step uses the package's own
// index and script injector without introducing a second analytics runtime.
import {readFileSync, writeFileSync} from 'node:fs';

const index = readFileSync('node_modules/@microsoft/clarity/index.js', 'utf8');
const utils = readFileSync('node_modules/@microsoft/clarity/src/utils.js', 'utf8');
const importLine = 'import { injectScript } from "./src/utils.js"';
if (!index.includes(importLine) || !index.includes('export default Clarity;') || !utils.includes('export function injectScript')) {
  throw new Error('Unexpected @microsoft/clarity package layout.');
}
const moduleSource = index
  .replace(importLine, utils.replace('export function injectScript', 'function injectScript'));
const bundle = '(function () {\n' + moduleSource
  .replace('export default Clarity;', 'window.AshtraClaritySDK = Clarity;') + '\n})();\n';
writeFileSync('assets/js/clarity-sdk.js', bundle);
writeFileSync('assets/js/clarity-sdk.mjs', moduleSource);
console.log('Built the browser script from @microsoft/clarity.');
