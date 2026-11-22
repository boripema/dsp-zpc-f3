// Run: node planning/plan-sync.test.js  (checks the sync decision rules; no Google or GitHub needed)
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const ctx = {};
vm.runInNewContext(fs.readFileSync(__dirname + '/plan-sync.gs', 'utf8') + '\nthis.decide = decide;', ctx);
const v = (owner, status) => ({ owner, status });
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
console.log('plan-sync decide: all checks pass');
