// One definition for static rendering, navigation, reset and shared links.
const landingTools={
 '/car-loan-calculator':{mode:'car',inputs:{taxes:0,insurance:0},
   intro:['Compare auto loan payments for 36 to 84 months, including trade-in value, sales tax and fees.','Calcula tu cuota de 36 a 84 meses con impuestos, cargos y el valor del auto que entregas.']},
 '/mortgage-calculator':{intro:['Estimate your payment with property tax, insurance and PMI.','Estima tu cuota con impuestos, seguro y PMI.']},
 '/pmi-calculator':{inputs:{downPayment:45000},open:'costs',
   intro:['Adjust the down payment and annual PMI rate to see your estimated monthly premium.','Ajusta la inicial y la tasa anual del PMI para estimar tu prima mensual.']},
 '/extra-payment-calculator':{inputs:{extraPayment:200},open:'extra',
   intro:['See how much interest and time an extra monthly payment could save.','Calcula cuánto tiempo e interés podrías ahorrar con un abono mensual.']},
 '/affordability-calculator':{open:'budget',
   intro:['Enter income and existing debt to check how a home payment fits your budget.','Indica tus ingresos y deudas para comparar la cuota de vivienda con tu presupuesto.']},
 '/amortization-calculator':{intro:['Explore principal, interest and balance by year or month.','Consulta el capital, los intereses y el saldo por año o por mes.']},
 '/personal-loan-calculator':{mode:'personal',inputs:{price:10000,rate:9,years:3},
   intro:['Estimate fixed payments and total interest on an unsecured loan before fees.','Estima cuotas fijas e intereses de un préstamo sin garantía antes de comisiones.']},
 '/monthly-payment-calculator':{mode:'personal',inputs:{price:12000,rate:6,years:3},
   intro:['Enter a balance, rate and term to estimate principal and interest.','Ingresa un saldo, una tasa y un plazo para estimar capital e intereses.']}
};
const autoKeys=['tradeValue','tradePayoff','salesTax','dealerFees','rebate'];
const landing=()=>landingTools[state.route];
const simpleLoan=()=>state.loanType==='personal';
function loanName(L){
 return simpleLoan()?seoPages[state.route][state.lang].heading:state.loanType==='home'?L.homeLoan:L.carLoan;
}
function autoFields(){
 const labels=[tr('Trade-in value','Valor del auto entregado'),tr('Trade-in payoff','Saldo por cancelar'),tr('Sales tax (total)','Impuesto de venta (total)'),tr('Dealer & title fees','Cargos y traspaso'),tr('Cash rebate','Reembolso')];
 return autoKeys.map((key,i)=>({key,label:labels[i],prefix:'$',max:i<2?60000:10000,step:100}));
}
function prepareLanding(path){
 const cfg=landingTools[path];
 setMode(cfg.mode||'home',false);
 for(const model of [state.inputs,state.compareB]){
   if(simpleLoan())Object.assign(model,{downPayment:0,taxes:0,insurance:0,hoa:0,pmiAnnualRate:0});
   Object.assign(model,cfg.inputs);
 }
 state.compareB.years=simpleLoan()?4:state.loanType==='car'?4:15;
 if(path==='/extra-payment-calculator')Object.assign(state.compareB,{...state.inputs,extraPayment:0});
 if(path==='/pmi-calculator')Object.assign(state.compareB,{...state.inputs,downPayment:90000});
 monthMode=state.loanType!=='home';
}
const sessionTools={};
function loadRoute(path,hasParams){
 if(state.route!==path && (landing()||state.route==='/')){
   sessionTools[state.route]={inputs:state.inputs,compareB:state.compareB,loanType:state.loanType,activeTab:state.activeTab,dirty,percentMode,monthMode};
 }
 const same=state.route===path;
 state.route=path;
 if(!landing()&&path!=='/')return;
 if(!hasParams&&same&&previousRoute!==undefined)return;
 const saved=sessionTools[path];
 if(!hasParams&&saved){
   const {inputs,compareB,loanType,activeTab}=saved;
   Object.assign(state,{inputs,compareB,loanType,activeTab,selectedSlice:0});
   ({dirty,percentMode,monthMode}=saved);undoOffer=null;
 }else if(landing())prepareLanding(path);
 else setMode('home',false);
}
function landingHeader(){
 const title=seoPages[state.route][state.lang].heading;
 return `<div class="toolHead">${breadcrumb(title)}<h1>${title}</h1><p>${tr(...landing().intro)}</p></div>`;
}
function dealEditor(r){
 const hint=tr('Use the dollar amounts on your quote. Tax and fees are financed once. Exclude them from vehicle price and yearly costs. Enter any rebate only once.','Usa los montos en dólares de tu cotización. Impuesto y cargos se financian una sola vez. Exclúyelos del precio y los gastos anuales. Registra cada descuento una sola vez.');
 return section('deal',tr('Trade-in, tax & fees','Entrega, impuesto y cargos'),money2(r.adjustment),
   autoFields().map(field).join('')+`<p class="note">${hint}</p>`);
}
function dealWarning(r){
 return (r.equity<0?`<p class="input-warning">${tr('Negative equity','Patrimonio negativo')} · ${money2(-r.equity)}. ${tr('This estimate rolls the unpaid difference into the new loan. You may pay interest on it.','Se suma la deuda pendiente al nuevo préstamo. Puede generar intereses adicionales.')}</p>`:'')+
 (r.surplus>.005?`<p class="input-warning">${tr('Credits exceed the purchase by','Los créditos superan la compra por')} ${money2(r.surplus)}. ${tr('Check your amounts. Financing is zero.','Verifica los montos. El financiamiento es cero.')}</p>`:'');
}
function autoTerms(r){
 const rows=[36,48,60,72,84].map(months=>{
   const payment=installment(r.principal,r.rate/1200,months);
   return `<tr class="${months===r.months?'chosen':''}"><th scope="row"><button data-quick="years" value="${months}" aria-pressed="${months===r.months}">${months} ${tr('mo','meses')}</button></th><td>${money2(payment)}</td><td>${money2(Math.max(0,payment*months-r.principal))}</td></tr>`;
 }).join('');
 return `<section class="termGrid"><h2>${tr('Compare loan terms','Compara plazos')}</h2>
 <p class="note">${money2(r.principal)} · ${r.rate}% · ${tr('Choose a term to update your loan. These payments exclude recurring expenses and extra principal.','Elige un plazo para actualizar la cuota. Los montos excluyen gastos recurrentes y abonos extra.')}</p>
 <table><thead><tr><th>${tr('Term','Plazo')}</th><th>${tr('Per month','Al mes')}</th><th>${tr('Total interest','Interés total')}</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}
function focusResult(r,base,ratio,debt){
 const path=state.route;
 const result=(label,value,note='')=>`<div class="focusResult"><small>${label}</small><strong>${value}</strong><span>${note}</span></div>`;
 if(state.loanType==='car')return result(tr('Amount financed','Monto financiado'),money2(r.principal),tr('Principal + interest','Capital + intereses')+' · '+money2(r.totalFinancedCost))+dealWarning(r);
 if(simpleLoan())return result(tr('Total repayment','Total a pagar'),money2(r.totalFinancedCost),money2(r.totalInterest)+' '+tr('in interest','en intereses'));
 if(path==='/pmi-calculator'){
   const n=r.schedule.filter(m=>m.pmiPaid>0).length;
   return result(tr('Initial monthly PMI','PMI mensual inicial'),money2(r.schedule[0]?.pmiPaid||0),
     n+' '+tr('months in estimate','meses estimados')+' · '+money2(r.totalPmi)+' '+tr('total. Assumes removal at 80% LTV. Confirm eligibility with your servicer.','en total. Se supone retiro al 80% del valor. Confirma los requisitos con tu administrador.'));
 }
 if(path==='/extra-payment-calculator')return result(tr('Interest saved','Interés ahorrado'),money2(r.interestSaved),
   (base.payoffMonth-r.payoffMonth)+' '+tr('fewer payments','cuotas menos')+' · '+tr('Planned first payment','Primera cuota prevista')+' '+money2(r.monthlyTotal));
 if(path==='/affordability-calculator')return result(tr('Total debt / gross income','Deuda total / ingreso bruto'),state.inputs.grossIncome?num(debt)+'%':'—',
   state.inputs.grossIncome?tr('Housing alone','Solo vivienda')+' · '+num(ratio)+'%':needsIncome());
 return '';
}
function formulaForTool(){
 const text=currentText().formulaText;
 if(!landing()||landing().mode===undefined)return text;
 const fixed=text.slice(0,text.indexOf('].')+2);
 return fixed+' '+(simpleLoan()?reportDisclaimer():tr('Financed amount = price + sales tax + fees + old payoff − cash down − trade-in value − rebate.','Monto financiado = precio + impuesto + cargos + saldo anterior − inicial − valor del auto entregado − reembolso.'));
}
function toolGuide(){
 const data=seoPages[state.route][state.lang];
 return `<section class="card page seo-page toolGuide">
 <h2>${tr('How to use your estimate','Cómo interpretar el estimado')}</h2>
 <p>${data.intro}</p>${guideSections(data,state.route)}</section>`;
}
function dealReport(){
 return '<table>'+autoFields().map(f=>`<tr><th>${f.label}</th><td>${money2(state.inputs[f.key])}</td></tr>`).join('')+'</table>';
}
function simpleSchedule(r){
 return '<h2>'+currentText().scheduleTitle+'</h2>'+ledger(r,r.schedule,false);
}
