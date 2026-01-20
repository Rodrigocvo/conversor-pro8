
// ===== Helpers =====
const $=q=>document.querySelector(q); const $$=q=>Array.from(document.querySelectorAll(q));
const timeBar=$('#timeBar'); const baseInp=$('#baseAmount');
function br(n){return new Intl.NumberFormat('pt-BR',{maximumFractionDigits:6}).format(n)}
function parseBR(v){return parseFloat((v||'').replace(/\./g,'').replace(',', '.'))||0}

// ===== Data =====
const FIAT_OPEN_API='https://open.er-api.com/v6/latest';
const BINANCE='https://api.binance.com/api/v3/ticker/price';

async function ticker(sym){ const r=await fetch(`${BINANCE}?symbol=${sym}`); if(!r.ok) throw 0; return parseFloat((await r.json()).price); }
async function getRates(){
  const [usd,eur]=await Promise.all([
    fetch(`${FIAT_OPEN_API}/USD`).then(r=>r.json()),
    fetch(`${FIAT_OPEN_API}/EUR`).then(r=>r.json())
  ]);
  const R={ BRL:1, USD:usd?.rates?.BRL||0, EUR:eur?.rates?.BRL||0 };
  let usdtbrl; try{ usdtbrl=await ticker('USDTBRL'); } catch{ const inv=await ticker('BRLUSDT'); usdtbrl=1/inv; }
  const map={BTC:'BTCUSDT',ETH:'ETHUSDT',SOL:'SOLUSDT',MATIC:'MATICUSDT',BNB:'BNBUSDT'};
  for(const [k,s] of Object.entries(map)){ const p=await ticker(s); R[k]=p*usdtbrl; }
  return R; // BRL por 1 x
}

let lastRates=null; let lastBase='USD';

// ===== Conversor (base = USD) =====
async function refresh(){
  timeBar.textContent='Atualizando…';
  const amt=parseBR(baseInp.value||'0');
  try{
    const R=lastRates=await getRates();
    const R_from = R[lastBase] || R.USD;
    const toVal=(k)=> br(amt * (R_from / R[k]));
    ['BRL','BTC','ETH','SOL','MATIC','BNB'].forEach(k=>{ const el=$(`#val-${k}`); if(el) el.textContent = toVal(k); });
    timeBar.textContent='Atualizado: '+ new Date().toLocaleString('pt-BR');
  }catch{ timeBar.textContent='Falha ao atualizar'; }
}

// ===== Keypad (home) =====
function tap(k){
  let v=baseInp.value||'';
  if(k==='C'){ baseInp.value=''; refresh(); return; }
  if(k==='B'){ baseInp.value=v.slice(0,-1); refresh(); return; }
  if(k===','){ if(!v.includes(',') && !v.includes('.')) baseInp.value=(v||'0')+','; refresh(); return; }
  if(k==='R'){ refresh(); return; }
  if(k==='OP'){ go('calc'); return; }
  baseInp.value=v+k; refresh();
}
$$('.keypad button').forEach(b=>b.addEventListener('click',()=>tap(b.dataset.k||b.textContent.trim())));
baseInp.addEventListener('input',()=>{});
setInterval(refresh,15000); refresh();

// ===== Floating sheet (somar moeda/cripto) =====
const fab=$('#fabSum'); const sheet=$('#sheet'); const closeSheet=$('#closeSheet');
fab.addEventListener('click',()=>{ sheet.classList.add('show'); sheet.setAttribute('aria-hidden','false'); });
closeSheet.addEventListener('click',()=>{ sheet.classList.remove('show'); sheet.setAttribute('aria-hidden','true'); });

$('.sheet-list').addEventListener('click', (e)=>{
  const btn=e.target.closest('button[data-sum]'); if(!btn) return;
  const code=btn.getAttribute('data-sum'); if(!lastRates){ return; }
  const amt=parseBR(baseInp.value||'0');
  const Rfrom=lastRates[lastBase]||lastRates.USD; const Rto=lastRates[code]||1;
  const add = amt * (Rfrom / Rto); // mesmo cálculo da lista
  const cur = parseBR(baseInp.value||'0');
  baseInp.value = br(cur + add);
  sheet.classList.remove('show'); sheet.setAttribute('aria-hidden','true');
  refresh();
});

// ===== Navegação =====
function go(name){
  $$('.page').forEach(p=>p.classList.remove('active'));
  const id = name==='conversor'?'page-conversor':name==='graficos'?'page-graficos':name==='scanner'?'page-scanner':name==='minhataxa'?'page-minhataxa' : name==='calc'?'page-calc':'page-conversor';
  const pg=document.getElementById(id); if(pg) pg.classList.add('active');
  $$('.bottom button').forEach(b=>b.classList.toggle('active', b.dataset.nav===name));
}
$$('.bottom button').forEach(b=>b.addEventListener('click',()=>go(b.dataset.nav)));

// ===== Drawer + Modal (inclui "Taxas de câmbio" com tabela ao vivo) =====
const drawer=$('#drawer'); const modal=$('#modal'); const modalTitle=$('#modalTitle'); const modalBody=$('#modalBody'); const modalPrimary=$('#modalPrimary');
$('#menuBtn').addEventListener('click',()=>{ drawer.classList.toggle('open'); drawer.setAttribute('aria-hidden', drawer.classList.contains('open')?'false':'true'); });
document.addEventListener('click',(e)=>{ if(drawer.classList.contains('open')){ const inside=drawer.contains(e.target)||e.target.id==='menuBtn'; if(!inside) drawer.classList.remove('open'); } });
$('#closeModal').addEventListener('click',()=>{ modal.classList.remove('show'); modal.setAttribute('aria-hidden','true'); });

function openModal(title,content,primaryLabel,primaryAction){
  modalTitle.textContent=title; modalBody.innerHTML=content; modal.classList.add('show'); modal.setAttribute('aria-hidden','false');
  if(primaryLabel){ modalPrimary.hidden=false; modalPrimary.textContent=primaryLabel; modalPrimary.onclick=primaryAction || null; }
  else { modalPrimary.hidden=true; modalPrimary.onclick=null; }
}

$('#drawer').addEventListener('click', async (e)=>{
  const li=e.target.closest('li'); if(!li) return; drawer.classList.remove('open');
  const key=li.dataset.open;
  if(key==='themes'){
    openModal('Temas', `
      <div class="opt"><label><input type="radio" name="t" value="dark" checked> Escuro</label></div>
      <div class="opt"><label><input type="radio" name="t" value="light"> Claro</label></div>
    `, 'Aplicar', ()=>{ const v=document.querySelector('input[name="t"]:checked').value; document.body.classList.toggle('theme-light', v==='light'); modal.classList.remove('show'); });
  }
  if(key==='widgets'){
    const ids=['BRL','BTC','ETH','SOL','MATIC','BNB'];
    const content = ids.map(c=>`<div class=opt><label><input type=checkbox data-c="${c}" checked> ${c}</label></div>`).join('');
    openModal('Widgets', content, 'Salvar', ()=>{ const checks=[...modal.querySelectorAll('input[type=checkbox]')]; const show=checks.filter(x=>x.checked).map(x=>x.dataset.c); $$('#list .row').forEach(r=>{ r.style.display = show.includes(r.dataset.code)? 'grid':'none'; }); modal.classList.remove('show'); });
  }
  if(key==='settings'){
    openModal('Configurações', '<p>✎ para reordenar. Toque numa linha para promover o cabeçalho.</p>');
  }
  if(key==='feedback'){
    openModal('Enviar a opinião', '<p>Envie seu feedback aqui.</p>');
  }
  if(key==='exchange'){
    // Monta uma tabela com as taxas atuais
    const R = lastRates || await getRates();
    let html = '<table class="rates"><thead><tr><th>Par</th><th>BRL por 1</th></tr></thead><tbody>';
    const order=['USD','EUR','BTC','ETH','SOL','MATIC','BNB'];
    order.forEach(k=>{ html+=`<tr><td>${k}</td><td>${br(R[k]||0)}</td></tr>`; });
    html+='</tbody></table>';
    openModal('Taxas de câmbio', html, 'Atualizar', async ()=>{ const R2=await getRates(); lastRates=R2; // reabre com valores novos
      let h='<table class="rates"><thead><tr><th>Par</th><th>BRL por 1</th></tr></thead><tbody>';
      order.forEach(k=>{ h+=`<tr><td>${k}</td><td>${br(R2[k]||0)}</td></tr>`; });
      h+='</tbody></table>'; modalBody.innerHTML=h; });
  }
});

// ===== Reordenar (ativado por ✎) =====
const list=$('#list'); const editBtn=$('#editBtn'); let editOn=false; let dragSrc=null;
function setEdit(on){ editOn=on; document.body.classList.toggle('edit-on', on); $$('#list .row').forEach(r=>{ r.draggable=on; }); }
setEdit(false);
editBtn.addEventListener('click',()=> setEdit(!editOn) );

list.addEventListener('dragstart', (e)=>{ const row=e.target.closest('.row'); if(!row) return; dragSrc=row; row.classList.add('dragging'); });
list.addEventListener('dragend',   (e)=>{ const row=e.target.closest('.row')||dragSrc; if(row) row.classList.remove('dragging'); });
list.addEventListener('dragover',  (e)=>{ e.preventDefault(); const row=e.target.closest('.row'); if(!row || row===dragSrc) return; const rect=row.getBoundingClientRect(); const after=(e.clientY - rect.top) > rect.height/2; list.insertBefore(dragSrc, after? row.nextSibling : row); });

// Promover visual
list.addEventListener('click', (e)=>{ if(editOn) return; const row=e.target.closest('.row'); if(!row) return; const code=row.dataset.code; promoteHeader(code, row.querySelector('.value')?.textContent); });
function promoteHeader(code, shown){ const FLAG={USD:'us',BRL:'br',EUR:'eu'}; $('#baseCodeLbl').textContent=code; $('#baseFlag').src = FLAG[code]? `https://flagcdn.com/w40/${FLAG[code]}.png` : 'https://cryptologos.cc/logos/bitcoin-btc-logo.png?v=032'; if(shown){ const v=parseBR(shown); if(v){ baseInp.value=br(v);} } }

// ===== Calculadora =====
let calcStr='1'; const calcDisplay=$('#calcDisplay');
function renderCalc(){ calcDisplay.textContent = calcStr; }
function calcEval(){ try{ const norm=calcStr.replace(/,/g,'.'); const res = Function('"use strict";return('+norm+')')(); return (isFinite(res)? res : 0); }catch{return 0;} }
function calcKey(k){
  if(k==='C'){ calcStr=''; return renderCalc(); }
  if(k==='B'){ calcStr=calcStr.slice(0,-1); return renderCalc(); }
  if(k==='~'){ if(calcStr.startsWith('-')) calcStr=calcStr.slice(1); else calcStr='-'+calcStr; return renderCalc(); }
  if(k==='='){ const v=calcEval(); calcStr = String(v).replace('.', ','); return renderCalc(); }
  if(k===','){ if(!/[,\.][^,\.]*$/.test(calcStr)) calcStr+=(calcStr? ',':'0,'); return renderCalc(); }
  if(['+','-','*','/','%'].includes(k)){ if(!calcStr) calcStr='0'; calcStr+=k; return renderCalc(); }
  calcStr+=k; renderCalc();
}
$$('.calc-pad button').forEach(bt=>{ const k=bt.getAttribute('data-c'); if(!k) return; bt.addEventListener('click',()=>calcKey(k)); });
$('#okCalc').addEventListener('click',()=>{ const val=calcEval(); baseInp.value = br(val); go('conversor'); refresh(); });
$('#backCalc').addEventListener('click',()=>go('conversor'));
