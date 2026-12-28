// Shared by the static build and client-side navigation.
function languageOf(path) { return /^\/es(?:\/|$)/.test(path) ? 'es' : 'en'; }
function logical(path) { return path.replace(/^\/es(?=\/|$)/,'') || '/'; }
function localized(path,lang=state.lang) {
  if(lang==='en')return path;
  return '/es'+path.replace(/^\/(?=[?#]|$)/,'');
}
function publicPaths(){return ['/',...Object.keys(seoPages),'/about','/privacy','/terms','/contact'];}
function pageBody(path){
  if(path==='/'||landingTools[path])return calcPage();
  if(path==='/student-loan-calculator')return studentLoanPage();
  if(Object.hasOwn(seoPages,path))return seoPage(path);
  return page(path.slice(1));
}
function markup(body){
  return layout(body).trim().replace(/[ \t]+$/gm,'');
}
function breadcrumb(label){
  return `<nav class="breadcrumbs" aria-label="${tr('Breadcrumb','Ruta')}"><a href="${localized('/')}" data-nav="/">${tr('Home','Inicio')}</a><span aria-hidden="true">›</span><span aria-current="page">${label}</span></nav>`;
}
function switchLanguage(){
  state.lang=tr('es','en');
  const u=new URL(location.href);
  u.pathname=localized(state.route);
  if(u.hash.startsWith('#calc=')){
    const fields=new URLSearchParams(u.hash.slice(6));
    fields.set('lang',state.lang);u.hash='calc='+fields;
  }
  if(u.searchParams.has('lang'))u.searchParams.set('lang',state.lang);
  history.pushState({},'',u);
  render();signal('language_changed');
}
function seoHead(path){
  const data=seoPages[path]?.[state.lang];
  const {title,description}=data||utilityMeta[path][state.lang];
  const labels={'/about':currentText().pageAboutTitle,'/privacy':currentText().pagePrivacyTitle,'/terms':currentText().pageTermsTitle,'/contact':currentText().pageContactTitle};
  const label=data?.heading||labels[path]||title;
  const home=SITE_URL+localized('/'),url=SITE_URL+localized(path);
  const company=SITE_URL+'/#organization',website=SITE_URL+'/#website';
  const faq=path==='/'?homeFaq():data?.faq;
  const entry={'@type':faq?.length?'FAQPage':'WebPage','@id':url+'#page',url,name:title,description,inLanguage:state.lang,isPartOf:{'@id':website}};
  const graph=[entry];
  if(path==='/'){
    graph.push({'@type':'Organization','@id':company,name:'Check My Payments',url:SITE_URL+'/',logo:SITE_URL+'/assets/icon-512.png',email:CONTACT_EMAIL},
      {'@type':'WebSite','@id':website,name:'Check My Payments',url:SITE_URL+'/',inLanguage:['en','es'],publisher:{'@id':company}});
  }else{
    entry.breadcrumb={'@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:tr('Home','Inicio'),item:home},
      {'@type':'ListItem',position:2,name:label,item:url}]};
  }
  if(path==='/'||landingTools[path]||path==='/student-loan-calculator'){
    entry.about={'@type':'WebApplication',name:path==='/'?'Check My Payments':label,url,
      inLanguage:state.lang,applicationCategory:'FinanceApplication',operatingSystem:'Any',
      offers:{'@type':'Offer',price:0,priceCurrency:'USD'}};
  }
  if(faq?.length)entry.mainEntity=faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}));
  const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const card=SITE_URL+'/assets/share-'+state.lang+'.png';
  const alt=tr('Check My Payments loan calculators','Calculadoras de préstamos de Check My Payments');
  const social={'og:title':title,'og:description':description,'og:type':'website','og:url':url,'og:site_name':'Check My Payments','og:image':card,'og:image:alt':alt,'og:image:width':'1200','og:image:height':'630','og:locale':tr('en_US','es_US'),
    'twitter:card':'summary_large_image','twitter:title':title,'twitter:description':description,'twitter:image':card,'twitter:image:alt':alt,'twitter:url':url,description};
  return [
    `<title data-seo>${esc(title)}</title>`,
    `<link data-seo rel="canonical" href="${url}">`,
    ...['en','es','x-default'].map(l=>`<link data-seo rel="alternate" hreflang="${l}" href="${SITE_URL+localized(path,l==='es'?'es':'en')}">`),
    ...Object.entries(social).map(([key,v])=>`<meta data-seo ${key.startsWith('og:')?'property':'name'}="${key}" content="${esc(v)}">`),
    `<script data-seo type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c')}</script>`
  ].join('\n  ');
}
function updateSeo(path){
  document.head.querySelectorAll('[data-seo]').forEach(node=>node.remove());
  document.head.insertAdjacentHTML('beforeend',seoHead(path));
}
const utilityMeta={
 '/':{
 en:{title:'Loan Payment Calculator for Home and Auto Financing',description:'Estimate monthly home and car payments, compare two offers and see how extra payments change interest. Download a schedule or print your loan report.'},
 es:{title:'Calculadora de cuotas para vivienda y auto en dólares',description:'Calcula tu cuota mensual de vivienda o auto, compara dos ofertas y mira el efecto de abonar al capital. Descarga la tabla de pagos o imprime tu reporte.'}},
 '/about':{
 en:{title:'About Check My Payments and Our Loan Calculation Tools',description:'Learn how Check My Payments estimates monthly costs for home, auto and federal student loans, what the tools include and how to flag a calculation error.'},
 es:{title:'Acerca de Check My Payments y nuestras calculadoras',description:'Conoce cómo estimamos las cuotas de hipotecas, autos y préstamos estudiantiles federales, qué incluyen los cálculos y cómo puedes reportar un error.'}},
 '/privacy':{
 en:{title:'Calculator Privacy and Shared Links | Check My Payments',description:'Learn how Check My Payments handles loan inputs, browser storage and Google Analytics, and what other people can see when you share a calculation link.'},
 es:{title:'Privacidad de los cálculos y enlaces | Check My Payments',description:'Consulta qué datos se procesan en el navegador, para qué usamos Google Analytics y qué puede ver otra persona si compartes un enlace a tu cálculo.'}},
 '/terms':{
 en:{title:'Terms of Use for Loan Estimates | Check My Payments',description:'Read the terms of use for Check My Payments, including the limits of educational loan estimates and what to verify before relying on a payment report.'},
 es:{title:'Términos de uso de la calculadora | Check My Payments',description:'Lee los términos de uso de Check My Payments, los límites de las estimaciones de préstamos y qué debes verificar antes de tomar una decisión financiera.'}},
 '/contact':{
 en:{title:'Contact Check My Payments for Calculator Corrections',description:'Report a calculation error, suggest a feature or ask about Check My Payments. See which details help us reproduce an issue without sharing private data.'},
 es:{title:'Contacto y correcciones de cálculo | Check My Payments',description:'Informa de un error de cálculo, envía una pregunta o sugiere una mejora para Check My Payments. Aprende a describir el problema sin enviar datos privados.'}}
};
