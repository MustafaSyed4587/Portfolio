// Mortgage renewal stress test. Rates and borrower ratios come from the Bank of Canada; the borrowers are simulated.
(function(root){
'use strict';
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// Average rate charged by chartered banks on new fixed mortgages of 5 years and over, percent.
// Bank of Canada series V122667780 (insured) and V122667786 (uninsured), Jan 2022 to Dec 2023.
const RATES={ins:[2.52,2.71,2.88,3.14,3.31,3.56,3.97,4.35,4.61,4.85,4.97,5.06,5.02,4.88,4.84,4.89,4.77,4.83,5.02,5.20,5.35,5.54,5.64,5.52],
 un:[2.61,2.81,3.02,3.26,3.41,3.70,4.05,4.44,4.80,5.01,5.17,5.22,5.20,5.09,5.11,5.08,5.04,5.12,5.31,5.46,5.69,5.79,6.00,5.96]};
const LATEST={ins:4.29,un:4.73,month:'2026-10'}; // same two series, last month available when this was written
// Median loan-to-income of new mortgages by quarter, percent, and the share of them above 450%.
const LTI={ins:[351.31,347.30,341.32,322.93,316.15,314.74,317.14,305.96],un:[309.13,302.99,285.11,269.91,267.79,270.01,272.34,260.16]};
const OVER450={ins:[15.36,14.40,10.78,2.92,1.10,1.10,1.10,1.10],un:[26.67,25.20,21.20,15.90,14.81,14.81,14.81,14.81]}; // after Q1 2023 the last value is carried forward
const DSR={ins:[18.03,18.87,20.61,21.90,22.14,21.67,22.23,22.64],un:[15.89,16.86,17.99,18.61,18.98,18.89,19.63,19.63]}; // published medians, used only to check the model
const LIMIT=.44; // total debt service limit for insured mortgages in Canada (CMHC)

// Canadian fixed mortgages compound twice a year, so the monthly rate is not the annual rate over twelve.
const monthly=r=>Math.pow(1+r/200,1/6)-1;
const payment=(P,r,n)=>{const i=monthly(r);return i?P*i/(1-Math.pow(1+i,-n)):P/n};
const balance=(P,r,n,k)=>{const i=monthly(r),p=payment(P,r,n);return i?P*Math.pow(1+i,k)-p*(Math.pow(1+i,k)-1)/i:P-p*k};
const normal=R=>Math.sqrt(-2*Math.log(1-R()))*Math.cos(2*Math.PI*R());
// How many standard deviations above the median a given upper share sits (bisection on the normal curve).
function z(share){const Q=x=>{const t=1/(1+.2316419*x),d=.3989423*Math.exp(-x*x/2);return d*t*(.3193815+t*(-.3565638+t*(1.781478+t*(-1.821256+t*1.330274))))};let lo=0,hi=5;for(let i=0;i<50;i++){const m=(lo+hi)/2;Q(m)>share?lo=m:hi=m}return lo}

/* Simulated borrowers who took a five-year fixed mortgage in 2022 or 2023 and so renew in 2027 or 2028. */
function portfolio(n=1200,seed=2027){
 const R=rng(seed),out=[];
 while(out.length<n){
  const m=Math.floor(R()*24),q=Math.floor(m/3),t=R()<.35?'ins':'un',years=t==='ins'?25:R()<.55?30:25,med=LTI[t][q]/100;
  const lti=Math.min(7.5,Math.max(.6,med*Math.exp(Math.log(4.5/med)/z(OVER450[t][q]/100)*normal(R)))),income=Math.min(420000,Math.max(48000,118000*Math.exp(.38*normal(R))));
  const P=Math.round(lti*income/1000)*1000,rate=Math.max(1.2,RATES[t][m]+.22*normal(R)),inc=income;
  const test=payment(P,Math.max(rate+2,5.25),years*12)*12/inc; // lenders must qualify borrowers at the higher of rate + 2 or 5.25%
  let other=.04+R()*.05+R()*R()*.16;if(test>LIMIT-.035)continue;other=Math.min(other,LIMIT-test); // tax, heat and other debts, capped so everyone passed at the start
  out.push({id:out.length+1,type:t,month:m,q,years,income:Math.round(inc),loan:P,rate:Math.round(rate*100)/100,other:other*inc/12,pay:payment(P,rate,years*12),bal:balance(P,rate,years*12,60),luck:normal(R),hit:R()});
 }
 return out;
}
/* Renew everyone. s: shift in points, income growth and other-cost growth in % a year,
   loss: share of households (%) whose income is 30% lower at renewal, action: none | extend | prepay.
   Each borrower's own income growth varies around the average (3 points a year, one standard deviation). */
function renew(book,s){
 const list=book.map(b=>{
  const rate=Math.max(.25,s.base[b.type]+s.shift),left=b.years*12-60,income=b.income/12*Math.pow(1+(s.income+3*b.luck)/100,5)*(b.hit<s.loss/100?.7:1),other=b.other*Math.pow(1+s.costs/100,5);
  const bal=s.action==='prepay'?b.bal*(1-s.prepay/100):b.bal,n=s.action==='extend'?Math.max(left,360):left,pay=payment(bal,rate,n);
  return{...b,newRate:rate,newPay:pay,change:pay-b.pay,pct:pay/b.pay-1,tds0:(b.pay+b.other)/(b.income/12),tds:(pay+other)/income,bal};
 });
 const N=list.length,share=f=>list.filter(f).length/N,sorted=k=>list.map(x=>x[k]).sort((a,b)=>a-b),med=k=>{const a=sorted(k),h=a.length>>1;return a.length%2?a[h]:(a[h-1]+a[h])/2},over=list.filter(x=>x.tds>LIMIT);
 return{list,up:share(x=>x.change>0),big:share(x=>x.pct>.2),over:over.length/N,atRisk:over.reduce((s,x)=>s+x.bal,0),total:list.reduce((s,x)=>s+x.bal,0),medChange:med('change'),medPct:med('pct'),
  quarters:[...Array(8)].map((_,q)=>{const a=list.filter(x=>x.q===q),c=a.map(x=>x.change).sort((x,y)=>x-y);return{n:a.length,over:a.filter(x=>x.tds>LIMIT).length/(a.length||1),change:c[c.length>>1]||0,old:a.reduce((s,x)=>s+x.rate,0)/(a.length||1)}})};
}
const QUARTER=q=>'Q'+(q%4+1)+' '+(2027+(q>>2));
const api={RATES,LATEST,LTI,DSR,OVER450,LIMIT,monthly,payment,balance,portfolio,renew,QUARTER,z};
if(typeof module!=='undefined')module.exports=api;else root.Renewal=api;
})(this);
