const test=require('node:test'),assert=require('node:assert/strict'),M=require('../js/renewal.js');
const base={base:M.LATEST,shift:0,income:2.5,loss:5,costs:2.5,action:'none',prepay:10},med=a=>a.sort((x,y)=>x-y)[a.length>>1];
test('payments match a month-by-month amortization',()=>{
 for(const [P,r,y] of [[100000,6,25],[500000,2.61,30],[640000,5.96,25],[80000,0,10]]){
  const p=M.payment(P,r,y*12),i=Math.pow(1+r/200,1/6)-1;let b=P;for(let k=1;k<=y*12;k++){b=b*(1+i)-p;if(k===60)assert.ok(Math.abs(b-M.balance(P,r,y*12,60))<.01)}assert.ok(Math.abs(b)<.01,`${P} ${r} ${y}: ${b}`)}
 assert.equal(M.payment(100000,6,300).toFixed(2),'639.81'); // standard Canadian reference figure
});
test('simulated borrowers look like the published ones',()=>{
 const b=M.portfolio(40000,9);
 for(const t of ['ins','un'])for(let q=0;q<8;q++){const a=b.filter(x=>x.type===t&&x.q===q),l=med(a.map(x=>x.loan/x.income*100)),d=med(a.map(x=>x.pay*12/x.income*100));
  console.log(`${t} ${M.QUARTER(q)}: loan-to-income ${l.toFixed(0)}% (published ${M.LTI[t][q].toFixed(0)}%), payment-to-income ${d.toFixed(1)}% (published ${M.DSR[t][q].toFixed(1)}%)`);
  assert.ok(Math.abs(l/M.LTI[t][q]-1)<.12);assert.ok(Math.abs(d-M.DSR[t][q])<2.5)}
});
test('everyone was inside the limit when they borrowed',()=>{for(const x of M.renew(M.portfolio(),base).list)assert.ok(x.tds0<=M.LIMIT+1e-9)});
test('pressure rises with rates, falls with income, and extending lowers payments',()=>{
 const b=M.portfolio();let last=-1;for(let s=-2;s<=4;s+=.5){const r=M.renew(b,{...base,shift:s}).over;assert.ok(r>=last);last=r}
 assert.ok(M.renew(b,{...base,shift:2,income:4}).over<=M.renew(b,{...base,shift:2,income:1}).over);
 const e=M.renew(b,{...base,action:'extend'}).list;M.renew(b,base).list.forEach((x,i)=>assert.ok(e[i].newPay<=x.newPay+1e-6));
 for(let l=0,p=-1;l<=30;l+=5){const o=M.renew(b,{...base,loss:l}).over;assert.ok(o>=p);p=o}
 console.log('share over the limit, rate shift by income loss: '+[-1,0,1,2,3].map(s=>s+': '+[0,5,10,20].map(l=>(M.renew(b,{...base,shift:s,loss:l}).over*100).toFixed(1)).join(' / ')).join('; '));
 const r=M.renew(b,base);console.log(`base case: ${(r.up*100).toFixed(0)}% pay more, median change $${r.medChange.toFixed(0)}, over limit ${(r.over*100).toFixed(1)}%; +2 points: ${(M.renew(b,{...base,shift:2}).over*100).toFixed(1)}%`);
 console.log(r.quarters.map((q,i)=>`${M.QUARTER(i)}: n ${q.n}, ${q.old.toFixed(2)}% before, median ${q.change.toFixed(0)}, over ${(q.over*100).toFixed(1)}%`).join('\n'));
});
