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
  if(location.pathname!=='/')history.pushState({},'','/');
  else history.replaceState({},'','/');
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
    <a href="/" data-nav="/" class="wordmark"><span>${icon('calc')}</span>Check My Payments</a>
    <div class="tools">
      <button id="langBtn" aria-label="${tr('Switch to Spanish','Cambiar a inglés')}">${tr('ES','EN')}</button>
      <button id="resetBtn" title="${L.reset}" aria-label="${L.reset}">${icon('refresh')}<span>${L.reset}</span></button>
      <details id="more"><summary aria-label="${tr('Menu','Menú')}"><svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 5h18M2 11h18M2 17h18"/></svg></summary>
      <nav>${navLink('/',L.calc)}${navLink('/student-loan-calculator',tr('Student loans','Préstamos estudiantiles'))}${navLink('/about',L.about)}${navLink('/privacy',L.privacy)}${navLink('/terms',L.terms)}${navLink('/contact',L.contact)}</nav></details>
    </div></header>`;
}
function modes(student=false){
 const active=student?'student':state.loanType;
 return `<nav class="modes" aria-label="${tr('Loan type','Tipo de préstamo')}">${['home','car','student'].map((m,i)=>{
 const label=[tr('Home','Vivienda'),tr('Auto','Auto'),tr('Student','Estudios')][i];
 const tag=i===2?'a':'button';
 return `<${tag} ${i===2?'class="student-mode-link" href="/student-loan-calculator" data-nav="/student-loan-calculator"':'data-mode="'+m+'"'} ${active===m?'aria-current="true"':''}>${i===2?'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v8"/></svg>':icon(m)}${label}</${tag}>`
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
 const k=f.key,car=state.loanType==='car',down=k==='downPayment',term=k==='years',pct=down&&percentMode;
 const val=displayValue(k), dollars=f.prefix==='$'&&!pct;
 const unit=pct?'%':term?(monthMode?tr('mo','meses'):tr('yr','años')):f.suffix||'';
 const choices=down?[0,5,10,20]:term?(car?[36,48,60,72,84]:[10,15,20,30]):[];
 const min=term?(monthMode?1:Math.min(1,val)):0, max=Math.max(val,pct?100:term&&monthMode?96:f.max);
 const step=pct||term?1:f.step;
 const label=term?tr('Term','Plazo'):k==='rate'?tr('Interest rate','Tasa de interés'):f.label;
 const hint=down?(pct?money2(state.inputs.downPayment):num(state.inputs.price?100*state.inputs.downPayment/state.inputs.price:0)+'%'):f.help;
 const toggle=down||term&&car;
 return `<div class="control" id="field-${k}">
   <div class="clabel"><label for="val-${k}">${label}</label><button class="restore" data-restore="${k}" aria-label="${currentText().reset} · ${label}" title="${currentText().reset}">${icon('refresh')}</button></div>
   <div class="numberline">${dollars?'<span>$</span>':''}<input id="val-${k}" type="text" inputmode="decimal" autocomplete="off" data-input="${k}" aria-label="${label} (${dollars?'USD':unit})" value="${dollars?usdDigits(val):val}">${unit?`<span>${unit}</span>`:''}
   ${toggle?`<button data-unit="${k}" aria-label="${down?tr('Change down payment unit','Cambiar unidad de inicial'):tr('Change term unit','Cambiar unidad del plazo')}" ${down&&!state.inputs.price?'disabled':''}>${down?(pct?'$':'%'):monthMode?tr('yr','años'):tr('mo','meses')}</button>`:''}</div>
   <input type="range" class="rail" data-range="${k}" min="${min}" max="${max||1}" step="any" data-step="${step}" value="${val}" aria-label="${label} · ${dollars?'USD':unit}" style="--fill:${100*(val-min)/(max-min||1)}%" ${max<=min?'disabled':''}>
   ${hint?`<small>${hint}</small>`:''}
   ${choices.length?`<div class="options">${choices.map(n=>`<button data-quick="${k}" value="${n}" aria-pressed="${down?!!state.inputs.price&&Math.abs(state.inputs.downPayment-state.inputs.price*n/100)<.005:state.inputs.years===(car?n/12:n)}">${n}${down?'%':''}</button>`).join('')}</div>`:''}
   ${car&&term?`<small>${tr('Presets in months','Opciones en meses')}</small>`:''}
 </div>`;
}
function section(key,label,amount,html){
 return `<details id="group-${key}" class="optional"><summary>${label}<b>${amount}</b></summary><div class="fields">${html}</div></details>`;
}
function editor(inputs,r){
 const costs=r.requiredMonthlyPayment-r.basePayment,car=state.loanType==='car';
 return `<section class="editor">
  <div class="sectionTitle"><h1>${car?tr('Auto loan','Préstamo de auto'):tr('Home loan','Hipoteca')}</h1><span>${dirty?tr('Your estimate','Tu estimado'):tr('Example · USD','Ejemplo · USD')}</span></div>
  <div class="fields core">${inputs.slice(0,4).map(field).join('')}</div>
  <div id="warning">${validation(state.inputs)}</div>
  ${section('costs',tr('Monthly costs','Gastos mensuales'),money2(costs),inputs.slice(4).filter(i=>['taxes','insurance','hoa','pmiAnnualRate'].includes(i.key)).map(field).join('')+`<p class="note">${car?tr('Registration and insurance are annual. Add-ons are monthly.','Registro y seguro anuales. Extras mensuales.'):tr('Taxes and insurance are yearly. HOA is monthly. PMI is estimated until 80% loan-to-value.','Impuestos y seguro anuales. HOA mensual. PMI estimado hasta el 80% del valor.')}</p>`)}
  ${section('extra',tr('Extra payment','Pago extra'),money2(r.appliedExtra),field(inputs.find(f=>f.key==='extraPayment'))+`<p class="note">${tr('Optional monthly principal. Estimated interest saved','Capital mensual opcional. Ahorro estimado en intereses')} · ${money2(r.interestSaved)}</p>`)}
  ${section('budget',tr('Can I afford it?','¿Puedo pagarlo?'),tr('Optional','Opcional'),inputs.slice(-2).map(field).join('')+`<p class="note">${needsIncomeIfEmpty()}</p>`)}
 </section>`;
}
function needsIncomeIfEmpty(){return state.inputs.grossIncome?tr('See your affordability summary below.','Consulta el resumen de capacidad de pago.'):needsIncome()}
function requiredLabel(){return tr('Required per month','Pago mensual requerido')}
function payRows(L,r){
 return `<div class="paylines">${breakdownItems(L,r).map(v=>`<div><span>${v.name}</span><b>${money2(v.value)}</b></div>`).join('')}<div><strong>${tr('Planned total','Total previsto')}</strong><b>${money2(r.monthlyTotal)}</b></div></div>`;
}
function heroPayment(L,r){
 return `<section class="card payment" id="answer"><small>${requiredLabel()}</small><div class="amount">${money(r.requiredMonthlyPayment)}</div>
 <div class="detailSum">${tr('Includes monthly costs','Incluye gastos mensuales')} · ${money2(r.requiredMonthlyPayment-r.basePayment)}</div>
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
 const keepOpen=node.matches('details,dialog');
 for(const a of [...node.attributes])if(!next.hasAttribute(a.name)&&!(keepOpen&&a.name==='open'))node.removeAttribute(a.name);
 for(const {name,value} of next.attributes)if(node.getAttribute(name)!==value)node.setAttribute(name,value);
 if(node.matches('input')&&node!==document.activeElement)node.value=next.value;
 const old=[...node.childNodes],fresh=[...next.childNodes];
 for(let i=0;i<Math.max(old.length,fresh.length);i++){
   if(!old[i])node.append(fresh[i]);
   else if(!fresh[i])old[i].remove();
   else reconcile(old[i],fresh[i]);
 }
 if(node.matches('select')&&next.querySelector('option[selected]'))node.value=next.querySelector('option[selected]').value;
}
let previousRoute,previousLanguage;
function paint(body){
 const app=qs('#app'),template=document.createElement('template');
 template.innerHTML=layout(body).trim();
 if(previousRoute!==state.route||!app.firstElementChild)app.replaceChildren(template.content);
 else reconcile(app.firstElementChild,template.content.firstElementChild);
 if(previousRoute!==state.route||previousLanguage!==state.lang)updateSeo(state.route);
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
   render();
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
 if(el.matches(coreSelector)){el.dataset.modified='yes';edit(el,false)}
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
 if(el.dataset.range){el.value=displayValue(el.dataset.range);render()}
 if(el.dataset.studentSelect)setStudentValue(el.dataset.studentSelect,el.value,true);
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
 if(d.nav!==undefined){
   if(e.ctrlKey||e.metaKey||e.shiftKey)return;
   e.preventDefault();qs('#more').open=false;
   if(d.nav===state.route){window.scrollTo(0,0);return;}
   navigate(d.nav);if(el.classList.contains('inline-cta')&&state.activeTab!=='charts')jump('.tabs');
   return;
 }
 if(el.id==='langBtn'){
   state.lang=tr('es','en');try{localStorage.setItem('check_my_payments_lang',state.lang)}catch{}
   render();return
 }
 if(el.id==='resetBtn'){reset();return}
 if(d.mode){switchMode(d.mode);return}
 if(d.unit){
   if(d.unit==='downPayment')percentMode=!percentMode;else monthMode=!monthMode;
   render();return;
 }
 if(d.quick){
   const n=Number(el.value);
   if(d.quick==='years')state.inputs.years=state.loanType==='car'?n/12:n;
   else state.inputs.downPayment=+(state.inputs.price*n/100).toFixed(2);
   dirty=true;render();return
 }
 if(d.restore){
   const k=d.restore,home=state.loanType==='home';
   state.inputs[k]=({price:home?450000:38000,downPayment:home?90000:5000,rate:home?6.75:7.25,years:home?30:5,taxes:home?5200:950,insurance:1800,pmiAnnualRate:home?.75:0})[k]??0;
   dirty=true;render();return
 }
 if('details' in d){qs('#paymentSheet').showModal();return}
 if('compare' in d){qs('#paymentSheet')?.close();state.activeTab='compare';render();jump('.loan-ab-compare');return}
 if('copyToB' in d){copyCurrentToCompareB();return}
 if(d.tab){state.activeTab=d.tab;render();return}
 if(d.slice)state.selectedSlice=Number(d.slice);
 if(el.id==='csvBtn')exportCsv();
 if(el.id==='pdfBtn')printPdf();
 if(el.id==='studentPdfBtn')printStudentPdf();
 if(el.id==='shareBtn')copyShareLink();
});

