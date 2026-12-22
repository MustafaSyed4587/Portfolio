const test=require('node:test'),assert=require('node:assert/strict'),R=require('../js/reconcile.js');
const ids=a=>a.map(x=>x.id);
test('reads money the way statements print it',()=>{
 for(const [s,v] of [['$1,234.50',123450],['(45.00)',-4500],['45.00-',-4500],['-0.07',-7],['12',1200],['.5',50],['abc',null],['',null],['1.234',null]])assert.equal(R.cents(s),v,s);
});
test('reads dates, spots day-first files and rejects impossible dates',()=>{
 assert.equal(R.iso(R.day('2026-11-03')),'2026-11-03');assert.equal(R.iso(R.day('11/03/2026')),'2026-11-03');assert.equal(R.day('2026-02-30'),null);
 const t=R.readTable('Date,Description,Amount\n03/11/2026,a,1\n25/11/2026,b,2\n','b');assert.equal(t.dayFirst,true);assert.equal(R.iso(t.items[0].date),'2026-11-03');
});
test('reads quoted cells, money-in and money-out columns, and reports bad rows',()=>{
 const t=R.readTable('\uFEFFPosted Date,Details,Withdrawals,Deposits\r\n2026-11-01,"Smith, ""Joe""",10.00,\r\n2026-11-02,Pay,,99.99\r\nbad,x,1,\r\n','b');
 assert.deepEqual(t.items.map(i=>[i.text,i.amt]),[['Smith, "Joe"',-1000],['Pay',9999]]);assert.deepEqual(t.skipped,[{line:4,why:'date not readable'}]);
 assert.throws(()=>R.readTable('a,b\n1,2','b'),/date column/);
});
test('spots swapped digits',()=>{assert.ok(R.swapped(54000,45000));assert.ok(!R.swapped(54000,54009));assert.ok(!R.swapped(-540,450));assert.ok(!R.swapped(12345,12345))});
test('exports cannot run as spreadsheet formulas',()=>{assert.equal(R.toCSV([['=1+1','-5.00','a,b']]),"'=1+1,-5.00,\"a,b\"\r\n")});
test('a batch is automatic only when one set from a single day fits',()=>{
 const x=(id,date,amt)=>({id,date,amt,text:id,ref:''}),b=[x('deposit',10,1000)];
 assert.equal(R.reconcile(b,[x('one',9,600),x('two',9,400)]).matched.length,1);
 assert.equal(R.reconcile(b,[x('one',8,600),x('two',9,400)]).matched.length,0);
 assert.equal(R.reconcile(b,[x('one',9,600),x('two',9,400),x('three',9,700),x('four',9,300)]).matched.length,0);
});
test('300 generated months: automatic matches are never wrong and every line is accounted for',()=>{
 let auto=0,wrong=0,links=0,found=0;
 for(let s=1;s<=300;s++){
  const d=R.sample(s),r=R.reconcile(d.bank,d.ledger);
  const face=Object.fromEntries([...d.bank,...d.ledger].map(x=>[x.id,x.date+x.text+x.ref+x.amt])); // a planted duplicate is identical to its original, so either copy is right
  const key=(b,l)=>b.map(i=>face[i]).sort().join()+'|'+l.map(i=>face[i]).sort().join(),T=new Set(d.truth.map(t=>key(t.bank,t.ledger)));
  for(const m of r.matched){auto++;if(!T.has(key(ids(m.bank),ids(m.ledger))))wrong++}
  const got=new Set([...r.matched,...r.review].map(m=>key(ids(m.bank),ids(m.ledger))));
  for(const t of d.truth){links++;if(got.has(key(t.bank,t.ledger)))found++}
  const all=[...r.matched,...r.review];assert.equal(all.flatMap(m=>m.bank).length,d.bank.length);assert.equal(all.flatMap(m=>m.ledger).length,d.ledger.length);
 }
 console.log(`automatic matches ${auto}, wrong ${wrong}; right answer matched or suggested ${found} of ${links} (${(found/links*100).toFixed(2)}%)`);
 assert.ok(wrong/auto<.001);assert.ok(found/links>.98);
});
test('rejecting every suggestion still leads to a reconciled month',()=>{
 for(let s=1;s<=100;s++){const d=R.sample(s),r=R.reconcile(d.bank,d.ledger);for(let i=0;i<r.review.length;i++){const x=r.review[i],c=R.CHOICES[x.kind];x.status=c.some(k=>k[0]==='reject')?'reject':c[0][0];if(x.status==='reject')r.review.push(...r.split(x))}
  const t=R.statement(r,d.bank,d.ledger,d.openBank,d.openLedger);assert.equal(t.diff,0);assert.ok(t.done)}
});
test('300 generated months: resolving every item brings the difference to zero',()=>{
 for(let s=1;s<=300;s++){const d=R.sample(s),r=R.reconcile(d.bank,d.ledger);assert.ok(!R.statement(r,d.bank,d.ledger,d.openBank,d.openLedger).done);
  r.review.forEach(x=>x.status=R.CHOICES[x.kind][0][0]);const t=R.statement(r,d.bank,d.ledger,d.openBank,d.openLedger);assert.equal(t.diff,0);assert.ok(t.done)}
});
