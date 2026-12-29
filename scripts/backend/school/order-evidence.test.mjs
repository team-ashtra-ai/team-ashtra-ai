import test from 'node:test';
import assert from 'node:assert/strict';
import {allocationMinor} from '../../../assets/js/school-desk.mjs';
test('BRL and USD allocations use exact minor units',()=>{
  for(const [value,expected] of [['0.01',1],['19,9',1990],['1.10',110],['25',2500],['999999999.99',99999999999]])
    assert.equal(allocationMinor(value),expected);
});
test('reject ambiguous, negative, zero and over-precise evidence amounts',()=>{
  for(const value of ['0','-1','1e2','1000000000','2.009','1,000.20','0,00',null]) assert.throws(()=>allocationMinor(value));
});
