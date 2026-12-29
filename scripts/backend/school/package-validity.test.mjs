import test from 'node:test';
import assert from 'node:assert/strict';
import { packageSlotFits } from '../../../assets/js/school-desk.mjs';

test('live package covers a lesson ending exactly at effective expiry', () => {
  const pack = {test:false,expiresAt:'2027-12-29T15:00:00Z'};
  assert.equal(packageSlotFits(pack,'2027-12-29T14:00:00Z'),true);
  assert.equal(packageSlotFits(pack,'2027-12-29T14:01:00Z'),false);
  assert.equal(packageSlotFits(pack,'invalid'),false);
  assert.equal(packageSlotFits({...pack,expiresAt:'invalid'},'2027-12-29T14:00:00Z'),false);
});
test('validity filter preserves sandbox compatibility', () => {
  assert.equal(packageSlotFits({test:true,expiresAt:'2027-12-29T15:00:00Z'},'2028-01-01T15:00:00Z'),true);
});
