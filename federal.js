// Fixed-plan educational estimates for one Direct Loan. No borrower information leaves the browser.
function tierYears(balance) {
  return balance<25000 ? 10 : balance<50000 ? 15 : balance<100000 ? 20 : 25;
}
function rapPayment(agi,dependents) {
  const percent=Math.max(0,Math.min(10,Math.ceil(agi/10000)-1));
  return Math.max(10,agi*percent/1200-50*dependents);
}
function studentPreset(s) {
  const cfg=FEDERAL_STUDENT_LOAN_CONFIG;
  const key=cfg.rates[s.loanType].key;
  const y=cfg.years[s.cohort];
  // A year preset is safe only when the same fee covers the entire July–June window.
  const fees=cfg.fees.find(f=>f.from<=s.cohort+'-07-01' && f.until>=(Number(s.cohort)+1)+'-07-01');
  return {rate:y?.[key]??null,fee:fees&&key?fees[key==='plus'?'plus':'direct']:null};
}
function studentDefaults(now=new Date()) {
  const y=now.getUTCFullYear()-(now.getUTCMonth()<6?1:0);
  const cohort=FEDERAL_STUDENT_LOAN_CONFIG.years[y]?String(y):'manual';
  const s={loanAmount:15000,cohort,loanType:'undergrad-subsidized',repaymentYears:'auto',
    customYears:10,interestAccrual:'subsidized',monthsBeforeRepayment:6,extraPayment:0,
    otherPrincipal:0,newer:'no',rap:'no',agi:'',dependents:0,capitalization:'separate'};
  const preset=studentPreset(s);
  return {...s,annualRate:preset.rate??'',loanFeePercent:preset.fee??'',repaymentYears:preset.rate===null?'custom':'auto'};
}
function studentLoanCalc(s) {
  const principal=s.loanAmount, rate=s.annualRate/100, monthly=rate/12;
  const dailyInterest=principal*rate/365.25;
  const interestBeforeRepayment=s.interestAccrual==='subsidized'?0:dailyInterest*s.monthsBeforeRepayment*365.25/12;
  const capitalized=s.capitalization==='add'?interestBeforeRepayment:0;
  const opening=principal+capitalized;
  const unpaid=interestBeforeRepayment-capitalized;
  const tiered=Number(s.cohort)>=2026||s.newer==='yes';
  const automatic=s.repaymentYears==='auto';
  const termYears=automatic?(tiered?tierYears(opening+s.otherPrincipal):10):
    s.repaymentYears==='custom'?s.customYears:Number(s.repaymentYears);
  const termMonths=termYears*12;
  const estimatedFee=Math.floor(Math.round(principal*100)*Math.round(s.loanFeePercent*1000)/100000)/100;
  // Accrued interest is paid first. Only capitalized amounts bear new interest.
  function project(payment,collect=false) {
    let balance=opening, due=unpaid, interestTotal=0;
    const schedule=[];
    for(let month=1;month<=termMonths && balance+due>1e-8;month++){
      const startBalance=balance, interest=balance*monthly;
      interestTotal+=interest;
      due+=interest;
      const paid=Math.min(payment,balance+due);
      const interestPaid=Math.min(due,paid);
      due-=interestPaid;
      const principalPaid=Math.min(balance,paid-interestPaid);
      balance-=principalPaid;
      if(collect) schedule.push({month,startBalance,payment:paid,principalPaid,interest:interestPaid,endingBalance:balance});
    }
    return {schedule,left:balance+due,interestTotal};
  }
  let low=0,high=opening*(1+monthly)+unpaid;
  for(let i=0;i<60;i++){
    const mid=(low+high)/2;
    if(project(mid).left>1e-8)low=mid;else high=mid;
  }
  const minimum=automatic && s.otherPrincipal===0?50:0;
  const base=Math.min(opening*(1+monthly)+unpaid,Math.max(minimum,high+1e-9));
  const actual=project(base+s.extraPayment,true);
  const totalInterest=actual.interestTotal+interestBeforeRepayment;
  const monthlyTotal=actual.schedule[0]?.payment||0;
  return {principal,termYears,termMonths,annualRate:s.annualRate,dailyInterest,interestBeforeRepayment,estimatedFee,
    net:principal-estimatedFee,repaymentPrincipal:opening,requiredMonthlyPayment:base,basePayment:base,monthlyTotal,
    extraPayment:Math.max(0,monthlyTotal-base),totalInterest,totalRepaid:principal+totalInterest,
    numberOfPayments:actual.schedule.length,schedule:actual.schedule,tiered,automatic,
    interestSaved:Math.max(0,project(base).interestTotal-actual.interestTotal)};
}
if(typeof module!=='undefined')module.exports={tierYears,rapPayment,studentLoanCalc,studentDefaults,studentPreset};
