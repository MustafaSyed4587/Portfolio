// Bank reconciliation engine. Amounts are whole cents, so nothing is lost to rounding.
(function(root){
'use strict';
const DAY=864e5;
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---- Reading files ---- */
function parseCSV(text){
 const rows=[];let row=[],cell='',q=false;text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}
  else if(c==='"')q=true;else if(c===','){row.push(cell);cell=''}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}
  else cell+=c}
 if(cell||row.length){row.push(cell);rows.push(row)}
 return rows.map(r=>r.map(x=>x.trim())).filter(r=>r.some(x=>x));
}
// "$1,234.50", "(45.00)", "45.00-" and "-45" all become signed cents. Anything else is null.
function cents(s){
 s=String(s).replace(/[$\s,]/g,'');const neg=/^\(.*\)$/.test(s)||/^-/.test(s)||/-$/.test(s);s=s.replace(/[()\-+]/g,'');
 const m=/^(\d*)(?:\.(\d{1,2}))?$/.exec(s);if(!m||s==='')return null;const v=(+m[1]||0)*100+ +((m[2]||'').padEnd(2,'0'));return neg?-v:v;
}
function day(s,dayFirst){
 let m=/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s),y,mo,d;
 if(m)[y,mo,d]=[+m[1],+m[2],+m[3]];else{m=/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(s);if(!m)return null;y=+m[3];[mo,d]=dayFirst?[+m[2],+m[1]]:[+m[1],+m[2]]}
 const t=Date.UTC(y,mo-1,d),D=new Date(t);return D.getUTCMonth()===mo-1&&D.getUTCDate()===d?t/DAY:null;
}
const iso=n=>new Date(n*DAY).toISOString().slice(0,10);
function readTable(text,side){
 const rows=parseCSV(text);if(rows.length<2)throw Error('This file has no rows under its header.');
 const h=rows[0].map(x=>x.toLowerCase()),find=re=>h.findIndex(x=>re.test(x));
 const c={date:find(/date|posted/),text:find(/desc|memo|payee|detail|name|narrat/),amount:find(/^amount|amount$|^value/),out:find(/debit|withdraw|paid out|money out/),in:find(/credit|deposit|paid in|money in/),ref:find(/^ref|cheque|check|number/)};
 if(c.date<0||c.text<0||(c.amount<0&&(c.in<0||c.out<0)))throw Error('I need a date column, a description column, and either an amount column or separate money-in and money-out columns.');
 const body=rows.slice(1),dayFirst=body.some(r=>/^(1[3-9]|2\d|3[01])[-/]\d{1,2}[-/]\d{4}/.test(r[c.date]||''));
 const items=[],skipped=[];
 body.forEach((r,i)=>{
  const date=day(r[c.date]||'',dayFirst);let amt;
  if(c.amount>=0)amt=cents(r[c.amount]||'');else{const a=cents(r[c.in]||'0'),b=cents(r[c.out]||'0');amt=a===null||b===null?null:Math.abs(a)-Math.abs(b)}
  if(date===null||amt===null||!amt)skipped.push({line:i+2,why:date===null?'date not readable':'amount missing or not readable'});
  else items.push({id:side+(i+1),date,text:r[c.text]||'(no description)',ref:c.ref>=0?r[c.ref]||'':'',amt});
 });
 return{items,skipped,dayFirst};
}

/* ---- Comparing descriptions ---- */
const NOISE=new Set('the and inc ltd co corp pos pmt payment purchase deposit dep e trf etransfer transfer pre auth debit credit card visa ref no chq cheque to from'.split(' '));
const words=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w&&!NOISE.has(w));
// Share of the shorter description's words that appear in the other. Banks cut words short, so a 4-letter prefix counts.
function alike(a,b){
 const A=words(a),B=words(b);if(!A.length||!B.length)return 0;const [s,l]=A.length<=B.length?[A,B]:[B,A];
 return s.filter(w=>l.some(x=>x===w||(w.length>3&&x.length>3&&(x.startsWith(w)||w.startsWith(x))))).length/s.length;
}
const refs=i=>new Set(((i.ref+' '+i.text).match(/\d{3,}/g)||[]).map(x=>x.replace(/^0+/,''))); // digits only, so INV62420 meets 62420
const sameRef=(a,b)=>{const B=refs(b);return[...refs(a)].some(r=>B.has(r))};
// Two neighbouring digits swapped, such as 540.00 and 450.00. The gap is then always divisible by 9.
function swapped(a,b){
 if(a===b||(a-b)%9||Math.sign(a)!==Math.sign(b))return false;const x=String(Math.abs(a)),y=String(Math.abs(b));if(x.length!==y.length)return false;
 const d=[...x].map((c,i)=>c!==y[i]?i:-1).filter(i=>i>=0);return d.length===2&&d[1]===d[0]+1&&x[d[0]]===y[d[1]]&&x[d[1]]===y[d[0]];
}
// Every set of 2 to max items that adds up to the target; stops after a second answer, since two answers means "not sure".
function combos(target,list,max=6){
 const found=[],pool=list.slice(0,20).sort((a,b)=>Math.abs(b.amt)-Math.abs(a.amt)),T=Math.abs(target);
 const rest=pool.map((_,i)=>pool.slice(i).reduce((s,x)=>s+Math.abs(x.amt),0)).concat(0);
 (function go(i,left,pick){if(found.length>1)return;if(!left){if(pick.length>1)found.push(pick);return}if(i>=pool.length||pick.length>=max||rest[i]<left)return;
  const a=Math.abs(pool[i].amt);if(a<=left)go(i+1,left-a,[...pick,pool[i]]);go(i+1,left,pick)})(0,T,[]);
 return found;
}

/* ---- Matching: strongest evidence first; weak evidence becomes a suggestion for a person ---- */
function reconcile(bank,ledger,opt={}){
 const days=opt.days??5,B=new Set(bank),L=new Set(ledger),matched=[],review=[];
 const near=(a,b,n=days)=>Math.abs(a.date-b.date)<=n;
 const take=(list,b,l,kind,why)=>{b.forEach(x=>B.delete(x));l.forEach(x=>L.delete(x));list.push({bank:b,ledger:l,kind,why})};
 // 1. Same amount, close date, and a shared reference or similar name
 const pairs=[];for(const b of B)for(const l of L)if(b.amt===l.amt&&near(b,l)){const r=sameRef(b,l),n=alike(b.text,l.text);pairs.push({b,l,r,n,score:(r?2:0)+n-Math.abs(b.date-l.date)/100})}
 pairs.sort((x,y)=>y.score-x.score||x.b.date-y.b.date);
 for(const p of pairs)if((p.r||p.n>=.5)&&B.has(p.b)&&L.has(p.l))take(matched,[p.b],[p.l],'exact',p.r?'Same amount and reference':'Same amount and similar name');
 // 2. Same amount and close date only: safe when nothing else could fit, otherwise a question
 for(const p of pairs)if(B.has(p.b)&&L.has(p.l)){
  const rivals=pairs.filter(q=>q!==p&&B.has(q.b)&&L.has(q.l)&&(q.b===p.b||q.l===p.l)).length;
  take(review,[p.b],[p.l],'amount',rivals?'Same amount, but more than one entry fits':'Same amount and close date, but the names differ');
 }
 // 3. One deposit that covers several entries, or the reverse. Automatic only if they share one day and no other set fits.
 for(const b of [...B]){const list=[...L].filter(l=>Math.sign(l.amt)===Math.sign(b.amt)&&l.date<=b.date&&near(b,l,days));const f=combos(b.amt,list);if(f.length===1&&f[0].every(l=>l.date===f[0][0].date))take(matched,[b],f[0],'batch',f[0].length+' entries from one day add up exactly, and no other set does');else if(f.length)take(review,[b],f[0],'batch',f.length>1?'Entries add up to this amount, but so does another set':f[0].length+' ledger entries add up to this bank line')}
 for(const l of [...L]){if(!L.has(l))continue;const list=[...B].filter(b=>Math.sign(b.amt)===Math.sign(l.amt)&&near(b,l));const f=combos(l.amt,list);if(f.length)take(review,f[0],[l],'batch',f.length>1?'Bank lines add up to this entry, but so does another set':f[0].length+' bank lines add up to this ledger entry')}
 // 4. Same payee, wrong amount
 const typo=[];for(const b of B)for(const l of L)if(Math.sign(b.amt)===Math.sign(l.amt)&&near(b,l)){const s=swapped(b.amt,l.amt),n=alike(b.text,l.text),gap=Math.abs(b.amt-l.amt)/Math.abs(b.amt);if((s&&n>=.5)||((n>=.5||sameRef(b,l))&&gap<=.25))typo.push({b,l,s,score:(s?1:0)+n-gap})}
 typo.sort((x,y)=>y.score-x.score);
 for(const p of typo)if(B.has(p.b)&&L.has(p.l))take(review,[p.b],[p.l],'typo',p.s?'Two digits look swapped in the ledger':'Same payee, different amount');
 // 5. What is left, with the most likely reason
 const end=Math.max(...bank.map(x=>x.date),...ledger.map(x=>x.date));
 const twin=(x,all)=>all.some(y=>y!==x&&y.amt===x.amt&&Math.abs(y.date-x.date)<=3&&alike(x.text,y.text)>=.99);
 const loneL=l=>twin(l,ledger)?['duplicate','Looks entered twice in the ledger']:end-l.date<=Math.max(days,7)?['timing','Near the end of the period, so the bank may not have cleared it yet']:['ledger-only','In the ledger, but the bank has no sign of it'];
 const loneB=b=>/fee|charge|interest|nsf|overdraft/i.test(b.text)?['bank-charge','A bank charge or interest line that was never recorded']:['bank-only','On the statement, but not in the ledger'];
 for(const l of [...L])take(review,[],[l],...loneL(l));
 for(const b of [...B])take(review,[b],[],...loneB(b));
 // A rejected suggestion becomes one new question per line, so nothing is left unresolved
 const split=r=>[...r.bank.map(b=>[[b],[],...loneB(b)]),...r.ledger.map(l=>[[],[l],...loneL(l)])].map(([bank,ledger,kind,why])=>({bank,ledger,kind,why,status:null,parent:r}));
 return{matched,review:review.map(r=>({...r,status:null})),split};
}
// What a reviewer can decide for each kind of item. "effect" says which balance it adjusts.
const CHOICES={
 amount:[['accept','Same transaction'],['reject','Not a match']],batch:[['accept','Same transaction'],['reject','Not a match']],
 typo:[['accept','Correct the ledger'],['reject','Not a match']],
 duplicate:[['reverse','Remove the duplicate'],['outstanding','Keep, not cleared yet']],
 timing:[['outstanding','Not cleared yet'],['reverse','Reverse the entry']],'ledger-only':[['outstanding','Not cleared yet'],['reverse','Reverse the entry']],
 'bank-charge':[['record','Record in the ledger'],['query','Ask the bank']],'bank-only':[['record','Record in the ledger'],['query','Ask the bank']]};
const total=a=>a.reduce((s,x)=>s+x.amt,0);
// Adjusted bank balance against adjusted ledger balance. They only agree when every difference is explained.
function statement(res,bank,ledger,openBank,openLedger){
 const s={bank:openBank+total(bank),ledger:openLedger+total(ledger),outstanding:0,recorded:0,corrected:0,reversed:0,query:0,open:0};
 for(const r of res.review){const d=total(r.bank)-total(r.ledger);
  if(r.status===null)s.open++;else if(r.status==='reject')continue; // its lines were split into new items
  else if(r.status==='accept')s.corrected+=d;else if(r.status==='outstanding')s.outstanding+=total(r.ledger);
  else if(r.status==='reverse')s.reversed-=total(r.ledger);else if(r.status==='record')s.recorded+=total(r.bank);
  else if(r.status==='query')s.query-=total(r.bank)}
 s.adjBank=s.bank+s.outstanding+s.query;s.adjLedger=s.ledger+s.recorded+s.corrected+s.reversed;s.diff=s.adjBank-s.adjLedger;
 s.done=!s.open&&!s.diff;return s;
}

/* ---- A made-up month for a made-up cafe, with known problems planted in it ---- */
function sample(seed=1){
 const R=rng(seed),pick=a=>a[R()*a.length|0],int=(a,b)=>a+Math.floor(R()*(b-a+1)),start=Date.UTC(2026,10,1)/DAY;
 const bank=[],ledger=[],truth=[];let nb=0,nl=0,chq=int(410,440);
 const b=(d,text,amt)=>{const x={id:'b'+ ++nb,date:start+d,text,ref:'',amt};bank.push(x);return x},l=(d,text,amt,ref='')=>{const x={id:'l'+ ++nl,date:start+d,text,ref,amt};ledger.push(x);return x};
 const same=(kind,B,L)=>truth.push({kind,bank:B.map(x=>x.id),ledger:L.map(x=>x.id)});
 const sup=[['Northside Produce','NORTHSIDE PROD'],['Lakeview Dairy','LAKEVIEW DAIRY'],['Bean Brothers Roasters','BEAN BROTHERS'],['Queen West Bakery','QUEEN WEST BAK'],['CleanPro Supplies','CLEANPRO SUPPL']];
 for(let d=0;d<30;d++){ // three tills, one deposit the next day
  const t=['Till 1 sales','Till 2 sales','Patio sales'].map(n=>l(d,n,int(18000,96000)));if(d<29)same('batch',[b(d+1,'MERCHANT SETTLEMENT '+int(1000,9999),total(t))],t);else t.forEach(x=>same('timing',[],[x]));
 }
 for(let i=0;i<26;i++){const d=int(0,25),s=pick(sup),a=-int(6000,88000),e=l(d,s[0],a,'INV'+int(10000,99999));same('exact',[b(d+int(0,3),s[1]+' '+e.ref.slice(3),a)],[e])}
 for(let i=0;i<7;i++){const d=i<5?int(0,18):int(24,28),a=-int(15000,120000),r=String(chq++),e=l(d,pick(['Window repair','Equipment lease','Plumbing','Flyers and print','Accounting']),a,r);if(i<5)same('exact',[b(d+int(1,4),'CHQ '+r,a)],[e]);else same('timing',[],[e])}
 for(const [n,t,a,d] of [['Rent','PRE AUTH HARBOUR PROPERTIES',-420000,0],['Hydro','TORONTO HYDRO PRE AUTH',-int(28000,41000),11],['Internet','ROGERS PRE AUTH',-11299,14],['Payroll','PAYROLL DEPOSIT RUN 1',-int(380000,460000),13],['Payroll','PAYROLL DEPOSIT RUN 2',-int(380000,460000),27]])same('named',[b(d+1,t,a)],[l(d,n,a)]);
 {const s=pick(sup),d=int(4,20);let a;do a=int(20000,89000);while(String(a)[1]===String(a)[2]||a%100===0);const x=[...String(a)];[x[1],x[2]]=[x[2],x[1]];same('typo',[b(d+1,s[1]+' INV',-a)],[l(d,s[0],-+x.join(''))])}
 {const e=ledger.find(x=>x.ref.startsWith('INV')),k=l(e.date-start+1,e.text,e.amt);same('duplicate',[],[k])}
 same('bank-charge',[b(29,'MONTHLY ACCOUNT FEE',-2995)],[]);same('bank-charge',[b(29,'INTEREST EARNED',int(400,1900))],[]);same('bank-charge',[b(int(8,22),'NSF RETURNED ITEM FEE',-4800)],[]);
 same('bank-only',[b(int(5,24),'POS STAPLES STORE 118',-int(3000,14000))],[]);
 const order=(x,y)=>x.date-y.date;return{bank:bank.sort(order),ledger:ledger.sort(order),truth,openBank:1825000,openLedger:1825000};
}
const quote=v=>{v=String(v);if(/^[=+\-@\t\r]/.test(v)&&!/^-?[\d.]+$/.test(v))v="'"+v;return/[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}; // a leading apostrophe stops spreadsheets running a cell as a formula
const toCSV=rows=>rows.map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
const api={parseCSV,cents,day,iso,readTable,alike,swapped,combos,reconcile,statement,sample,toCSV,total,CHOICES};
if(typeof module!=='undefined')module.exports=api;else root.Reconcile=api;
})(this);
