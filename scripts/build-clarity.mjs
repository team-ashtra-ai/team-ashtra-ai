// Publish the installed Microsoft SDK as a browser ESM asset. Pages builds
// exclude node_modules, so this small assembly step uses the package's own
// index and script injector without introducing a second analytics runtime.
import {readFileSync, writeFileSync} from 'node:fs';

const index = readFileSync('node_modules/@microsoft/clarity/index.js', 'utf8');
const utils = readFileSync('node_modules/@microsoft/clarity/src/utils.js', 'utf8');
const importLine = 'import { injectScript } from "./src/utils.js"';
if (!index.includes(importLine) || !index.includes('export default Clarity;') || !utils.includes('export function injectScript')) {
  throw new Error('Unexpected @microsoft/clarity package layout.');
}
const bundle = '(function () {\n' + index
  .replace(importLine, utils.replace('export function injectScript', 'function injectScript'))
  .replace('export default Clarity;', 'window.AshtraClaritySDK = Clarity;') + '\n})();\n';
writeFileSync('assets/js/clarity-sdk.js', bundle);
console.log('Built the browser script from @microsoft/clarity.');
