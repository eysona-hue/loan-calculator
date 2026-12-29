// Presentation state lives only in this tab. Financial values stay in the calculator models.
let percentMode=false,monthMode=false,dirty=false;
const drafts={};
const qs=s=>document.querySelector(s);
function jump(selector){
  const el=qs(selector);
  if(!el)return;
  if(!el.matches('button,a,input,summary,select'))el.tabIndex=-1;
  el.focus({preventScroll:true});
  el.scrollIntoView({block:'start',behavior:'instant'});
}
function switchMode(mode){
  if(state.route==='/'&&state.loanType===mode)return;
  drafts[state.loanType]={inputs:{...state.inputs},compareB:{...state.compareB},percentMode,monthMode,dirty,activeTab:state.activeTab};
  if(state.route!=='/')history.pushState({},'',localized('/'));
  else history.replaceState({},'',localized('/'));
  state.route='/';
  setMode(mode,false);
  const old=drafts[mode];
  if(old){
    state.inputs=old.inputs;state.compareB=old.compareB;
    ({percentMode,monthMode,dirty}=old);state.activeTab=old.activeTab;
  }
  render();window.scrollTo({top:0,behavior:'instant'});
}
function navBar(L){
  return `<header class="mast">
    <a href="${localized('/')}" data-nav="/" class="wordmark"><span>${icon('calc')}</span>Check My Payments</a>
    <div class="tools">
      <a id="langBtn" href="${localized(state.route,tr('es','en'))}" hreflang="${tr('es','en')}" aria-label="${tr('Switch to Spanish','Cambiar a inglés')}">${tr('ES','EN')}</a>
      <button id="resetBtn" title="${L.reset}" aria-label="${L.reset}">${icon('refresh')}<span>${L.reset}</span></button>
      <details id="more"><summary aria-label="${tr('Menu','Menú')}"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 5h18M2 11h18M2 17h18"/></svg></summary>
      <nav>${themeChoice()}${navLink('/',L.calc)}<a class="navlink" href="${localized((landing()||state.route==='/'?state.route:'/')+'#calculators')}" data-directory>${tr('All calculators and guides','Calculadoras y guías')}</a>${navLink('/student-loan-calculator',tr('Student loans','Préstamos estudiantiles'))}${navLink('/about',L.about)}${navLink('/privacy',L.privacy)}${navLink('/terms',L.terms)}${navLink('/contact',L.contact)}</nav></details>
    </div></header>`;
}
function modes(student=false){
 const active=student?'student':state.loanType;
 return `<nav class="modes" aria-label="${tr('Loan type','Tipo de préstamo')}">${['home','car','student'].map((m,i)=>{
 const label=[tr('Home','Vivienda'),tr('Auto','Auto'),tr('Student','Estudios')][i];
 return `<a ${i===2?'class="student-mode-link" href="'+localized('/student-loan-calculator')+'" data-nav="/student-loan-calculator"':'data-mode="'+m+'" href="'+localized('/')+'#calc=type='+m+'&lang='+state.lang+'"'} ${active===m?'aria-current="true"':''}>${i===2?'<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v8"/></svg>':icon(m)}${label}</a>`
 }).join('')}</nav>`;
}
function displayValue(k){
 const v=state.inputs[k];
 if(k==='downPayment'&&percentMode)return +(state.inputs.price?100*v/state.inputs.price:0).toFixed(5);
 if(k==='years')return monthMode?Math.round(12*v):+v.toFixed(6);
 return v;
}
function usdDigits(value){return Number(value).toLocaleString('en-US',{maximumFractionDigits:2})}
function field(f){
 const k=f.key,car=state.loanType!=='home',down=k==='downPayment',term=k==='years',pct=down&&percentMode;
 const val=displayValue(k), dollars=f.prefix==='$'&&!pct;
 const unit=pct?'%':term?(monthMode?tr('mo','meses'):tr('yr','años')):f.suffix||'';
 const choices=down?[0,5,10,20]:term?(simpleLoan()?[12,24,36,48,60]:car?[36,48,60,72,84]:[10,15,20,30]):[];
 const min=term?(monthMode?1:Math.min(1,val)):0, max=Math.max(val,pct?100:term&&monthMode?96:f.max);
 const step=pct||term?1:f.step;
 const label=term?tr('Term','Plazo'):k==='rate'?tr('Interest rate','Tasa de interés'):f.label;
 const hint=down?(pct?money2(state.inputs.downPayment):num(state.inputs.price?100*state.inputs.downPayment/state.inputs.price:0)+'%'):f.help;
 const toggle=down||term&&car;
 return `<div class="control" id="field-${k}">
   <div class="clabel"><label for="val-${k}">${label}</label><button class="restore" data-restore="${k}" aria-label="${currentText().reset} · ${label}" title="${currentText().reset}">${icon('refresh')}</button></div>
   <div class="numberline">${dollars?'<span>$</span>':''}<input id="val-${k}" type="text" inputmode="decimal" autocomplete="off" data-input="${k}" aria-label="${label} (${dollars?'USD':unit})" value="${dollars?usdDigits(val):val}">${unit?`<span>${unit}</span>`:''}
   ${toggle?`<button data-unit="${k}" aria-label="${down?tr('Change down payment unit','Cambiar unidad de inicial'):tr('Change term unit','Cambiar unidad del plazo')}" ${down&&!state.inputs.price?'disabled':''}>${down?(pct?'$':'%'):monthMode?tr('yr','años'):tr('mo','meses')}</button>`:''}</div>
   <label class="srOnly" for="range-${k}">${label}</label><input id="range-${k}" type="range" class="rail" data-range="${k}" min="${min}" max="${max||1}" step="any" data-step="${step}" value="${val}" aria-label="${label} · ${dollars?'USD':unit}" style="--fill:${100*(val-min)/(max-min||1)}%" ${max<=min?'disabled':''}>
   ${hint?`<small>${hint}</small>`:''}
   ${choices.length?`<div class="options">${choices.map(n=>`<button data-quick="${k}" value="${n}" aria-pressed="${down?!!state.inputs.price&&Math.abs(state.inputs.downPayment-state.inputs.price*n/100)<.005:state.inputs.years===(car?n/12:n)}">${n}${down?'%':''}</button>`).join('')}</div>`:''}
   ${car&&term?`<small>${tr('Presets in months','Opciones en meses')}</small>`:''}
 </div>`;
}
function section(key,label,amount,html){
 return `<details ${landing()?.open===key?'open':''} id="group-${key}" class="optional"><summary>${label}<b>${amount}</b></summary><div class="fields">${html}</div></details>`;
}
function editor(inputs,r){
 const costs=r.requiredMonthlyPayment-r.basePayment,car=state.loanType==='car';
 return `<section class="editor">
  <div class="sectionTitle">${landing()?`<h2>${tr('Loan details','Datos del préstamo')}</h2>`:`<h1>${car?tr('Auto loan','Préstamo de auto'):tr('Home loan','Hipoteca')}</h1>`}<span>${dirty?tr('Your estimate','Tu estimado'):tr('Example · USD','Ejemplo · USD')}</span></div>
  <div class="fields core">${inputs.slice(0,simpleLoan()?3:4).map(field).join('')}</div>
  <div id="warning">${validation(state.inputs)}</div>
  ${car?dealEditor(r):''}
  ${simpleLoan()?'':section('costs',tr('Monthly costs','Gastos mensuales'),money2(costs),inputs.filter(i=>['taxes','insurance','hoa','pmiAnnualRate'].includes(i.key)).map(field).join('')+`<p class="note">${car?tr('Registration and insurance are annual. Add-ons are monthly.','Registro y seguro anuales. Extras mensuales.'):tr('Taxes and insurance are yearly. HOA is monthly. PMI is estimated until 80% loan-to-value.','Impuestos y seguro anuales. HOA mensual. PMI estimado hasta el 80% del valor.')}</p>`)}
  ${section('extra',tr('Extra payment','Pago extra'),money2(r.appliedExtra),field(inputs.find(f=>f.key==='extraPayment'))+`<p class="note">${tr('Optional monthly principal. Estimated interest saved','Capital mensual opcional. Ahorro estimado en intereses')} · ${money2(r.interestSaved)}</p>`)}
  ${simpleLoan()?'':section('budget',tr('Can I afford it?','¿Puedo pagarlo?'),tr('Optional','Opcional'),inputs.filter(i=>['grossIncome','monthlyDebt'].includes(i.key)).map(field).join('')+`<p class="note">${needsIncomeIfEmpty()}</p>`)}
 ${car?autoTerms(r):''}
 </section>`;
}
function needsIncomeIfEmpty(){return state.inputs.grossIncome?tr('See your affordability summary below.','Consulta el resumen de capacidad de pago.'):needsIncome()}
function requiredLabel(){return tr('Required per month','Pago mensual requerido')}
function payRows(L,r){
 return `<div class="paylines">${breakdownItems(L,r).map(v=>`<div><span>${v.name}</span><b>${money2(v.value)}</b></div>`).join('')}<div><strong>${tr('Planned total','Total previsto')}</strong><b>${money2(r.monthlyTotal)}</b></div></div>`;
}
function heroPayment(L,r){
 return `<section class="card payment" id="answer"><small>${requiredLabel()}</small><div class="amount">${money(r.requiredMonthlyPayment)}</div>
 <div class="detailSum">${simpleLoan()?reportDisclaimer():tr('Includes monthly costs','Incluye gastos mensuales')+' · '+money2(r.requiredMonthlyPayment-r.basePayment)}</div>
 ${payRows(L,r)}
 <button class="primary-btn compareNow" data-compare>${tr('Compare offers','Comparar ofertas')} <span>→</span></button>
 </section>`;
}
function dock(value,extra,body,student=false){
 return `<div class="dock"><button data-details aria-haspopup="dialog"><span>${requiredLabel()}<strong id="liveDue">${money2(value)}</strong></span><span>${tr('Details','Detalles')} ↑</span></button></div>
 <dialog id="paymentSheet" aria-labelledby="sheetTitle"><form method="dialog"><button class="secondary-btn" aria-label="${tr('Close','Cerrar')}">✕</button></form>
 <h2 id="sheetTitle">${requiredLabel()}</h2><strong>${money2(value)}</strong>${body}
 ${student?'':`<button class="primary-btn compareNow" data-compare>${tr('Compare offers','Comparar ofertas')} →</button>`}</dialog>`;
}


// Keep existing controls mounted when their results change. This preserves focus,
// disclosure state, selections, pointer capture and native keyboard navigation.
function reconcile(node,next){
 if(node.nodeType!==next.nodeType||node.nodeName!==next.nodeName||node.id!==next.id){
   node.replaceWith(next);return;
 }
 if(node.nodeType!==1){if(node.nodeValue!==next.nodeValue)node.nodeValue=next.nodeValue;return}
 if(node.matches('.footer,.education,.calculator-directory,.toolGuide')&&node.isEqualNode(next))return;
 const keepOpen=node.matches('details,dialog');
 for(const a of [...node.attributes])if(!next.hasAttribute(a.name)&&!(keepOpen&&a.name==='open'))node.removeAttribute(a.name);
 for(const {name,value} of next.attributes)if(!(keepOpen&&name==='open')&&node.getAttribute(name)!==value)node.setAttribute(name,value);
 if(node.matches('input')&&node!==document.activeElement)node.value=next.value;
 const old=[...node.childNodes],fresh=[...next.childNodes];
 for(let i=0;i<Math.max(old.length,fresh.length);i++){
   if(!old[i])node.append(fresh[i]);
   else if(!fresh[i])old[i].remove();
   else reconcile(old[i],fresh[i]);
 }
 if(node.matches('select')&&node.querySelector('option[selected]'))node.value=node.querySelector('option[selected]').value;
}
let previousRoute,previousLanguage;
function paint(body){
 const app=qs('#app'),template=document.createElement('template');
 template.innerHTML=markup(body);
 if(previousRoute===undefined&&app.firstElementChild?.isEqualNode(template.content.firstElementChild)){
   // The default server-rendered view already matches.
 }else if(previousRoute!==state.route||!app.firstElementChild)app.replaceChildren(template.content);
 else reconcile(app.firstElementChild,template.content.firstElementChild);
 if(previousRoute!==undefined?(previousRoute!==state.route||previousLanguage!==state.lang):document.documentElement.lang!==state.lang)updateSeo(state.route);
 previousRoute=state.route;previousLanguage=state.lang;
 document.documentElement.lang=state.lang;
}
function modelValue(k,n){
 if(k==='downPayment'&&percentMode)n=state.inputs.price*n/100;
 if(k==='years')n=Math.round(n*(monthMode?1:12))/12;
 else n=+n.toFixed(['rate','pmiAnnualRate'].includes(k)?5:2);
 return loanValue(k,n);
}
function setCore(k,n){
 undoOffer=null;
 state.inputs[k]=modelValue(k,n);
 if(k==='price'&&!state.inputs.price)percentMode=false;
 dirty=true;
}
function parseAmount(v,decimal=false){
 const raw=v.trim().replace(/^\$/,'').trim();
 if(!decimal&&/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw))return Number(raw.replaceAll(',',''));
 if(/^\d*([.,]\d*)?$/.test(raw))return Number(raw.replace(',','.'));
 return NaN;
}
const coreSelector='input[data-input],input[data-compare-input],input[data-student-input]';
function edit(el,commit){
 const {input:k,compareInput:b,studentInput:s}=el.dataset;
 const decimal=['rate','pmiAnnualRate','years'].includes(k)||k==='downPayment'&&percentMode;
 const n=parseAmount(el.value,decimal);
 const cap=k==='years'?(monthMode?600:50):['rate','pmiAnnualRate'].includes(k)?100:1e10;
 const invalid=!Number.isFinite(n)||n<0||el.validity.badInput||k&&(n>cap||k==='years'&&(n<(monthMode?1:1/12)-1e-6||monthMode&&!Number.isInteger(n)));
 if(invalid){
   if(!commit){el.setAttribute('aria-invalid','true');return}
   if(k){state.inputs[k]=editStart.value;percentMode=editStart.percent;dirty=editStart.dirty}
   if(b)state.compareB[b]=editStart.value;
   if(s)state.studentLoan[s]=editStart.value;
   notice(tr('Invalid entry. Previous value restored.','Entrada inválida. Se restauró el valor anterior.'));
 }else if(el.dataset.modified==='yes'){
   if(k)setCore(k,n);
   if(b)setCompareBValue(b,n,false);
   if(s)setStudentValue(s,el.value,false);
 }
 el.removeAttribute('aria-invalid');
 if(commit){
   if(k)el.value=['rate','pmiAnnualRate','years'].includes(k)||k==='downPayment'&&percentMode?displayValue(k):usdDigits(displayValue(k));
   if(b)el.value=state.compareB[b];
   if(s)el.value=state.studentLoan[s];
   const changed=el.dataset.modified==='yes';render();announce();
   if(!invalid&&changed&&qs('#liveDue'))signal('calculation_completed');
 }else livePayment();
}
function livePayment(){
 const student=state.route==='/student-loan-calculator';
 const r=student?studentLoanCalc(state.studentLoan):loanCalc(state.inputs,state.loanType,0);
 const valid=!student||state.studentLoan.loanAmount>0&&state.studentLoan.annualRate!==''&&state.studentLoan.loanFeePercent!=='';
 const el=qs('#liveDue');if(el)el.textContent=valid?money2(r.requiredMonthlyPayment):'—';
 const amount=qs('.payment .amount');if(amount)amount.textContent=valid?(student?money2(r.requiredMonthlyPayment):money(r.requiredMonthlyPayment)):'—';
}
let editStart={},noticeTimer;
function notice(message){
 const box=qs('#notice');box.textContent=message;clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>box.textContent='',4500);
}
function keyboard(){
 const v=window.visualViewport;
 document.body.classList.toggle('typing',!!document.activeElement?.matches(coreSelector)&&(!v||innerHeight-v.height>100||navigator.maxTouchPoints>0));
}
window.visualViewport?.addEventListener('resize',keyboard);
document.addEventListener('focusin',e=>{
 const el=e.target;
 if(!el.matches(coreSelector))return;
 const {input:k,studentInput:s,compareInput:b}=el.dataset;
 editStart={value:k?state.inputs[k]:s?state.studentLoan[s]:state.compareB[b],percent:percentMode,dirty};
 if(k)el.value=displayValue(k);
 el.dataset.modified='no';el.select();keyboard();
});
document.addEventListener('focusout',e=>{
 if(e.target.matches(coreSelector)&&e.target.isConnected){edit(e.target,true);keyboard()}
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.matches(coreSelector)){signal('calculator_started');el.dataset.modified='yes';edit(el,false)}
 if(el.matches('[data-range]')){
   const k=el.dataset.range,step=+el.dataset.step;
   const n=Math.min(+el.max,Math.round(+el.value/step)*step);
   setCore(k,n);
   qs('#val-'+k).value=displayValue(k);
   el.style.setProperty('--fill',100*(+el.value-el.min)/(el.max-el.min)+'%');
   livePayment();
 }
});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.dataset.range){el.value=displayValue(el.dataset.range);render();announce();signal('calculator_started');signal('calculation_completed')}
 if(el.dataset.studentSelect){
   if(el.dataset.studentSelect==='rap'&&el.value==='yes')signal('student_repayment_compared');
   setStudentValue(el.dataset.studentSelect,el.value,true);announce();
 }
});
document.addEventListener('keydown',e=>{
 const el=e.target,k=el.dataset.range;
 if(e.key==='Escape'&&qs('#more')?.open){qs('#more').open=false;qs('#more summary').focus()}
 if(el.matches(coreSelector)&&e.key==='Enter'){e.preventDefault();el.blur()}
 if(k&&['ArrowUp','ArrowRight','ArrowDown','ArrowLeft','Home','End'].includes(e.key)){
   e.preventDefault();
   const next=e.key==='Home'?+el.min:e.key==='End'?+el.max:displayValue(k)+(+el.dataset.step)*(['ArrowUp','ArrowRight'].includes(e.key)?1:-1);
   setCore(k,Math.max(+el.min,Math.min(next,+el.max)));el.value=displayValue(k);render();
 }
});
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a,[data-slice]');
 if(!e.target.closest('#more')&&qs('#more'))qs('#more').open=false;
 if(!el)return;
 const d=el.dataset;
 comparisonAction(el);
 if('compareShare' in d)copyShareLink();
 if('comparePdf' in d)comparisonPrint();
 if('directory' in d&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
   e.preventDefault();qs('#more').open=false;
   if(!qs('#calculators'))navigate('/');
   jump('#calculators');return;
 }
 if(d.nav!==undefined){
   if(e.ctrlKey||e.metaKey||e.shiftKey)return;
   e.preventDefault();qs('#more').open=false;
   if(d.nav===state.route){window.scrollTo(0,0);return;}
   navigate(d.nav);if(el.classList.contains('inline-cta')&&state.activeTab!=='charts')jump('.tabs');
   return;
 }
 if('themeSwitch' in d){setTheme(document.documentElement.dataset.theme!=='light');render();return}
 if('native' in d){nativeShare();return}
 if(el.id==='langBtn'){
   if(e.ctrlKey||e.metaKey||e.shiftKey)return;
   e.preventDefault();switchLanguage();return
 }
 if(el.id==='resetBtn'){reset();announce();return}
 if(d.mode){if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();switchMode(d.mode);return}
 if(d.unit){
   if(d.unit==='downPayment')percentMode=!percentMode;else monthMode=!monthMode;
   render();return;
 }
 if(d.quick){
   signal('calculator_started');signal('calculation_completed');
   undoOffer=null;
   const n=Number(el.value);
   if(d.quick==='years')state.inputs.years=state.loanType!=='home'?n/12:n;
   else state.inputs.downPayment=+(state.inputs.price*n/100).toFixed(2);
   dirty=true;render();return
 }
 if(d.restore){
   undoOffer=null;
   const k=d.restore,home=state.loanType==='home';
   state.inputs[k]=landing()?.inputs?.[k]??({price:home?450000:38000,downPayment:home?90000:5000,rate:home?6.75:7.25,years:home?30:5,taxes:home?5200:950,insurance:1800,pmiAnnualRate:home?.75:0})[k]??0;
   dirty=true;render();return
 }
 if('schedule' in d){state.activeTab='schedule';render();jump('.tabs');return}
 if('details' in d){qs('#paymentSheet').showModal();return}
 if('compare' in d){signal('comparison_opened');qs('#paymentSheet')?.close();state.activeTab='compare';render();jump('.loan-ab-compare');return}
 if('copyToB' in d){copyCurrentToCompareB();return}
 if(d.tab){if(d.tab==='compare')signal('comparison_opened');state.activeTab=d.tab;render();return}
 if(d.slice)state.selectedSlice=Number(d.slice);
 if(el.id==='csvBtn'){exportCsv();signal('csv_downloaded')}
 if(el.id==='pdfBtn')printPdf();
 if(el.id==='studentCsvBtn'){exportStudentCsv();signal('csv_downloaded')}
 if(el.id==='studentPdfBtn')printStudentPdf();
 if(el.id==='shareBtn')copyShareLink();
});


function offerRows(a,b){
 return [
  [tr('Amount financed','Monto financiado'),a.principal,b.principal],
  [tr('Interest rate','Tasa de interés'),a.rate,b.rate,'rate'],
  [tr('Term in months','Plazo en meses'),a.months,b.months,'count'],
  [tr('Required monthly','Cuota requerida'),a.requiredMonthlyPayment,b.requiredMonthlyPayment,'cost'],
  [tr('Planned monthly','Cuota prevista'),a.monthlyTotal,b.monthlyTotal,'cost'],
  [tr('Total interest','Interés total'),a.totalInterest,b.totalInterest,'cost'],
  [tr('Payments to payoff','Cuotas al liquidar'),a.payoffMonth,b.payoffMonth,'months'],
  [tr('Total through payoff','Total hasta liquidar'),a.totalPaidIncludingDownPayment,b.totalPaidIncludingDownPayment,'cost']
 ];
}
function offerTable(a,b){
 const rows=offerRows(a,b).map(([label,x,y,type])=>{
   const fmt=v=>type==='rate'?v+'%':['count','months'].includes(type)?v:money2(v);
   const highlight=['cost','months'].includes(type)&&fmt(x)!==fmt(y);
   return `<tr><th scope="row">${label}</th><td class="${highlight&&x<y?'less':''}">${fmt(x)}</td><td class="${highlight&&y<x?'less':''}">${fmt(y)}</td></tr>`;
 }).join('');
 return `<table class="offers"><thead><tr><th>${tr('Compare','Comparar')}</th><th>${tr('Loan','Oferta')} A</th><th>${tr('Loan','Oferta')} B</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function explainOffers(a,b){
 const diff=(x,y)=>Math.round(x*100)-Math.round(y*100);
 const payment=diff(a.requiredMonthlyPayment,b.requiredMonthlyPayment);
 const interest=diff(a.totalInterest,b.totalInterest);
 const monthly=payment?`${payment>0?'B':'A'} · ${money2(Math.abs(payment)/100)} ${tr('less required per month','menos al mes de cuota obligatoria')}`:tr('Same required monthly payment','Misma cuota obligatoria');
 const total=interest?`${interest>0?'B':'A'} · ${money2(Math.abs(interest)/100)} ${tr('less interest overall','menos de interés total')}`:tr('Same total interest','Mismo interés total');
 return `<p class="takeaway">${monthly}.<br>${total}.</p><p class="note">${tr('Totals include the down payment and recurring costs until payoff. Taxes and insurance may continue. Compare interest separately.','El total incluye la inicial y los gastos hasta el último pago. Los impuestos y el seguro pueden continuar. Compara el interés por separado.')}</p>`;
}
function yearly(r){
 const years=[];
 for(const row of r.schedule){
  if(!years[row.year-1])years.push({year:row.year,months:[],principalPaid:0,interestPaid:0,totalPayment:0,pmiPaid:0});
  const y=years.at(-1);
  for(const key of ['principalPaid','interestPaid','totalPayment','pmiPaid'])y[key]+=row[key];
  y.months.push(row);y.endingBalance=row.endingBalance;
 }
 return years;
}
function ledger(r,rows,annual){
 const head=annual?tr('Year','Año'):tr('Month','Mes');
 return `<table class="ledger"><thead><tr><th>${head}</th><th>${tr('Principal','Capital')}</th><th>${tr('Interest','Interés')}</th><th>${tr('Balance','Saldo')}</th></tr></thead><tbody>${rows.map(x=>`<tr><th scope="row">${annual?x.year:x.month}</th><td>${money2(x.principalPaid)}</td><td>${money2(x.interestPaid)}</td><td>${money2(x.endingBalance)}</td></tr>`).join('')}</tbody></table>`;
}
function annualSchedule(L,r){
 if(!r.schedule.length)return `<div class="card panel">${tr('Nothing to repay.','No hay saldo pendiente.')}</div>`;
 const rows=yearly(r);
 const y=tr('Year','Año');
 const last=r.schedule.at(-1);
 return `<section class="card panel annual"><h2>${L.scheduleTitle}</h2>
 <p class="note">${tr('Annual principal and interest. Open a year for monthly detail.','Capital e interés por año. Abre un año para ver los meses.')}</p>
 <p class="takeaway">${tr('Final month','Último mes')} ${last.month} · ${money2(last.totalPayment)}<br>${tr('Lifetime interest','Interés total')} · ${money2(last.totalInterest)}</p>
 <div class="jumpYear"><label>${tr('Jump to year','Ir al año')} <select id="yearPick">${rows.map(x=>`<option>${x.year}</option>`).join('')}</select></label><button class="secondary-btn" data-jumpyear>${tr('Go','Ver')}</button></div>
 ${ledger(r,rows,true)}
 ${rows.map(x=>`<details class="year" id="year-${x.year}"><summary>${y} ${x.year} · ${tr('Months','Meses')} ${x.months[0].month}–${x.months.at(-1).month}</summary>
 ${ledger(r,x.months,false)}
 <p class="note">${tr('Interest to date','Interés acumulado')} · ${money2(x.months.at(-1).totalInterest)}<br>${tr('Total paid this year, including costs','Total anual con gastos')} · ${money2(x.totalPayment)}</p></details>`).join('')}
 <details class="fullLedger"><summary>${tr('Full monthly schedule','Calendario mensual completo')}</summary>${scheduleTable(L,r,true)}</details>
 </section>`;
}


function tryIdeas(r){
 if(!r.principal)return '';
 const plans=[
   ['downPayment',Math.min(r.price,state.inputs.downPayment+r.price*.05),tr('Down +5 points','Inicial +5 puntos')],
   ['rate',Math.max(0,r.rate-.5),tr('Rate −0.50 pts','Tasa −0.50 puntos')],
   ['price',r.price*.95,tr('Price −5%','Precio −5%')]
 ];
 const ideas=plans.filter(([key,n])=>n!==state.inputs[key]&&(key!=='rate'||r.rate>=.5)).map(([key,n,title])=>{
   const value=+n.toFixed(2),next=loanCalc({...state.inputs,[key]:value},state.loanType,0);
   if(!next.principal||next.requiredMonthlyPayment>=r.requiredMonthlyPayment)return '';
   return `<button class="idea" data-idea="${key}" value="${value}"><span>${title}</span><b>${money2(next.requiredMonthlyPayment)} →</b></button>`;
 }).join('');
 return `<details class="tips"><summary>${tr('Explore lower payments','Explorar cuotas más bajas')}</summary><p class="note">${tr('Try a change to loan A. Values show the new required monthly payment.','Prueba un cambio en A. Verás la nueva cuota mensual requerida.')}</p>${ideas}</details>
 ${undoOffer?`<button data-undo class="secondary-btn">${tr('Undo last scenario','Deshacer escenario')}</button>`:''}
 <details class="tips"><summary>${tr('How the score works','Cómo se calcula el puntaje')}</summary><p class="note">${tr('Our estimate starts at 100 and deducts points for payments over 28% of gross income, total debts over 36%, smaller home down payments and higher lifetime interest. It is not a credit score or lender decision.','El estimado parte de 100. Resta puntos si la cuota supera el 28% de los ingresos brutos, las deudas pasan del 36%, la inicial de vivienda es baja o los intereses son altos. No es una calificación crediticia ni una decisión bancaria.')}</p></details>`;
}
let undoOffer=null;
function comparisonAction(el){
 const d=el.dataset;
 if('swap' in d){
   for(const k of shareFields)[state.inputs[k],state.compareB[k]]=[state.compareB[k],state.inputs[k]];
   percentMode=false;dirty=true;undoOffer=null;render();notice(tr('Offers swapped','Ofertas intercambiadas'));
 }
 if('editA' in d)jump('#val-price');
 if('jumpyear' in d){
   const year=qs('#year-'+qs('#yearPick').value);if(year){year.open=true;jump('#'+year.id+' summary')}
 }
 if(d.idea){
   undoOffer={key:d.idea,old:state.inputs[d.idea],mode:state.loanType};
   state.inputs[d.idea]=+el.value;dirty=true;render();jump('#answer');
 }
 if('undo' in d&&undoOffer){
   if(undoOffer.mode===state.loanType)state.inputs[undoOffer.key]=undoOffer.old;
   undoOffer=null;render();jump('#answer');
 }
}
function studentPath(r){
 const items=[[tr('Amount borrowed','Monto solicitado'),r.principal],[tr('Fee withheld','Comisión retenida'),r.estimatedFee],[tr('Net funds','Desembolso neto'),r.net],[tr('Opening principal','Capital al iniciar'),r.repaymentPrincipal],[tr('Total repayment','Total a pagar'),r.totalRepaid]];
 return `<div class="paylines">${items.map(([label,value])=>`<div><span>${label}</span><b>${money2(value)}</b></div>`).join('')}</div>`;
}


function comparisonPrint(){
 const pop=window.open('','_blank');
 if(!pop){notice(tr('Allow pop-ups to print.','Permite ventanas emergentes para imprimir.'));return}
 const a=loanCalc(state.inputs,state.loanType),b=loanCalc(normalizeCompareB(),state.loanType);
 const title=tr('Compare offers','Comparar ofertas');
 pop.document.write(`<!doctype html><html lang="${state.lang}"><head><meta charset="utf-8"><title>${title}</title><style>${reportStyles()} .offers th,.offers td{font-size:12px;padding:10px;text-align:right}.offers th:first-child{text-align:left}.less{background:#c6f6ff;font-weight:bold}</style></head><body><main class="report-shell"><b>Check My Payments · ${state.loanType==='home'?currentText().homeLoan:currentText().carLoan}</b><h1>${title}</h1>${offerTable(a,b)}${explainOffers(a,b)}<p>${reportDisclaimer()}</p><small>${SITE_URL}</small></main></body></html>`);
 pop.document.close();signal('pdf_requested');pop.focus();pop.print();
}


function reportOptions(student=false){
 const prefix=student?'student':'standard';
 return `<div class="reportOptions">
  <label for="${prefix}Format">${tr('Report format','Formato del reporte')}</label>
  <select id="${prefix}Format">
    <option value="summary">${tr('One-page summary','Resumen de una página')}</option>
    <option value="details">${tr('Detailed analysis','Análisis detallado')}</option>
    <option value="full">${tr('Full monthly schedule','Calendario mensual completo')}</option>
  </select>
  <div class="actions"><button id="${student?'studentPdfBtn':'pdfBtn'}" class="primary-btn">${tr('Print / save PDF','Imprimir / PDF')}</button>
   <button id="${student?'studentCsvBtn':'csvBtn'}" class="secondary-btn">${tr('Monthly CSV','CSV mensual')}</button>
  </div>
  <small>${tr('Review the report before sharing. Detailed analysis may include affordability ratios.','Revisa el reporte antes de compartirlo. El análisis puede incluir porcentajes de capacidad de pago.')}</small>
 </div>`;
}
function reportDisclaimer(){
 if(simpleLoan())return tr('Fixed rate and equal monthly periods. Lender fees are excluded.','Tasa fija y períodos mensuales iguales. Se excluyen comisiones.');
 return state.loanType==='car'?tr('Planning estimate only. Confirm the rate, registration, insurance, fees and timing with your lender.','Solo para planificación. Confirma la tasa, matrícula, seguro, cargos y fechas con tu prestamista.'):tr('Planning estimate only. Confirm property taxes, insurance, fees and timing with your lender.','Solo para planificación. Confirma impuestos, seguro, cargos y fechas con tu prestamista.');
}
function snapshot(student,r){
 const L=currentText(),s=state.studentLoan;
 const label=student?studentLoanTypeOptions().find(([k])=>s.loanType===k)[1]:loanName(L);
 const info=student?[
  [tr('Amount borrowed','Monto solicitado'),money2(r.principal)],
  [tr('First disbursement','Primer desembolso'),s.cohort==='manual'?tr('Manual','Manual'):`Jul ${s.cohort} – Jun ${Number(s.cohort)+1}`],
  [tr('Plan','Plan'),planInfo(s,r)],
  [tr('Fee withheld','Comisión retenida'),money2(r.estimatedFee)],
  [tr('Net funds','Desembolso neto'),money2(r.net)],
  [tr('Interest before repayment','Interés antes de pagar'),money2(r.interestBeforeRepayment)],
  [tr('Payments','Cuotas'),r.numberOfPayments],
  [tr('Total repayment','Total a pagar'),money2(r.totalRepaid)]
 ]:[
  ...(simpleLoan()?[]:[[tr('Price','Precio'),money2(r.price)],[L.labels.downPayment,money2(r.down)]]),
  ...(state.loanType==='car'?[[tr('Tax + fees − rebate − trade equity','Impuesto + cargos − reembolso − valor neto'),money2(r.adjustment)]]:[]),
  [L.metrics.amount,money2(r.principal)],[L.pi,money2(r.basePayment)],
  ...(simpleLoan()?[]:[[state.loanType==='car'?tr('Monthly vehicle costs','Gastos mensuales del auto'):tr('Monthly costs incl. initial PMI if applicable','Gastos mensuales con PMI inicial si aplica'),money2(r.requiredMonthlyPayment-r.basePayment)]]),
  [tr('Payments','Cuotas'),r.payoffMonth],
  [simpleLoan()?tr('Total repayment','Total a pagar'):tr('Total through payoff incl. down payment','Total hasta liquidar con inicial'),money2(r.totalPaidIncludingDownPayment)]
 ];
 const fields=[
  [tr('Annual rate','Tasa anual'),(student?r.annualRate:r.rate)+'%'],
  [tr('Term in months','Plazo en meses'),student?r.termMonths:r.months],
  [L.extraPayment,money2(student?r.extraPayment:r.appliedExtra)],
  [tr('Planned first payment','Primer pago previsto'),money2(r.monthlyTotal)],
  ...info,[L.metrics.interest,money2(r.totalInterest)],[L.metrics.saved,money2(r.interestSaved)]
 ];
 return `<section class="brief"><h1>${label}</h1><p>${requiredLabel()}</p><strong>${money2(r.requiredMonthlyPayment)}</strong>
 <table><tbody>${fields.map(([k,v])=>`<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>
 <p>${student?tr('One loan only. Check eligibility, annual limits and actual dates with your servicer.','Un solo préstamo. Confirma elegibilidad, límites anuales y fechas de pago.'):simpleLoan()?'':tr('Recurring expenses are included through payoff and can continue afterward.','Los gastos recurrentes se incluyen hasta liquidar y pueden continuar después.')}</p>
 ${student?`<p>${sourceStatus()}</p>`:''}
 <p>${student?(state.lang==='es'?studentLoanTextEs():studentLoanTextEn()).disclaimer:reportDisclaimer()}</p></section>`;
}
function reportChart(student,r){
 const entries=student?[[tr('Principal','Capital'),r.principal],[tr('Interest','Interés'),r.totalInterest]]:breakdownItems(currentText(),r).map(item=>[item.name,item.value]);
 const total=entries.reduce((sum,a)=>sum+a[1],0);
 if(!total)return '';
 return `<section class="bars"><h2>${student?tr('Total repayment','Total a pagar'):tr('Planned first payment','Primer pago previsto')}</h2>${entries.map(([title,n])=>`<div>${title} · ${money2(n)}<i style="width:${100*n/total}%"></i></div>`).join('')}</section>`;
}


const allowedActions=new Set(['calculator_started','calculation_completed','comparison_opened','pdf_requested','csv_downloaded','calculation_shared','language_changed','student_repayment_compared']);
const actionFlags=new Set();
function signal(action){
 if(!allowedActions.has(action)||typeof gtag!=='function')return;
 const tool=state.route==='/student-loan-calculator'?'student':state.loanType;
 const key=state.route+tool+action;
 if(['calculator_started','calculation_completed'].includes(action)){
   if(actionFlags.has(key))return;
   actionFlags.add(key);
 }
 const page=location.origin+localized(publicPaths().includes(state.route)?state.route:'/');
 gtag('event',action,{calculator_type:tool,language:state.lang==='es'?'es':'en',page_location:page,page_referrer:''});
}
async function nativeShare(){
 if(typeof navigator.share==='function'){
   try{
     await navigator.share({title:'Check My Payments',url:buildShareUrl()});
     signal('calculation_shared');return;
   }catch(e){if(e.name==='AbortError')return}
 }
 await copyShareLink();
}
function setTheme(light){
 document.documentElement.dataset.theme=light?'light':'dark';
 try{localStorage.setItem('cmp_color',light?'light':'dark')}catch{}
}
function themeChoice(){
 const light=document.documentElement.dataset.theme==='light';
 return `<button data-theme-switch aria-pressed="${light}">${tr('Light mode','Modo claro')} ${light?'✓':''}</button>`;
}
function announce(){
 const due=qs('#liveDue');
 const region=qs('#feedback');
 if(region)region.textContent=due?requiredLabel()+' '+due.textContent:'';
}
function composeReport(student,mode,r,L,housing,debt){
 const brief=snapshot(student,r);
 if(mode==='summary')return brief;
 if(!student&&simpleLoan())return brief+reportChart(false,r)+(mode==='full'?simpleSchedule(r):'');
 const details=student?studentReportHtml(L,r):printReport(L,r,housing,debt);
 const start=tr('<h2>Estimated monthly schedule','<h2>Calendario mensual estimado');
 const split=details.indexOf(student?start:tr('<h2>Monthly amortization schedule','<h2>Calendario mensual de amortización'));
 const analysis=split<0?details:details.slice(0,split);
 const schedule=split<0?'':details.slice(split);
 const assumption=student?`<p>${sourceStatus()}</p>`:`<p>${tr('Annual rate','Tasa anual')} ${r.rate}% · ${r.months} ${tr('months','meses')} · ${requiredLabel()} ${money2(r.requiredMonthlyPayment)}</p>`;
 return analysis+(!student&&state.loanType==='car'?dealReport():'' )+assumption+reportChart(student,r)+(mode==='full'?schedule:'');
}

