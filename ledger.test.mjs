import {test} from 'node:test';
import assert from 'node:assert/strict';
import {empty,validate,amountToPaise,validDay,monthReport,budgetRollover,previousMonth,sample,visible,toCSV} from './ledger.mjs';

test('parses money as integer paise',()=>{ assert.equal(amountToPaise('18.25'),1825);assert.equal(amountToPaise('8.5'),850);});
test('invalid money rejected',()=>{ for(const x of ['0','1.123','-5','1e3','100000000','1,500'])assert.throws(()=>amountToPaise(x)); });
test('calendar validation respects leap years',()=>{assert.equal(validDay('2024-02-29'),true);assert.equal(validDay('2025-02-29'),false);});
test('shared ledger calculations and budgets',()=>{const r=monthReport(sample('2026-12'),'2026-12');assert.equal(r.income,7200000);assert.equal(r.expense,2400000);assert.equal(r.net,4800000);assert.equal(r.budgets.find(x=>x.category==='Housing').spent,1850000);});
test('trend crosses the year boundary',()=>{const r=monthReport(empty(),'2026-01');assert.deepEqual(r.timeline.map(x=>x.month),['2025-08','2025-09','2025-10','2025-11','2025-12','2026-01']);});
test('search and filter are scoped to selected month',()=>{const r=visible(sample('2026-12'),'2026-12','expense','GROCERIES');assert.equal(r.length,1);assert.equal(r[0].category,'Food');});
test('rejects duplicate or malformed backup data',()=>{const a=sample('2026-12');assert.throws(()=>validate({...a,transactions:[a.transactions[0],a.transactions[0]]}));assert.throws(()=>validate({...a,budgets:[a.budgets[0],a.budgets[0]]}));assert.throws(()=>validate({...a,currency:'USD'}));});
test('CSV preserves exact decimals and protects notes',()=>{const r=toCSV([{date:'2026-12-01',type:'expense',category:'Other',paise:125,note:'=1+2'}]);assert.ok(r.includes('"1.25"'));assert.ok(r.includes('"\'=1+2"'));});

test('savings rate handles savings, overspending, and no income',()=>{
  assert.ok(Math.abs(monthReport(sample('2026-12'),'2026-12').savingsRate-66.6666666667)<1e-8);
  const db=empty();
  assert.equal(monthReport(db,'2026-12').savingsRate,null);
  db.transactions=[{date:'2026-12-01',type:'income',paise:1000},{date:'2026-12-03',type:'expense',paise:1250,category:'Other'}];
  assert.equal(monthReport(db,'2026-12').savingsRate,-25);
});
test('category breakdown is ranked, month-specific, and expense-only',()=>{
  const {spending}=monthReport(sample('2026-12'),'2026-12');
  assert.deepEqual(spending.map(row=>row.category),['Housing','Food','Bills','Transport']);
  assert.ok(Math.abs(spending.reduce((total,row)=>total+row.share,0)-100)<1e-10);
  assert.deepEqual(monthReport(empty(),'2026-12').spending,[]);
});
test('rollover copies missing categories and preserves existing limits',()=>{
  const db=sample('2026-12'), first=budgetRollover(db,'2026-12');
  assert.deepEqual(first.additions,[{month:'2026-12',category:'Shopping',paise:700000}]);
  assert.equal(first.budgets.find(x=>x.month==='2026-12'&&x.category==='Food').paise,600000);
  assert.equal(db.budgets.some(x=>x.month==='2026-12'&&x.category==='Shopping'),false);
  assert.deepEqual(budgetRollover({...db,budgets:first.budgets},'2026-12').additions,[]);
  assert.doesNotThrow(()=>validate({...db,budgets:first.budgets}));
});
test('rollover handles January and date bounds',()=>{
  assert.equal(previousMonth('2026-01'),'2025-12');
  assert.equal(previousMonth('2000-01'),null);
  assert.equal(previousMonth('2026-00'),null);
  assert.equal(budgetRollover(sample('2026-01'),'2026-01').additions.length,1);
});
