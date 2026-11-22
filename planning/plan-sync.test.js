// Run: node planning/plan-sync.test.js  (checks the sync decision rules; no Google or GitHub needed)
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const ctx = {};
vm.runInNewContext(fs.readFileSync(__dirname + '/plan-sync.gs', 'utf8') + '\nthis.decide = decide;', ctx);
const v = (owner, status, extra) => Object.assign({ title: 'Task', milestone: 'Report draft', doneWhen: 'it is done', owner, status }, extra);
const last = v('Bor', 'To do');

assert.equal(ctx.decide(v('Bor', 'To do'), v('Bor', 'To do'), last, false).action, 'none');
assert.equal(ctx.decide(v('Hanna', 'To do'), v('Bor', 'To do'), last, false).action, 'push'); // Sheet edit goes to GitHub
assert.deepEqual(ctx.decide(v('Bor', 'To do'), v('Bor', 'Done'), last, false).value, v('Bor', 'Done')); // GitHub edit comes in
const clash = ctx.decide(v('Hanna', 'To do'), v('Jasper', 'Doing'), last, false);
assert.equal(clash.action, 'none');
assert.ok(clash.check.startsWith('Clash'));
assert.deepEqual(clash.synced, last); // stays a clash until someone chooses
assert.equal(ctx.decide(v('Hanna', 'To do'), v('Jasper', 'Doing'), last, true).action, 'push'); // chosen in the Sheet
assert.equal(ctx.decide(v('Bor', 'Doing'), v('Bor', 'Doing'), last, false).action, 'none'); // both made the same change

// Task, milestone and "Done when" sync too, field by field.
const both = ctx.decide(v('Bor', 'To do', { title: 'New name' }), v('Bor', 'Doing'), last, false);
assert.equal(both.action, 'push'); // Sheet renamed, GitHub set Doing: no clash, both kept
assert.deepEqual(both.value, v('Bor', 'Doing', { title: 'New name' }));
const t = ctx.decide(v('Bor', 'To do', { doneWhen: 'A' }), v('Bor', 'To do', { doneWhen: 'B' }), last, false);
assert.ok(t.check.includes('Done when = B')); // same field changed in both places
assert.deepEqual(ctx.decide(v('Bor', 'To do'), v('Bor', 'To do', { milestone: 'Hand-in' }), last, false).value,
  v('Bor', 'To do', { milestone: 'Hand-in' })); // milestone moved on GitHub comes in

// First sync after this update: synced task, milestone and "Done when" are still empty. No false clash.
const old = v('Bor', 'To do', { title: '', milestone: '', doneWhen: '' });
assert.equal(ctx.decide(v('Bor', 'To do'), v('Bor', 'To do'), old, false).action, 'none');
console.log('plan-sync decide: all checks pass');
