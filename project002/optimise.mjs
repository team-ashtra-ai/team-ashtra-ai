// Build-time only. Preserve selector order, pseudo-class specificity and dynamic states.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { transformSync } from 'esbuild';
import postcss from 'postcss';
import selectors from 'postcss-selector-parser';

const { root, bundles, classes } = JSON.parse(readFileSync(0, 'utf8'));
const used = new Set(classes);
const read = name => readFileSync(join(root, name), 'utf8');
for (const name of bundles.filter(name => name.endsWith('.js'))) {
  // Include selectors and states produced after initial render.
  for (const word of read(name).match(/[\w-]+/g)) used.add(word);
}
const prune = selectors(list => {
  for (const selector of [...list.nodes]) {
    // Only require direct class selectors. Never simplify :not(), :is() or :has().
    if (selector.nodes.some(n => n.type === 'class' && !used.has(n.value))) selector.remove();
  }
});
for (const name of bundles) {
  const loader = name.endsWith('.css') ? 'css' : 'js';
  let source = read(name);
  if (loader === 'css') {
    const sheet = postcss.parse(source);
    sheet.walkRules(rule => {
      const kept = prune.processSync(rule.selector);
      if (kept.trim()) rule.selector = kept;
      else rule.remove();
    });
    sheet.walkAtRules('font-face', rule => {
      if (rule.toString().includes('.woff"')) rule.remove();
    });
    source = sheet.toString();
  }
  const result = transformSync(source, {
    loader, minify: true, charset: 'utf8', legalComments: 'inline',
    target: ['safari15.4','chrome105','firefox110'], sourcefile: name
  });
  if (result.warnings.length) throw Error(JSON.stringify(result.warnings));
  writeFileSync(join(root, name), result.code);
}
