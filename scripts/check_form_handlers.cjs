// Exercise the actual legacy handler: AJAX-owned forms must not open mailto.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('assets/js/site.js', 'utf8');
const block = source.slice(source.indexOf('// forms: endpoint'), source.indexOf('// EdBot'));
assert.ok(block.length > 100);
const forms = [true, false].map(ajax => ({
  prevented: 0,
  classList: {contains: name => ajax && name === 'ajax-form'},
  querySelector: () => null,
  reportValidity: () => false,
  addEventListener(_, handler) { this.handler = handler; },
}));
vm.runInNewContext(block, {
  document: {querySelectorAll: selector => selector === 'form[data-smart-form]' ? forms : []},
});
(async () => {
  for (const form of forms) await form.handler({preventDefault() { form.prevented++; }});
  assert.equal(forms[0].prevented, 0, 'AJAX owner must retain control');
  assert.equal(forms[1].prevented, 1, 'Standalone smart form must retain its handler');
  console.log('Form ownership regression checks passed.');
})();
