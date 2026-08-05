// ================================================================
// CONTROLE DE TREINAMENTOS
// Toda a lógica (JavaScript) do sistema.
// ================================================================


// ============================================================
// FUNÇÕES UTILITÁRIAS
// ============================================================

function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

function escapeHtml(str) {
  const s = String(str == null ? '' : str);
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function normalizeText(s) {
  return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function slugifyForDom(s) { return normalizeText(s).toLowerCase().replace(/\s+/g, '-'); }

function levenshtein(a, b) {
  a = normalizeText(a); b = normalizeText(b);
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  const dp = Array.from({length: m + 1}, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    dp[i][j] = Math.min(dp[i-1][j]+1, dp[i][j-1]+1, dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  }
  return dp[m][n];
}

function similarity(a, b) {
  const na = normalizeText(a), nb = normalizeText(b);
  if (!na && !nb) return 1; if (!na || !nb) return 0; if (na === nb) return 1;
  return 1 - (levenshtein(na, nb) / Math.max(na.length, nb.length));
}

function bestMatch(name, list, threshold = 0.86) {
  let best = null, bestScore = 0;
  for (const item of list) { const s = similarity(name, item); if (s > bestScore) { bestScore = s; best = item; } }
  return bestScore >= threshold ? {value: best, score: bestScore} : null;
}


// ============================================================
// TOAST SYSTEM — substitui alert()
// ============================================================

function toast(msg, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const icons = { success: '✓', error: '✕', info: 'ℹ' };
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span><span class="toast-msg">${escapeHtml(msg)}</span>`;
  container.appendChild(el);
  setTimeout(() => { el.classList.add('removing'); setTimeout(() => el.remove(), 300); }, duration);
}


// ============================================================
// DATE MASK (dd/mm/yyyy) — default year 2026
// ============================================================

const DEFAULT_DATE_YEAR = '2026';

function ymdToDmy(ymd) {
  if (!ymd || typeof ymd !== 'string') return '';
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3]+'/'+m[2]+'/'+m[1] : '';
}

function dmyToYmd(dmy) {
  if (!dmy || typeof dmy !== 'string') return '';
  const m = dmy.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return '';
  const day=parseInt(m[1],10), month=parseInt(m[2],10), year=parseInt(m[3],10);
  if(month<1||month>12||day<1||day>31||year<1900||year>2100) return '';
  return m[3]+'-'+m[2]+'-'+m[1];
}

function applyDateMask(input) {
  input.addEventListener('input', () => {
    let raw = input.value.replace(/\D/g, '');
    let pos = input.selectionStart;
    let digitsBeforeCursor = input.value.slice(0, pos).replace(/\D/g, '').length;
    if (raw.length > 8) raw = raw.slice(0, 8);
    if (raw.length >= 2) { let month = parseInt(raw.slice(2, 4), 10); if (month > 12) raw = raw.slice(0, 2)+'12'+raw.slice(4); if (month === 0 && raw.length >= 4) raw = raw.slice(0, 2)+'01'+raw.slice(4); }
    let formatted = '';
    const hasDefaultYear = input._defaultYear && raw.length >= 4 && raw.slice(4) === input._defaultYear;
    if (hasDefaultYear) {
      const dm = raw.slice(0, 4);
      formatted = dm.slice(0, 2);
      if (dm.length > 2) formatted += '/' + dm.slice(2, 4);
      formatted += '/' + input._defaultYear;
    } else {
      if (raw.length >= 2) { let month = parseInt(raw.slice(2, 4), 10); if (month > 12) raw = raw.slice(0, 2)+'12'+raw.slice(4); if (month === 0 && raw.length >= 4) raw = raw.slice(0, 2)+'01'+raw.slice(4); }
      formatted = raw.slice(0, 2);
      if (raw.length > 2) formatted += '/' + raw.slice(2, 4);
      if (raw.length > 4) formatted += '/' + raw.slice(4, 8);
    }
    input.value = formatted;
    let newPos = 0, digitsSeen = 0;
    for (let i = 0; i < formatted.length && digitsSeen < digitsBeforeCursor; i++) { newPos = i+1; if (/\d/.test(formatted[i])) digitsSeen++; }
    if (digitsBeforeCursor === 0) newPos = 0;
    try { input.setSelectionRange(newPos, newPos); } catch (e) {}
  });
  input.addEventListener('blur', () => {
    const v = input.value.trim();
    if (v && v.length > 0 && v.length < 10) {
      const parts = v.split('/');
      if (parts.length >= 1 && parts[0].length === 1) parts[0] = '0'+parts[0];
      if (parts.length >= 2 && parts[1].length === 1) parts[1] = '0'+parts[1];
      const defaultYear = input._defaultYear || DEFAULT_DATE_YEAR;
      if (parts.length === 2) { parts.push(defaultYear); }
      if (parts.length >= 3) { if (parts[2].length === 0) parts[2] = defaultYear; else if (parts[2].length === 2) parts[2] = '20'+parts[2]; while (parts[2].length < 4) parts[2] += '0'; }
      input.value = parts.join('/');
    }
  });
}


function initDefaultDate(input, year) {
  const y = year || DEFAULT_DATE_YEAR;
  input._defaultYear = y;
  input.value = '__/__/' + y;
  setTimeout(() => { input.focus(); input.setSelectionRange(0, 0); }, 50);
}


// ============================================================
// AUTOCOMPLETE
// ============================================================

function createAutocomplete(wrapId, options, initialValue, onChange) {
  const wrap = document.getElementById(wrapId);
  if (!wrap) return null;
  wrap.innerHTML = '';
  const input = document.createElement('input');
  input.type = 'text'; input.value = initialValue || '';
  input.placeholder = 'Digite para buscar setor...'; input.autocomplete = 'off';
  const list = document.createElement('div');
  list.className = 'autocomplete-list';
  wrap.appendChild(input); wrap.appendChild(list);
  let activeIndex = -1, filteredOptions = [];
  function getOptions() { const val = normalizeText(input.value); return !val ? options.slice(0, 50) : options.filter(o => normalizeText(o).includes(val)).slice(0, 50); }
  function renderList() {
    filteredOptions = getOptions(); activeIndex = -1;
    if (!filteredOptions.length || (filteredOptions.length === 1 && filteredOptions[0] === input.value)) { list.classList.remove('open'); list.innerHTML = ''; return; }
    list.innerHTML = filteredOptions.map((opt, i) => `<div class="autocomplete-item${i===activeIndex?' active':''}" data-index="${i}">${opt}</div>`).join('');
    list.classList.add('open');
  }
  input.addEventListener('input', renderList);
  input.addEventListener('focus', renderList);
  input.addEventListener('keydown', (e) => {
    if (!list.classList.contains('open')) return;
    if (e.key==='ArrowDown') { e.preventDefault(); activeIndex = Math.min(activeIndex+1, filteredOptions.length-1); renderList(); }
    else if (e.key==='ArrowUp') { e.preventDefault(); activeIndex = Math.max(activeIndex-1, 0); renderList(); }
    else if (e.key==='Enter') { e.preventDefault(); if (activeIndex>=0&&activeIndex<filteredOptions.length) { input.value=filteredOptions[activeIndex]; list.classList.remove('open'); if(onChange)onChange(filteredOptions[activeIndex]); } }
    else if (e.key==='Escape') { list.classList.remove('open'); }
  });
  list.addEventListener('mousedown', (e) => { const item=e.target.closest('.autocomplete-item'); if(!item)return; input.value=filteredOptions[parseInt(item.dataset.index,10)]; list.classList.remove('open'); if(onChange)onChange(filteredOptions[parseInt(item.dataset.index,10)]); });
  document.addEventListener('click', (e) => { if(!wrap.contains(e.target))list.classList.remove('open'); });
  return { getValue:()=>input.value, setValue:(v)=>{input.value=v;}, focus:()=>input.focus() };
}


// ============================================================
// MESCLAGEM DE DADOS
// ============================================================

function mergeCatalog(baseCatalog, savedCatalog) {
  const result = deepClone(baseCatalog);
  for (const saved of (savedCatalog||[])) {
    if (!saved||!saved.nome) continue;
    const match = bestMatch(saved.nome, result.map(i=>i.nome), 0.90);
    if (match) { const target=result.find(i=>i.nome===match.value); if(saved.meses&&Number(saved.meses)>0)target.meses=Number(saved.meses); }
    else { const id=saved.id||('t_'+normalizeText(saved.nome).toLowerCase().replace(/\s+/g,'_')); result.push({id,nome:saved.nome,meses:Number(saved.meses)||12}); }
  }
  return result;
}

function mergeCollaborators(baseCols, savedCols) {
  const result = deepClone(baseCols);
  const oldToNew = new Map();
  for (const saved of (savedCols||[])) {
    if (!saved||!saved.nome) continue;
    const match = bestMatch(saved.nome, result.map(i=>i.nome), 0.82);
    if (match) {
      const target=result.find(i=>i.nome===match.value);
      if(saved.id)oldToNew.set(saved.id,target.id);
      target.setor=saved.setor||target.setor; target.matricula=saved.matricula??target.matricula??'';
      target.admissao=saved.admissao??target.admissao??'';
      if(saved.observacoes!==undefined)target.observacoes=saved.observacoes;
    } else {
      const id=saved.id||('c_'+normalizeText(saved.nome).toLowerCase().replace(/\s+/g,'_'));
      result.push({id,nome:saved.nome,setor:saved.setor||'Geral',matricula:saved.matricula||'',admissao:saved.admissao||'',observacoes:saved.observacoes||''});
      if(saved.id)oldToNew.set(saved.id,id);
    }
  }
  return {result, oldToNew};
}

function mergeRequirements(baseReq, savedReq, collaboratorMap) {
  const result = deepClone(baseReq);
  if (!savedReq) return result;
  const mapCol = new Map(collaboratorMap||[]);
  function normalizeReqArray(v) { return Array.isArray(v)?[...new Set(v.filter(Boolean))]:[]; }
  if (savedReq.setores) for (const [sector,arr] of Object.entries(savedReq.setores)) result.setores[sector]=normalizeReqArray(arr);
  if (savedReq.colaboradores) for (const [oldId,arr] of Object.entries(savedReq.colaboradores)) { const newId=mapCol.get(oldId)||oldId; result.colaboradores[newId]=normalizeReqArray(arr); }
  return result;
}

function mergeRecords(baseRecords, savedRecords, collaboratorMap, catalogMap) {
  const result = deepClone(baseRecords);
  if (!savedRecords) return result;
  const mapCol = new Map(collaboratorMap||[]);
  const mapCat = new Map(catalogMap||[]);
  for (const [oldColId,trainObj] of Object.entries(savedRecords)) {
    const newColId=mapCol.get(oldColId)||oldColId;
    if(!result[newColId])result[newColId]={};
    for (const [oldTid,reg] of Object.entries(trainObj||{})) result[newColId][mapCat.get(oldTid)||oldTid]=reg;
  }
  return result;
}

function reconcileCollaboratorSeedData(seedCols, targetCols) {
  const byId = new Map((targetCols||[]).map(c=>[c.id,c]));
  const byName = new Map((targetCols||[]).map(c=>[normalizeText(c.nome),c]));
  for (const seedCol of (seedCols||[])) {
    const target=byId.get(seedCol.id)||byName.get(normalizeText(seedCol.nome));
    if(!target)continue;
    target.setor=seedCol.setor??target.setor; target.matricula=seedCol.matricula??target.matricula??'';
    target.admissao=seedCol.admissao??target.admissao??'';
    if(seedCol.observacoes!==undefined)target.observacoes=seedCol.observacoes;
  }
}


// ============================================================
// CARREGAR E SALVAR
// ============================================================

function loadState() { AppState.init(); }
function saveState() { AppState.save(); }


// ============================================================
// BUSCA E FORMATAÇÃO
// ============================================================

function catalogoById(id) { return AppState.data.catalogo.find(t => t.id === id); }
function colaboradorById(id) { return AppState.data.colaboradores.find(c => c.id === id); }

function addMonths(dateStr, months) {
  const d = new Date(dateStr+'T00:00:00');
  const day = d.getDate();
  d.setMonth(d.getMonth()+Number(months));
  // Se o dia mudou (overflow), seta pro último dia do mês anterior
  if(d.getDate() !== day) d.setDate(0);
  return d;
}

function fmt(dateLike) {
  if (!dateLike) return '';
  let d = dateLike;
  if (typeof d === 'string') d = new Date(d+'T00:00:00');
  return d.toLocaleDateString('pt-BR');
}

function todayMidnight() { const t=new Date(); t.setHours(0,0,0,0); return t; }
function diasRestantes(vencDate) { return Math.round((vencDate-todayMidnight())/86400000); }
function statusOf(dias) { return dias<0?'vencido':dias<=60?'vencendo':'ok'; }
function statusLabel(dias) { return dias<0?`Vencido há ${Math.abs(dias)}d`:dias===0?'Vence hoje':`Faltam ${dias}d`; }
function initials(nome) { const parts=String(nome).trim().split(/\s+/); return (parts[0][0]+(parts[1]?parts[1][0]:'')).toUpperCase(); }

function allEntries() {
  const out = [];
  for (const col of AppState.data.colaboradores) {
    const regs = AppState.data.registros[col.id]||{};
    for (const tid in regs) {
      const reg=regs[tid]; const cat=catalogoById(tid);
      if(!cat||!reg||!reg.vencimento)continue;
      const venc=new Date(reg.vencimento+'T00:00:00'); const dias=diasRestantes(venc);
      out.push({colId:col.id,colNome:col.nome,treinoId:tid,treinoNome:cat.nome,data:reg.data,vencimento:venc,dias,status:statusOf(dias)});
    }
  }
  return out;
}


// ============================================================
// REQUISITOS
// ============================================================

function getReqIdsForSector(sectorName) { return AppState.data.requisitos?.setores?.[sectorName]||[]; }
function getReqIdsForColaborador(colId) { return AppState.data.requisitos?.colaboradores?.[colId]||[]; }
function getRequiredIdsForColaborador(col) { return [...new Set([...getReqIdsForSector(col.setor),...getReqIdsForColaborador(col.id)])]; }
function getMissingIdsForColaborador(col) {
  const required=getRequiredIdsForColaborador(col);
  const regs=AppState.data.registros[col.id]||{};
  const done=new Set(Object.keys(regs));
  return required.filter(id=>!done.has(id));
}

function renderRequirementsBanner(col) {
  const required=getRequiredIdsForColaborador(col);
  if(!required.length)return '';
  const missing=getMissingIdsForColaborador(col);
  const chips=missing.length
    ? missing.map(id=>{const t=catalogoById(id);return t?`<span class="req-chip missing">${escapeHtml(t.nome)}</span>`:''}).join('')
    : required.map(id=>{const t=catalogoById(id);return t?`<span class="req-chip done">${escapeHtml(t.nome)}</span>`:''}).join('');
  return `<div class="req-banner ${missing.length?'warn':'ok'}"><div class="req-banner-top"><span class="req-banner-title">${missing.length?'Treinamentos obrigatórios faltando':'Treinamentos obrigatórios atendidos'}</span><span class="badge ${missing.length?'vencido':'ok'}">${missing.length?`${missing.length} pendente${missing.length===1?'':'s'}`:'OK'}</span></div><div class="req-chip-list">${chips}</div></div>`;
}

function renderSectorRequirementsBanner(sectorName) {
  const reqs=getReqIdsForSector(sectorName);
  if(!reqs.length)return '';
  const chips=reqs.map(id=>{const t=catalogoById(id);return t?`<span class="req-chip neutral">${escapeHtml(t.nome)}</span>`:''}).join('');
  return `<div class="sector-req-banner"><div class="req-banner-top"><span class="req-banner-title">Requisitos do setor</span><span class="badge dark">${reqs.length} item${reqs.length===1?'':'s'}</span></div><div class="req-chip-list">${chips}</div></div>`;
}


// ============================================================
// PAINEL DE PRIORIDADE
// ============================================================

function getPriorityEntries() {
  const entries=allEntries().filter(e=>e.dias<=60&&!AppState.data.ignoredExpiries[e.colId+'|'+e.treinoId]).sort((a,b)=>a.dias-b.dias);
  switch(AppState.ui.priorityFilter) {
    case 'vencido': return entries.filter(e=>e.dias<0);
    case 'v30': return entries.filter(e=>e.dias>=0&&e.dias<=30);
    case 'v60': return entries.filter(e=>e.dias>30&&e.dias<=60);
    default: return entries;
  }
}

function setPriorityFilter(nextFilter) {
  AppState.ui.priorityFilter = AppState.ui.priorityFilter===nextFilter?'all':nextFilter;
  renderStats(); renderPriority();
}

function syncToolbarButtons() {
  const btn=document.getElementById('btn-toggle-expired');
  const panelBody=document.getElementById('priority');
  if(btn)btn.textContent=AppState.ui.hideExpiredTrainings?'Mostrar vencidos':'Recolher vencidos';
  if(panelBody)panelBody.style.display=AppState.ui.hideExpiredTrainings?'none':'';
  const ignCount=Object.keys(AppState.data.ignoredExpiries).length;
  const fabIgn=document.getElementById('fab-ignored');
  if(fabIgn){
    let badge=fabIgn.querySelector('.fab-badge-count');
    if(ignCount>0){if(!badge){badge=document.createElement('span');badge.className='fab-badge-count';fabIgn.appendChild(badge);}badge.textContent=ignCount;}
    else if(badge)badge.remove();
  }
}


// ============================================================
// RENDERIZAÇÃO DA TELA
// ============================================================

function renderStats() {
  const entries=allEntries();
  const vencidos=entries.filter(e=>e.dias<0).length;
  const v30=entries.filter(e=>e.dias>=0&&e.dias<=30).length;
  const v60=entries.filter(e=>e.dias>30&&e.dias<=60).length;
  const ok=entries.filter(e=>e.dias>60).length;
  document.getElementById('stats').innerHTML=`
    <div class="stat vencido ${AppState.ui.priorityFilter==='vencido'?'active':''}" data-filter="vencido"><div class="num">${vencidos}</div><div class="lbl">Vencidos</div></div>
    <div class="stat venc30 ${AppState.ui.priorityFilter==='v30'?'active':''}" data-filter="v30"><div class="num">${v30}</div><div class="lbl">Vencem em até 30d</div></div>
    <div class="stat venc60 ${AppState.ui.priorityFilter==='v60'?'active':''}" data-filter="v60"><div class="num">${v60}</div><div class="lbl">Vencem em 31–60d</div></div>
    <div class="stat ok ${AppState.ui.priorityFilter==='all'?'active':''}" data-filter="all"><div class="num">${ok}</div><div class="lbl">Em dia</div></div>`;
  document.querySelectorAll('#stats .stat').forEach(card=>{
    card.addEventListener('click',()=>{
      const filter=card.dataset.filter||'all';
      if(filter==='all'){AppState.ui.priorityFilter='all';renderStats();renderPriority();}
      else setPriorityFilter(filter);
    });
  });
}

function renderPriority() {
  const entries=getPriorityEntries();
  const box=document.getElementById('priority');
  const labelMap={vencido:'Vencidos',v30:'Vencendo em até 30 dias',v60:'Vencendo em 31–60 dias',all:'Vencidos e vencendo em até 60 dias'};
  const activeLabel=labelMap[AppState.ui.priorityFilter]||labelMap.all;
  const title=document.querySelector('.panel-head h2');
  if(title)title.textContent=`⚠ Atenção necessária — ${activeLabel}${AppState.ui.priorityFilter==='all'?'':` (${entries.length})`}`;
  if(!entries.length){box.innerHTML=`<div class="empty-panel">Nenhum treinamento encontrado para esse filtro.</div>`;return;}
  box.innerHTML=entries.map(e=>`
    <div class="prow" data-col="${e.colId}">
      <div class="nome">${escapeHtml(e.colNome)}</div>
      <div class="treino">${escapeHtml(e.treinoNome)}</div>
      <div class="venc mono">${fmt(e.vencimento)}</div>
      <div class="badge ${e.status}">${statusLabel(e.dias)}</div>
      <button class="btn-ignore" data-ignore-col="${e.colId}" data-ignore-tid="${e.treinoId}" title="Ignorar este vencimento">Ignorar</button>
    </div>`).join('');
  box.querySelectorAll('.prow').forEach(row=>{
    row.addEventListener('click',(e)=>{
      if(e.target.closest('.btn-ignore'))return;
      const col=colaboradorById(row.dataset.col);
      if(col)jumpToColaborador(row.dataset.col,col.setor);
    });
  });
  box.querySelectorAll('.btn-ignore').forEach(btn=>{
    btn.addEventListener('click',(e)=>{
      e.stopPropagation();
      const key=btn.dataset.ignoreCol+'|'+btn.dataset.ignoreTid;
      AppState.data.ignoredExpiries[key]=true;
      const colIg=colaboradorById(btn.dataset.ignoreCol); const catIg=catalogoById(btn.dataset.ignoreTid);
      if(colIg&&catIg)logAction('ignorar',catIg.nome+' de '+firstTwoWords(colIg.nome));
      saveState(); render();
    });
  });
}

// Field HTML helper (consolidado — antes eram duas funções iguais)
function extraFieldHTML(cat, nivelAtual, selectId) {
  if (cat && cat.niveis) {
    return `<div class="field"><label>Nível</label><select id="${selectId||'f-nivel'}">${Object.keys(cat.niveis).map(n=>`<option value="${n}" ${n===nivelAtual?'selected':''}>${n}</option>`).join('')}</select></div>`;
  }
  return '';
}

function renderTrainingTable(colId, regs) {
  const ids=Object.keys(regs||{});
  if(!ids.length)return `<div class="no-train">Nenhum treinamento registrado ainda.</div>`;
  const rows=ids.map(tid=>{
    const reg=regs[tid]; const cat=catalogoById(tid);
    if(!cat)return null;
    const venc=new Date(reg.vencimento+'T00:00:00'); const dias=diasRestantes(venc); const status=statusOf(dias);
    const histTxt=(reg.historico&&reg.historico.length)?`<div class="hist">Anteriores: ${reg.historico.map(h=>fmt(h.data)).join(', ')}</div>`:'';
    return {tid,status,dias,html:`<tr><td><div class="tname">${escapeHtml(cat.nome)}${reg.nivel?` <span class="hist">(${escapeHtml(reg.nivel)})</span>`:''}</div>${histTxt}</td><td class="mono">${fmt(reg.data)}</td><td class="mono">${fmt(venc)}</td><td><span class="badge ${status}">${statusLabel(dias)}</span></td><td><div class="rowbtns"><button class="iconbtn" data-col="${colId}" data-renovar="${tid}" title="Renovar">↻</button><button class="iconbtn danger" data-col="${colId}" data-remover="${tid}" title="Remover">X</button></div></td></tr>`};
  }).filter(Boolean);
  const expiredCount=rows.filter(r=>r.dias<0).length;
  const visibleRows=AppState.ui.hideExpiredTrainings?rows.filter(r=>r.dias>=0):rows;
  const hiddenNote=AppState.ui.hideExpiredTrainings&&expiredCount?`<div class="no-train">${expiredCount} treinamento${expiredCount===1?'':'s'} vencido${expiredCount===1?'':'s'} recolhido${expiredCount===1?'':'s'}.</div>`:'';
  if(!visibleRows.length)return hiddenNote||`<div class="no-train">Nenhum treinamento registrado ainda.</div>`;
  return `${hiddenNote}<table><thead><tr><th>Treinamento</th><th>Realizado em</th><th>Vencimento</th><th>Status</th><th>Ações</th></tr></thead><tbody>${visibleRows.map(r=>r.html).join('')}</tbody></table>`;
}

function openAddTreinoModal(colId) {
  const col=colaboradorById(colId); if(!col)return;
  document.getElementById('add-treino-col-id').value=colId;
  document.getElementById('add-treino-title').textContent=`Adicionar Treinamento — ${col.nome.split(' ')[0]}`;
  const sel=document.getElementById('add-treino-sel');
  sel.innerHTML=AppState.data.catalogo.map(c=>`<option value="${c.id}">${escapeHtml(c.nome)}</option>`).join('');
  const firstCat=AppState.data.catalogo[0];
  document.getElementById('add-treino-extra').innerHTML=extraFieldHTML(firstCat,null,'f-nivel');
  document.getElementById('add-treino-meses').value=firstCat?firstCat.meses:12;
  sel.onchange=()=>{const cat=catalogoById(sel.value);document.getElementById('add-treino-extra').innerHTML=extraFieldHTML(cat,null,'f-nivel');document.getElementById('add-treino-meses').value=cat?cat.meses:12;};
  openModal('modal-add-treino');
  applyDateMask(document.getElementById('add-treino-data'));
  initDefaultDate(document.getElementById('add-treino-data'));
  setupFormEnterNavigation(document.getElementById('modal-add-treino'));
}

function saveAddTreino() {
  const colId=document.getElementById('add-treino-col-id').value;
  const tid=document.getElementById('add-treino-sel').value;
  const data=dmyToYmd(document.getElementById('add-treino-data').value);
  const meses=Number(document.getElementById('add-treino-meses').value);
  let nivel=null; const nivelSel=document.getElementById('f-nivel'); if(nivelSel)nivel=nivelSel.value;
  if(!data){toast('Selecione a data de realização.','error');return;}
  if(!meses||meses<1){toast('Informe uma validade válida.','error');return;}
  if(!AppState.data.registros[colId])AppState.data.registros[colId]={};
  const venc=addMonths(data,meses); const vencStr=venc.toISOString().slice(0,10);
  const prev=AppState.data.registros[colId][tid];
  const historico=prev&&prev.data?(prev.historico||[]).concat([{data:prev.data,vencimento:prev.vencimento}]):[];
  AppState.data.registros[colId][tid]={data,meses,nivel,vencimento:vencStr,historico};
  const catLog=catalogoById(tid); const colLog=colaboradorById(colId);
  if(catLog&&colLog)logAction('adicionar_treino',catLog.nome+' de '+firstTwoWords(colLog.nome));
  saveState(); closeModal('modal-add-treino'); render();
  toast('Treinamento adicionado!','success');
}

function renderRequirementChecklist() {
  const box=document.getElementById('req-list');
  if(!box||!AppState.ui.reqModalState)return;
  const selected=new Set(AppState.ui.reqModalState.initialIds||[]);
  const filter=normalizeText(document.getElementById('req-filter')?.value||'');
  box.innerHTML=AppState.data.catalogo.map(cat=>{
    if(filter&&!normalizeText(cat.nome).includes(filter))return '';
    return `<label class="req-item"><input type="checkbox" value="${cat.id}" ${selected.has(cat.id)?'checked':''}><span class="req-item-name">${escapeHtml(cat.nome)}</span><span class="req-item-sub">${cat.meses}m</span></label>`;
  }).join('')||'<div class="empty-panel">Nenhum treinamento encontrado.</div>';
}

function openRequirementsModal(scope, key) {
  if(scope==='sector'){
    AppState.ui.reqModalState={scope,key,title:`Requisitos do setor: ${key}`,initialIds:getReqIdsForSector(key)};
  } else {
    const col=colaboradorById(key);
    AppState.ui.reqModalState={scope,key,title:`Requisitos do colaborador: ${col?col.nome:key}`,initialIds:getReqIdsForColaborador(key)};
  }
  document.getElementById('req-title').textContent=AppState.ui.reqModalState.title;
  document.getElementById('req-filter').value='';
  renderRequirementChecklist();
  openModal('modal-requisitos');
}

function saveRequirementsFromModal() {
  if(!AppState.ui.reqModalState)return;
  const checked=Array.from(document.querySelectorAll('#req-list input[type="checkbox"]:checked')).map(el=>el.value);
  if(!AppState.data.requisitos)AppState.data.requisitos={setores:{},colaboradores:{}};
  if(AppState.ui.reqModalState.scope==='sector')AppState.data.requisitos.setores[AppState.ui.reqModalState.key]=checked;
  else AppState.data.requisitos.colaboradores[AppState.ui.reqModalState.key]=checked;
  saveState(); AppState.ui.reqModalState=null; closeModal('modal-requisitos'); render();
  toast('Requisitos salvos!','success');
}


// ============================================================
// RENDERIZAÇÃO — COLABORADORES
// ============================================================

function renderColaboradores(filterText) {
  const list=document.getElementById('col-list');
  const noRes=document.getElementById('no-results');
  const f=normalizeText(filterText||'').trim();
  const filtered=AppState.data.colaboradores.filter(c=>normalizeText(c.nome).includes(f)||(c.matricula&&c.matricula.includes(f)));
  noRes.style.display=filtered.length===0?'block':'none';
  const sectors={};
  filtered.forEach(c=>{if(!sectors[c.setor])sectors[c.setor]=[];sectors[c.setor].push(c);});
  let htmlOutput='';
  const sectorNames=Object.keys(sectors).sort((a,b)=>normalizeText(a).localeCompare(normalizeText(b)));
  for(const sectorName of sectorNames){
    const secCols=sectors[sectorName];
    const forceOpen=f!==''?true:!!AppState.ui.sectorOpenState[sectorName];
    const sectorReqCount=getReqIdsForSector(sectorName).length;
    // Mini progress bar for sector — baseado em vencidos/total
    let secOk=0,secVencendo=0,secVencido=0,secTotal=0;
    for(const c of secCols){const regs=AppState.data.registros[c.id]||{};for(const tid in regs){const r=regs[tid];if(r&&r.vencimento){secTotal++;const d=diasRestantes(new Date(r.vencimento+'T00:00:00'));if(d<0)secVencido++;else if(d<=60)secVencendo++;else secOk++;}}}
    const secPct=secTotal>0?Math.round((secOk/secTotal)*100):100;
    const secBarClass=secPct>=80?'good':secPct>=50?'warn':'bad';
    htmlOutput+=`
      <details class="sector-group" id="sec-${slugifyForDom(sectorName)}" data-sec="${escapeHtml(sectorName)}" ${forceOpen?'open':''}>
        <summary class="sector-title">
          <span class="sector-left"><span>${escapeHtml(sectorName)}</span>${sectorReqCount?`<span class="badge vencendo">${sectorReqCount} req.</span>`:''}</span>
          <span class="sector-right">
            <span class="dash-bar" style="width:60px;display:inline-block;"><span class="dash-bar-fill ${secBarClass}" style="width:${secPct}%"></span></span>
            <button type="button" class="iconbtn mini-btn btn-sector-req" data-sector="${escapeHtml(sectorName)}" title="Editar requisitos do setor">Requisitos</button>
            <span class="badge dark">${secCols.length} ${secCols.length===1?'colaborador':'colaboradores'}</span>
          </span>
        </summary>
        ${renderSectorRequirementsBanner(sectorName)}
        <div class="col-list">`;
    const sortedCols=secCols.slice().sort((a,b)=>normalizeText(a.nome).localeCompare(normalizeText(b.nome)));
    htmlOutput+=sortedCols.map(col=>{
      const regs=AppState.data.registros[col.id]||{}; const ids=Object.keys(regs);
      const wasOpen=!!AppState.ui.colOpenState[col.id];
      const valMat=col.matricula||'Não informada'; const valAdm=col.admissao?fmt(col.admissao):'Não informada';
      const missing=getMissingIdsForColaborador(col);
      const reqCount=getRequiredIdsForColaborador(col).length;
      const reqBadge=reqCount?`<span class="badge ${missing.length?'vencido':'ok'}">${reqCount} req.</span>`:'';
      return `
      <details class="colcard" id="card-${col.id}" ${wasOpen?'open':''}>
        <summary class="col-sum">
          <div class="sum-left"><div class="avatar">${initials(col.nome)}</div><div><div class="name">${escapeHtml(col.nome)}</div><div class="count">${ids.length} treinamento${ids.length===1?'':'s'}${reqBadge?' • ':''}${reqBadge}</div></div></div>
          <svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
        </summary>
        <div class="col-body">
          <div class="col-meta-bar">
            <div class="col-meta-info"><span><strong>Matrícula:</strong> ${escapeHtml(valMat)}</span><span><strong>Admissão:</strong> ${escapeHtml(valAdm)}</span><span><strong>Setor:</strong> ${escapeHtml(col.setor)}</span></div>
            <div class="rowbtns"><button class="iconbtn btn-transfer-colab" data-transfer="${col.id}" title="Transferir setor">⇄</button><button class="iconbtn btn-edit-colab" data-edit="${col.id}" title="Editar colaborador">✎</button><button class="iconbtn btn-req-colab" data-req="${col.id}" title="Requisitos do colaborador">⚠</button><button class="iconbtn danger btn-del-colab" data-delcol="${col.id}" title="Excluir Colaborador">X</button></div>
          </div>
          ${col.observacoes?`<div class="col-note">${escapeHtml(col.observacoes)}</div>`:''}
          ${renderRequirementsBanner(col)}
          ${renderTrainingTable(col.id,regs)}
          <button class="addbtn" data-col="${col.id}">+ Adicionar treinamento para ${escapeHtml(col.nome.split(' ')[0])}</button>
        </div>
      </details>`;
    }).join('');
    htmlOutput+=`</div></details>`;
  }
  list.innerHTML=htmlOutput||`<div class="no-results">Nenhum colaborador encontrado.</div>`;

  // Event delegation for sector toggles
  list.querySelectorAll('.sector-group').forEach(el=>{el.addEventListener('toggle',()=>{AppState.ui.sectorOpenState[el.dataset.sec]=el.open;});});
  list.querySelectorAll('.colcard').forEach(el=>{el.addEventListener('toggle',()=>{AppState.ui.colOpenState[el.id.replace('card-','')]=el.open;});});
  list.querySelectorAll('.addbtn').forEach(btn=>{btn.addEventListener('click',()=>{openAddTreinoModal(btn.dataset.col);});});
  list.querySelectorAll('[data-renovar]').forEach(btn=>{btn.addEventListener('click',()=>{openRenovarModal(btn.dataset.col,btn.dataset.renovar);});});
  list.querySelectorAll('[data-remover]').forEach(btn=>{btn.addEventListener('click',()=>{
    askConfirm('Remover este treinamento do colaborador?',()=>{
      const catRem=catalogoById(btn.dataset.remover); const colRem=colaboradorById(btn.dataset.col);
      if(catRem&&colRem)logAction('remover_treino',catRem.nome+' de '+firstTwoWords(colRem.nome));
      delete AppState.data.registros[btn.dataset.col][btn.dataset.remover];
      saveState(); render(); toast('Treinamento removido.','success');
    });
  });});
  list.querySelectorAll('.btn-del-colab').forEach(btn=>{btn.addEventListener('click',()=>{
    askConfirm('ATENÇÃO: Tem certeza que deseja EXCLUIR este colaborador e todo o seu histórico de treinamentos? Isso não pode ser desfeito.',()=>{
      const id=btn.dataset.delcol; const colDel=colaboradorById(id);
      if(colDel)logAction('excluir_colab',firstTwoWords(colDel.nome));
      if(!AppState.data.deletedCols)AppState.data.deletedCols=[];
      if(!AppState.data.deletedCols.includes(id))AppState.data.deletedCols.push(id);
      AppState.data.colaboradores=AppState.data.colaboradores.filter(c=>c.id!==id);
      delete AppState.data.registros[id];
      if(AppState.data.requisitos?.colaboradores)delete AppState.data.requisitos.colaboradores[id];
      delete AppState.ui.colOpenState[id];
      saveState(); render(); toast('Colaborador excluído.','success');
    });
  });});
  list.querySelectorAll('.btn-edit-colab').forEach(btn=>{btn.addEventListener('click',()=>{openEditCollaborator(btn.dataset.edit);});});
  list.querySelectorAll('.btn-req-colab').forEach(btn=>{btn.addEventListener('click',()=>{openRequirementsModal('colaborador',btn.dataset.req);});});
  list.querySelectorAll('.btn-transfer-colab').forEach(btn=>{btn.addEventListener('click',()=>{openTransferModal(btn.dataset.transfer);});});
  // Sector requirements button
  list.querySelectorAll('.btn-sector-req').forEach(btn=>{btn.addEventListener('click',(e)=>{e.stopPropagation();openRequirementsModal('sector',btn.dataset.sector);});});
}

function jumpToColaborador(colId, sectorName) {
  const secEl=document.getElementById('sec-'+slugifyForDom(sectorName));
  if(secEl)secEl.open=true;
  AppState.ui.sectorOpenState[sectorName]=true;
  const el=document.getElementById('card-'+colId);
  if(!el)return;
  el.open=true; AppState.ui.colOpenState[colId]=true;
  setTimeout(()=>{el.scrollIntoView({behavior:'smooth',block:'center'});el.classList.remove('highlight-flash');void el.offsetWidth;el.classList.add('highlight-flash');},80);
}


// ============================================================
// ACTION FEED
// ============================================================

function getCurrentUserName() {
  try { const s=sessionStorage.getItem('treinamentos_session'); if(s){const u=JSON.parse(s);return u.nome||('M-'+(u.matricula||'?'));} } catch(e){}
  // Fallback: pega do AuthService (login via Supabase)
  if(typeof AuthService!=='undefined' && AuthService.currentUser) {
    return AuthService.currentUser.nome || ('M-'+(AuthService.currentUser.matricula||'?'));
  }
  return 'Sistema';
}

// Busca o nome real do colaborador pela matrícula
function getRealNameByMatricula(mat) {
  if(typeof AppState!=='undefined' && AppState.data && AppState.data.colaboradores) {
    const col = AppState.data.colaboradores.find(c => c.matricula === mat);
    if(col) return col.nome;
  }
  return null;
}

// Salva dados do usuário no sessionStorage
function saveUserSession(matricula) {
  const realName = getRealNameByMatricula(matricula);
  const nome = realName || (typeof AuthService!=='undefined' && AuthService.currentUser ? AuthService.currentUser.nome : 'M-'+matricula);
  sessionStorage.setItem('treinamentos_session', JSON.stringify({ matricula, nome }));
  // Atualiza o AuthService.currentUser com o nome real
  if(typeof AuthService!=='undefined' && AuthService.currentUser && realName) {
    AuthService.currentUser.nome = realName;
  }
}
function firstName(nome) { return String(nome||'').trim().split(/\s+/)[0]||nome; }
function firstTwoWords(nome) { const parts=String(nome||'').trim().split(/\s+/); return parts.slice(0,2).join(' ')||nome; }

const TYPE_LABELS = {
  ignorar: 'ignorou o vencimento de',
  adicionar_treino: 'adicionou',
  renovar: 'renovou',
  remover_treino: 'removeu',
  adicionar_colab: 'adicionou o colaborador(a)',
  excluir_colab: 'excluiu o colaborador(a)',
  transferir: 'transferiu',
  editar_colab: 'editou o colaborador(a)'
};

function logAction(type, details) {
  if(!AppState.data.actionLog)AppState.data.actionLog=[];
  const entry = {user:getCurrentUserName(), type, details, ts:Date.now()};
  AppState.data.actionLog.push(entry);
  if(AppState.data.actionLog.length>100)AppState.data.actionLog=AppState.data.actionLog.slice(-100);
  // Mostra toast de 10 segundos
  showActionToast(entry);
  // Atualiza o badge do chat
  updateChatBadge();
}

function showActionToast(entry) {
  const container = document.getElementById('af-toast-container');
  if(!container) return;
  const label = TYPE_LABELS[entry.type] || entry.type;
  const time = new Date(entry.ts);
  const hh = String(time.getHours()).padStart(2,'0');
  const mm = String(time.getMinutes()).padStart(2,'0');
  const el = document.createElement('div');
  el.className = 'af-toast';
  el.innerHTML = `<span class="af-toast-user">${escapeHtml(firstName(entry.user))}</span> <span class="af-toast-action">${label}</span> <span class="af-toast-target">${escapeHtml(entry.details)}</span><span class="af-toast-time">${hh}:${mm}</span>`;
  container.appendChild(el);
  // Remove depois de 10 segundos
  setTimeout(() => {
    el.classList.add('removing');
    setTimeout(() => el.remove(), 300);
  }, 10000);
}

function renderActionFeed() {
  const body = document.getElementById('af-chat-body');
  if(!body) return;
  const log = (AppState.data.actionLog||[]).slice(-50);
  if(!log.length) return;
  // Agrupa por data
  let lastDate = '';
  let html = '';
  for(const e of log) {
    const d = new Date(e.ts);
    const dateStr = d.toLocaleDateString('pt-BR');
    const hh = String(d.getHours()).padStart(2,'0');
    const mm = String(d.getMinutes()).padStart(2,'0');
    if(dateStr !== lastDate) {
      html += `<div style="font-size:11px;color:var(--muted);text-align:center;padding:6px 0 2px;">${dateStr}</div>`;
      lastDate = dateStr;
    }
    const label = TYPE_LABELS[e.type] || e.type;
    html += `<div class="af-chat-entry"><span class="af-chat-user">${escapeHtml(firstName(e.user))}</span> <span class="af-chat-action">${label}</span> <span class="af-chat-target">${escapeHtml(e.details)}</span><span class="af-chat-date">${hh}:${mm}</span></div>`;
  }
  body.innerHTML = html;
  body.scrollTop = body.scrollHeight;
}

function toggleActionChat() {
  const chat = document.getElementById('action-feed-chat');
  if(!chat) return;
  const isOpen = chat.classList.toggle('open');
  if(isOpen) {
    renderActionFeed();
    // Reseta o badge
    AppState.ui.unreadActions = 0;
    updateChatBadge();
  }
}

function updateChatBadge() {
  const badge = document.getElementById('fab-chat-badge');
  if(!badge) return;
  const chat = document.getElementById('action-feed-chat');
  const isOpen = chat && chat.classList.contains('open');
  if(isOpen) {
    badge.style.display = 'none';
    return;
  }
  if(!AppState.ui.unreadActions) AppState.ui.unreadActions = 0;
  AppState.ui.unreadActions++;
  if(AppState.ui.unreadActions > 0) {
    badge.style.display = 'flex';
    badge.textContent = AppState.ui.unreadActions > 99 ? '99+' : AppState.ui.unreadActions;
  } else {
    badge.style.display = 'none';
  }
}


// ============================================================
// DASHBOARD — modal com gráficos (Canvas API)
// ============================================================

function openDashboard() {
  renderDashboardCharts();
  openModal('modal-dashboard');
}

function getDashboardData() {
  let ok=0, vencendo=0, vencido=0;
  const sectors = {};
  for (const col of AppState.data.colaboradores) {
    if (!sectors[col.setor]) sectors[col.setor] = {nome:col.setor, ok:0, vencendo:0, vencido:0, total:0, colCount:0};
    sectors[col.setor].colCount++;
    const regs = AppState.data.registros[col.id] || {};
    for (const tid in regs) {
      const reg = regs[tid];
      if (!reg || !reg.vencimento) continue;
      const dias = diasRestantes(new Date(reg.vencimento+'T00:00:00'));
      if (dias < 0) { vencido++; sectors[col.setor].vencido++; }
      else if (dias <= 60) { vencendo++; sectors[col.setor].vencendo++; }
      else { ok++; sectors[col.setor].ok++; }
    }
  }
  return { ok, vencendo, vencido, total: ok+vencendo+vencido, sectors: Object.values(sectors).sort((a,b)=>a.nome.localeCompare(b.nome)) };
}

function renderDashboardCharts() {
  const d = getDashboardData();

  // --- Summary cards ---
  const sumBox = document.getElementById('dash-summary');
  sumBox.innerHTML = [
    {n:AppState.data.colaboradores.length, l:'Colaboradores', c:'var(--ink)', i:'👥'},
    {n:d.total, l:'Registros', c:'var(--ink)', i:'📋'},
    {n:d.ok, l:'Em dia', c:'var(--green)', i:'✅'},
    {n:d.vencendo, l:'Vencendo', c:'var(--amber)', i:'⚠️'},
    {n:d.vencido, l:'Vencidos', c:'var(--red)', i:'❌'},
    {n:d.total>0?Math.round((d.ok/d.total)*100):0, l:'% Em dia', c:'var(--green)', i:'📊'}
  ].map((s,i)=>`<div class="dash-sum-card" style="animation-delay:${i*0.06}s"><div class="ds-icon">${s.i}</div><div class="ds-num" style="color:${s.c}">${s.n}${s.l==='% Em dia'?'%':''}</div><div class="ds-label">${s.l}</div></div>`).join('');

  // --- Donut chart geral ---
  drawDonut('chart-status', [
    {value:d.ok, color:'#00aa44', label:'Em dia'},
    {value:d.vencendo, color:'#FFB800', label:'Vencendo'},
    {value:d.vencido, color:'#FF0033', label:'Vencidos'}
  ]);

  document.getElementById('legend-status').innerHTML = [
    {color:'#00aa44', label:`Em dia (${d.ok})`},
    {color:'#FFB800', label:`Vencendo (${d.vencendo})`},
    {color:'#FF0033', label:`Vencidos (${d.vencido})`}
  ].map(l=>`<div class="dash-legend-item"><span class="dash-legend-dot" style="background:${l.color}"></span>${l.label}</div>`).join('');

  // --- Bar chart por setor ---
  drawBarChart('chart-sectors', d.sectors);

  // --- Tabela detalhada por setor ---
  const tableBox = document.getElementById('dash-sector-table');
  if (tableBox) {
    let rows = '';
    for (const s of d.sectors) {
      const total = s.ok + s.vencendo + s.vencido;
      const pct = total > 0 ? Math.round((s.ok/total)*100) : 100;
      const barClass = pct >= 80 ? 'good' : pct >= 50 ? 'warn' : 'bad';
      rows += `<tr>
        <td class="dash-sec-name">${escapeHtml(s.nome)}</td>
        <td class="dash-sec-num">${s.colCount}</td>
        <td class="dash-sec-num" style="color:var(--green)">${s.ok}</td>
        <td class="dash-sec-num" style="color:var(--amber)">${s.vencendo}</td>
        <td class="dash-sec-num" style="color:var(--red)">${s.vencido}</td>
        <td class="dash-sec-bar"><div class="dash-bar-wrap"><div class="dash-bar-fill ${barClass}" style="width:${pct}%"></div></div><span class="dash-bar-pct">${pct}%</span></td>
      </tr>`;
    }
    tableBox.innerHTML = `<table class="dash-table">
      <thead><tr><th>Setor</th><th>Colab.</th><th>Em dia</th><th>Vencendo</th><th>Vencidos</th><th>Saúde</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  }

  // --- Top 5 treinamentos mais vencidos ---
  const topBox = document.getElementById('dash-top-vencidos');
  if (topBox) {
    const treinoVencidos = {};
    for (const col of AppState.data.colaboradores) {
      const regs = AppState.data.registros[col.id] || {};
      for (const tid in regs) {
        const reg = regs[tid];
        if (!reg || !reg.vencimento) continue;
        const dias = diasRestantes(new Date(reg.vencimento+'T00:00:00'));
        if (dias < 0) {
          if (!treinoVencidos[tid]) treinoVencidos[tid] = {nome: catalogoById(tid)?.nome || tid, count: 0};
          treinoVencidos[tid].count++;
        }
      }
    }
    const top5 = Object.values(treinoVencidos).sort((a,b)=>b.count-a.count).slice(0,5);
    if (top5.length) {
      const maxCount = top5[0].count;
      topBox.innerHTML = top5.map(t => {
        const pct = Math.round((t.count/maxCount)*100);
        return `<div class="dash-top-item">
          <div class="dash-top-name">${escapeHtml(t.nome)}</div>
          <div class="dash-top-bar"><div class="dash-top-fill" style="width:${pct}%"></div></div>
          <div class="dash-top-count">${t.count}</div>
        </div>`;
      }).join('');
    } else {
      topBox.innerHTML = '<div class="empty-panel">Nenhum treinamento vencido 🎉</div>';
    }
  }
}

// --- Desenha donut (rosca) ---
// --- Polyfill roundRect para navegadores antigos ---
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, radii) {
    const r = Array.isArray(radii) ? radii[0] || 0 : radii || 0;
    this.moveTo(x + r, y);
    this.lineTo(x + w - r, y);
    this.arcTo(x + w, y, x + w, y + r, r);
    this.lineTo(x + w, y + h - r);
    this.arcTo(x + w, y + h, x + w - r, y + h, r);
    this.lineTo(x + r, y + h);
    this.arcTo(x, y + h, x, y + h - r, r);
    this.lineTo(x, y + r);
    this.arcTo(x, y, x + r, y, r);
    this.closePath();
    return this;
  };
}

function drawDonut(canvasId, slices) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const size = 220;
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width = size + 'px';
  canvas.style.height = size + 'px';
  ctx.scale(dpr, dpr);
  const cx = size/2, cy = size/2, r = 90, rInner = 58;
  ctx.clearRect(0, 0, size, size);
  const total = slices.reduce((s,sl)=>s+sl.value, 0) || 1;
  let angle = -Math.PI/2;
  for (const sl of slices) {
    if (sl.value === 0) continue;
    const sliceAngle = (sl.value/total)*Math.PI*2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, angle, angle+sliceAngle);
    ctx.arc(cx, cy, rInner, angle+sliceAngle, angle, true);
    ctx.closePath();
    ctx.fillStyle = sl.color;
    ctx.fill();
    angle += sliceAngle;
  }
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()||'#1a1a1a';
  ctx.font = 'bold 28px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(total, cx, cy-10);
  ctx.font = '12px Inter, sans-serif';
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim()||'#777';
  ctx.fillText('registros', cx, cy+12);
}

// --- Desenha barras horizontais por setor ---
function drawBarChart(canvasId, sectors) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = 380;
  const barH = 24;
  const gap = 8;
  const H = sectors.length * (barH + gap) + 20;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, W, H);
  if (!sectors.length) return;
  const maxVal = Math.max(...sectors.map(s=>s.ok+s.vencendo+s.vencido), 1);
  const barMaxW = W - 140;
  const inkColor = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()||'#1a1a1a';
  const mutedColor = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim()||'#777';
  sectors.forEach((s, i) => {
    const y = 10 + i * (barH + gap);
    const total = s.ok + s.vencendo + s.vencido;
    const w = total > 0 ? (total / maxVal) * barMaxW : 0;
    // Label
    ctx.fillStyle = inkColor;
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const label = s.nome.length > 14 ? s.nome.slice(0,14)+'…' : s.nome;
    ctx.fillText(label, 85, y + barH/2);
    // Stacked bar
    const bx = 92;
    if (total > 0) {
      const okW = (s.ok/total)*w;
      const vencW = (s.vencendo/total)*w;
      const vencidoW = (s.vencido/total)*w;
      // Arredondar pontas
      const radius = 4;
      ctx.fillStyle = '#00aa44';
      ctx.beginPath(); ctx.roundRect(bx, y, okW, barH, [radius,0,0,radius]); ctx.fill();
      ctx.fillStyle = '#FFB800';
      ctx.fillRect(bx+okW, y, vencW, barH);
      ctx.fillStyle = '#FF0033';
      ctx.beginPath(); ctx.roundRect(bx+okW+vencW, y, vencidoW, barH, [0,radius,radius,0]); ctx.fill();
    }
    // Count
    ctx.fillStyle = mutedColor;
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(total, bx+w+8, y+barH/2);
  });
}

function render() {
  renderStats();
  renderPriority();
  renderColaboradores(document.getElementById('search').value);
  renderActionFeed();
  syncToolbarButtons();
}


// ============================================================
// FORM ENTER NAVIGATION
// ============================================================

function setupFormEnterNavigation(container) {
  const inputs=Array.from(container.querySelectorAll('input:not([type="hidden"]):not([readonly]), select, textarea'));
  inputs.forEach((inp,i)=>{
    inp.addEventListener('keydown',(e)=>{
      if(e.key==='Enter'){e.preventDefault();if(i<inputs.length-1)inputs[i+1].focus();else{const btn=container.querySelector('.btn-primary');if(btn)btn.click();}}
    });
  });
}


// ============================================================
// MODAIS E CADASTROS
// ============================================================

function openModal(id) { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }

function getSectorOptions() {
  const fromData=[...new Set(AppState.data.colaboradores.map(c=>c.setor).filter(Boolean))];
  return [...new Set([...SEED_SECTORS,...fromData])].sort((a,b)=>normalizeText(a).localeCompare(normalizeText(b)));
}

function openAddCollaboratorModal() {
  document.getElementById('add-colab-nome').value='';
  document.getElementById('add-colab-mat').value='';
  createAutocomplete('add-colab-setor-wrap',getSectorOptions(),'Geral');
  openModal('modal-colab');
  applyDateMask(document.getElementById('add-colab-adm'));
  initDefaultDate(document.getElementById('add-colab-adm'));
  setupFormEnterNavigation(document.getElementById('modal-colab'));
}

function saveNewColab() {
  const nome=document.getElementById('add-colab-nome').value.trim();
  const mat=document.getElementById('add-colab-mat').value.trim();
  const adm=dmyToYmd(document.getElementById('add-colab-adm').value);
  const setorWrap=document.getElementById('add-colab-setor-wrap');
  const setor=setorWrap?setorWrap.querySelector('input').value:'Geral';
  if(!nome){toast('Digite o nome do colaborador.','error');return;}
  if(!mat){toast('Digite a matrícula do colaborador.','error');return;}
  if(!adm){toast('Selecione a data de admissão.','error');return;}
  if(!setor){toast('Selecione o setor.','error');return;}
  if(AppState.data.colaboradores.some(c=>c.matricula===mat)){toast('Já existe um colaborador com essa matrícula.','error');return;}
  const novoId='c_'+normalizeText(nome).toLowerCase().replace(/\s+/g,'_');
  if(AppState.data.colaboradores.some(c=>normalizeText(c.nome)===normalizeText(nome))){toast('Já existe um colaborador com esse nome.','error');return;}
  AppState.data.colaboradores.push({id:novoId,nome,setor,matricula:mat,admissao:adm,observacoes:''});
  logAction('adicionar_colab',firstTwoWords(nome));
  saveState(); closeModal('modal-colab'); markCollaboratorAsNew(novoId); render(); updateNewBadge();
  toast('Colaborador cadastrado!','success');
}

function openEditCollaborator(colId) {
  const col=colaboradorById(colId); if(!col)return;
  AppState.ui.editColabId=colId;
  document.getElementById('edit-colab-nome').value=col.nome||'';
  document.getElementById('edit-colab-mat').value=col.matricula||'';
  document.getElementById('edit-colab-adm').value=ymdToDmy(col.admissao)||'';
  createAutocomplete('edit-colab-setor-wrap',getSectorOptions(),col.setor||'');
  document.getElementById('edit-colab-observacoes').value=col.observacoes||'';
  openModal('modal-edit-colab');
  applyDateMask(document.getElementById('edit-colab-adm'));
  if(!col.admissao) initDefaultDate(document.getElementById('edit-colab-adm'));
  setupFormEnterNavigation(document.getElementById('modal-edit-colab'));
}

function saveEditColab() {
  const col=colaboradorById(AppState.ui.editColabId); if(!col)return;
  const nome=document.getElementById('edit-colab-nome').value.trim();
  const mat=document.getElementById('edit-colab-mat').value.trim();
  const adm=dmyToYmd(document.getElementById('edit-colab-adm').value);
  const setorWrap=document.getElementById('edit-colab-setor-wrap');
  const setor=setorWrap?setorWrap.querySelector('input').value:col.setor;
  const obs=document.getElementById('edit-colab-observacoes').value.trim();
  if(!nome){toast('Digite o nome do colaborador.','error');return;}
  if(!mat){toast('Digite a matrícula do colaborador.','error');return;}
  if(!adm){toast('Selecione a data de admissão.','error');return;}
  col.nome=nome; col.matricula=mat; col.admissao=adm; col.setor=setor; col.observacoes=obs;
  logAction('editar_colab',firstTwoWords(col.nome));
  saveState(); closeModal('modal-edit-colab'); render();
  toast('Colaborador atualizado!','success');
}

function saveNewTreino() {
  const nome=document.getElementById('add-treino-nome').value.trim();
  const meses=parseInt(document.getElementById('add-treino-meses').value,10);
  if(!nome||isNaN(meses)){toast('Preencha os campos corretamente.','error');return;}
  if(AppState.data.catalogo.some(c=>normalizeText(c.nome)===normalizeText(nome))){toast('Já existe um treinamento com esse nome.','error');return;}
  AppState.data.catalogo.push({id:'t_'+normalizeText(nome).toLowerCase().replace(/\s+/g,'_'),nome,meses});
  saveState(); closeModal('modal-treino'); render();
  toast('Treinamento cadastrado!','success');
}

function openCatalogModal() { renderCatalogoList(); openModal('modal-catalogo'); }

function renderCatalogoList() {
  const box=document.getElementById('catalogo-list');
  box.innerHTML=AppState.data.catalogo.map(cat=>{
    if(cat.niveis){
      const niveisHTML=Object.keys(cat.niveis).map(n=>`<div class="cmeses-row"><label>${n}</label><input type="number" min="1" data-cat="${cat.id}" data-nivel="${n}" value="${cat.niveis[n]}"><span class="unit">meses</span></div>`).join('');
      return `<div class="catalogo-item"><div class="cnome">${escapeHtml(cat.nome)}</div><div class="niveis-row">${niveisHTML}</div></div>`;
    }
    return `<div class="catalogo-item"><div class="cnome">${escapeHtml(cat.nome)}</div><div class="cmeses-row"><label>Validade padrão</label><input type="number" min="1" data-cat="${cat.id}" value="${cat.meses}"><span class="unit">meses</span></div></div>`;
  }).join('');
}

function askConfirm(message, action) {
  document.getElementById('confirm-msg').textContent=message;
  AppState.ui.pendingConfirmAction=action;
  openModal('modal-confirm');
}


// ============================================================
// RENOVAÇÃO
// ============================================================

function openRenovarModal(colId, treinoId) {
  const col=colaboradorById(colId); const cat=catalogoById(treinoId);
  if(!col||!cat)return;
  document.getElementById('renovar-title').textContent=`Renovar: ${cat.nome} — ${col.nome}`;
  document.getElementById('renovar-col-id').value=colId;
  document.getElementById('renovar-treino-id').value=treinoId;
  const sel=document.getElementById('renovar-treino');
  sel.innerHTML=`<option value="${treinoId}" selected>${escapeHtml(cat.nome)}</option>`; sel.disabled=true;
  const regAtual=AppState.data.registros[colId]&&AppState.data.registros[colId][treinoId];
  const nivelAtual=regAtual?regAtual.nivel:null;
  document.getElementById('renovar-extra').innerHTML=extraFieldHTML(cat,nivelAtual,'renovar-nivel');
  document.getElementById('renovar-meses').value=regAtual?regAtual.meses:cat.meses;
  const nivelSel=document.getElementById('renovar-nivel');
  if(nivelSel)nivelSel.addEventListener('change',()=>{if(cat.niveis)document.getElementById('renovar-meses').value=cat.niveis[nivelSel.value];});
  applyDateMask(document.getElementById('renovar-data'));
  initDefaultDate(document.getElementById('renovar-data'));
  openModal('modal-renovar');
  setupFormEnterNavigation(document.getElementById('modal-renovar'));
  setTimeout(()=>document.getElementById('renovar-data').focus(),100);
}

function saveRenovar() {
  const colId=document.getElementById('renovar-col-id').value;
  const treinoId=document.getElementById('renovar-treino-id').value;
  const data=dmyToYmd(document.getElementById('renovar-data').value);
  const meses=Number(document.getElementById('renovar-meses').value);
  let nivel=null; const nivelSel=document.getElementById('renovar-nivel'); if(nivelSel)nivel=nivelSel.value;
  if(!data){toast('Selecione a data de realização.','error');return;}
  if(!meses||meses<1){toast('Informe uma validade válida.','error');return;}
  if(!AppState.data.registros[colId])AppState.data.registros[colId]={};
  const venc=addMonths(data,meses); const vencStr=venc.toISOString().slice(0,10);
  const prev=AppState.data.registros[colId][treinoId];
  const historico=prev&&prev.data?(prev.historico||[]).concat([{data:prev.data,vencimento:prev.vencimento}]):[];
  AppState.data.registros[colId][treinoId]={data,meses,nivel,vencimento:vencStr,historico};
  const catRen=catalogoById(treinoId); const colRen=colaboradorById(colId);
  if(catRen&&colRen)logAction('renovar',catRen.nome+' de '+firstTwoWords(colRen.nome));
  saveState(); closeModal('modal-renovar'); render();
  toast('Treinamento renovado!','success');
}


// ============================================================
// TRANSFERIR SETOR
// ============================================================

function openTransferModal(colId) {
  const col=colaboradorById(colId); if(!col)return;
  document.getElementById('transfer-title').textContent=`Transferir: ${col.nome}`;
  document.getElementById('transfer-col-id').value=colId;
  document.getElementById('transfer-setor-atual').value=col.setor;
  createAutocomplete('transfer-setor-wrap',getSectorOptions(),'');
  openModal('modal-transfer');
  setupFormEnterNavigation(document.getElementById('modal-transfer'));
  setTimeout(()=>{const wrap=document.getElementById('transfer-setor-wrap');if(wrap){const inp=wrap.querySelector('input');if(inp)inp.focus();}},100);
}

function saveTransfer() {
  const colId=document.getElementById('transfer-col-id').value;
  const col=colaboradorById(colId); if(!col)return;
  const setorWrap=document.getElementById('transfer-setor-wrap');
  const newSetor=setorWrap?setorWrap.querySelector('input').value.trim():'';
  if(!newSetor){toast('Selecione o novo setor.','error');return;}
  if(newSetor===col.setor){toast('O colaborador já está neste setor.','error');return;}
  col.setor=newSetor;
  logAction('transferir',firstTwoWords(col.nome)+' para '+newSetor);
  saveState(); closeModal('modal-transfer'); render();
  toast('Colaborador transferido!','success');
}


// ============================================================
// TREINAMENTO EM LOTE
// ============================================================

const batchSelectedCols = new Set();

function openBatchModal() {
  const sel=document.getElementById('batch-treino');
  sel.innerHTML=AppState.data.catalogo.map(c=>`<option value="${c.id}">${escapeHtml(c.nome)}</option>`).join('');
  const firstCat=AppState.data.catalogo[0];
  document.getElementById('batch-meses').value=firstCat?firstCat.meses:12;
  document.getElementById('batch-search').value='';
  batchSelectedCols.clear();
  renderBatchColList('');
  openModal('modal-batch');
  applyDateMask(document.getElementById('batch-data'));
  initDefaultDate(document.getElementById('batch-data'));
  sel.onchange=()=>{const cat=catalogoById(sel.value);document.getElementById('batch-meses').value=cat?cat.meses:12;};
}

function renderBatchColList(filter) {
  const box=document.getElementById('batch-col-list');
  const f=normalizeText(filter||'');
  const cols=AppState.data.colaboradores.filter(c=>!f||normalizeText(c.nome).includes(f)||(c.matricula&&c.matricula.includes(f)));
  const sectors={};
  cols.forEach(c=>{if(!sectors[c.setor])sectors[c.setor]=[];sectors[c.setor].push(c);});
  let html='';
  for(const sec of Object.keys(sectors).sort()){
    html+=`<div class="batch-sec-label">${escapeHtml(sec)} (${sectors[sec].length})</div>`;
    html+=sectors[sec].map(c=>`<label class="batch-col-item"><input type="checkbox" value="${c.id}"${batchSelectedCols.has(c.id)?' checked':''}><span>${escapeHtml(c.nome)}</span><span class="batch-col-mat">${escapeHtml(c.matricula||'')}</span></label>`).join('');
  }
  box.innerHTML=html||'<div class="empty-panel">Nenhum colaborador encontrado.</div>';
  box.querySelectorAll('input[type="checkbox"]').forEach(cb=>{
    cb.addEventListener('change',()=>{if(cb.checked)batchSelectedCols.add(cb.value);else batchSelectedCols.delete(cb.value);});
  });
}

function saveBatch() {
  const treinoId=document.getElementById('batch-treino').value;
  const data=dmyToYmd(document.getElementById('batch-data').value);
  const meses=Number(document.getElementById('batch-meses').value);
  const checked=Array.from(batchSelectedCols);
  if(!data){toast('Selecione a data de realização.','error');return;}
  if(!meses||meses<1){toast('Informe uma validade válida.','error');return;}
  if(!checked.length){toast('Selecione pelo menos um colaborador.','error');return;}
  const cat=catalogoById(treinoId);
  const venc=addMonths(data,meses); const vencStr=venc.toISOString().slice(0,10);
  let count=0;
  for(const colId of checked){
    if(!AppState.data.registros[colId])AppState.data.registros[colId]={};
    const prev=AppState.data.registros[colId][treinoId];
    const historico=prev&&prev.data?(prev.historico||[]).concat([{data:prev.data,vencimento:prev.vencimento}]):[];
    AppState.data.registros[colId][treinoId]={data,meses,nivel:null,vencimento:vencStr,historico};
    count++;
  }
  if(cat)logAction('adicionar_treino',cat.nome+' em lote ('+count+' colaboradores)');
  saveState(); closeModal('modal-batch'); render();
  toast(`Treinamento aplicado em ${count} colaboradores!`,'success');
}


// ============================================================
// VENCIMENTOS IGNORADOS
// ============================================================

function openIgnoredModal() { renderIgnoredList(); openModal('modal-ignored'); }

function renderIgnoredList() {
  const box=document.getElementById('ignored-list');
  const keys=Object.keys(AppState.data.ignoredExpiries);
  if(!keys.length){box.innerHTML=`<div class="empty-ignored">Nenhum vencimento ignorado.</div>`;return;}
  box.innerHTML=keys.map(key=>{
    const [colId,treinoId]=key.split('|');
    const col=colaboradorById(colId); const cat=catalogoById(treinoId);
    if(!col||!cat)return '';
    const reg=AppState.data.registros[colId]&&AppState.data.registros[colId][treinoId];
    const vencTxt=reg?fmt(reg.vencimento):'?';
    return `<div class="ignored-item"><div class="ignored-item-info"><div class="ign-col">${escapeHtml(col.nome)}</div><div class="ign-treino">${escapeHtml(cat.nome)}</div><div class="ign-venc">Vencimento: ${vencTxt}</div></div><button class="btn-unignore" data-unignore="${key}">Re-notificar</button></div>`;
  }).join('');
  box.querySelectorAll('.btn-unignore').forEach(btn=>{
    btn.addEventListener('click',()=>{
      delete AppState.data.ignoredExpiries[btn.dataset.unignore];
      saveState(); renderIgnoredList(); render();
    });
  });
}


// ============================================================
// NOVOS COLABORADORES
// ============================================================

function getNewCollaborators() { return AppState.data.newCols||[]; }
function markCollaboratorAsNew(colId) { if(!AppState.data.newCols)AppState.data.newCols=[]; if(!AppState.data.newCols.includes(colId)){AppState.data.newCols.push(colId);saveState();} }
function unmarkCollaboratorAsNew(colId) { if(!AppState.data.newCols)AppState.data.newCols=[]; AppState.data.newCols=AppState.data.newCols.filter(id=>id!==colId); saveState(); }
function clearNewCollaborators() { AppState.data.newCols=[]; saveState(); }

function openNovosModal() {
  const newIds=getNewCollaborators(); const box=document.getElementById('novos-list');
  if(!newIds.length){box.innerHTML='<div class="empty-panel">Nenhum colaborador novo recentemente.</div>';}
  else{box.innerHTML=newIds.map(id=>{
    const col=colaboradorById(id); if(!col)return '';
    const regs=AppState.data.registros[id]||{}; const treinoCount=Object.keys(regs).length;
    return `<div class="novos-item"><div class="avatar">${initials(col.nome)}</div><div class="novos-info"><div class="nome">${escapeHtml(col.nome)}</div><div class="meta">${escapeHtml(col.setor)} • Mat: ${escapeHtml(col.matricula||'N/A')} • Admissão: ${col.admissao?fmt(col.admissao):'N/A'}</div><div class="meta">${treinoCount} treinamento${treinoCount!==1?'s':''} registrado${treinoCount!==1?'s':''}</div></div><span class="novos-badge">Novo</span><button class="iconbtn" data-unmark="${id}" title="Marcar como lido">✓</button></div>`;
  }).join('')||'<div class="empty-panel">Nenhum colaborador novo.</div>';}
  box.querySelectorAll('[data-unmark]').forEach(btn=>{btn.addEventListener('click',()=>{unmarkCollaboratorAsNew(btn.dataset.unmark);openNovosModal();updateNewBadge();});});
  openModal('modal-novos');
}

function updateNewBadge() {
  const count=getNewCollaborators().length; const btn=document.getElementById('fab-new');
  if(!btn)return;
  btn.style.display=count>0?'flex':'none';
  let badge=btn.querySelector('.fab-badge-count');
  if(count>0){if(!badge){badge=document.createElement('span');badge.className='fab-badge-count';btn.appendChild(badge);}badge.textContent=count;}
  else if(badge)badge.remove();
}


// ============================================================
// THEME
// ============================================================

function initTheme() {
  try {
    const saved=localStorage.getItem('treinamentos_theme');
    if(saved==='dark'){document.body.classList.add('dark-theme');const btn=document.getElementById('theme-toggle');if(btn)btn.textContent='☀️';}
  } catch(e) { console.warn('initTheme error:', e); }
}
function toggleTheme() { document.body.classList.toggle('dark-theme'); const isDark=document.body.classList.contains('dark-theme'); document.getElementById('theme-toggle').textContent=isDark?'☀️':'🌙'; localStorage.setItem('treinamentos_theme',isDark?'dark':'light'); }


// ============================================================
// LOGIN
// ============================================================

async function checkLogin() {
  try {
    const loggedIn = await AuthService.init();
    if(loggedIn){
      document.getElementById('login-screen').classList.add('hidden');
      await initStorageForUser();
      loadState(); render(); updateNewBadge();
      // Salva nome real do colaborador no sessionStorage
      if(AuthService.currentUser) saveUserSession(AuthService.currentUser.matricula);
      return true;
    }
  } catch(e) {
    console.error('checkLogin error:', e);
    // Se deu erro mas o login screen ja foi escondido, mostra de novo
    document.getElementById('login-screen').classList.remove('hidden');
  }
  return false;
}

async function initStorageForUser() {
  // Re-inicializa o storage com o usuario autenticado
  if(typeof supabase !== 'undefined') {
    const newStorage = new SupabaseAdapter();
    // Timeout de 8 segundos — se não conectar, segue com localStorage
    try {
      await Promise.race([
        newStorage._initPromise,
        new Promise((_,rej) => setTimeout(() => rej(new Error('Supabase timeout')), 8000))
      ]);
    } catch(e) {
      console.warn('initStorageForUser timeout/error:', e.message);
    }
    // Atualiza a referencia global mesmo se deu timeout
    storage = newStorage;
  }
}

async function handleLogin() {
  try {
    // Força leitura do valor (necessário pra auto-fill do browser)
    const userInput=document.getElementById('login-user');
    const passInput=document.getElementById('login-pass');
    const mat=userInput.value.trim();
    const pass=passInput.value;
    const errorEl=document.getElementById('login-error');
    const btn=document.getElementById('login-btn');
    if(!mat||!pass){errorEl.textContent='Preencha matrícula e senha.';errorEl.style.display='block';return;}
    btn.disabled=true; btn.textContent='Entrando...';
    const result=await AuthService.login(mat,pass);
    btn.disabled=false; btn.textContent='Entrar';
    if(result.success){
      errorEl.style.display='none';
      await initStorageForUser();
      document.getElementById('login-screen').classList.add('hidden');
      loadState(); render();
      // Salva nome real do colaborador no sessionStorage
      if(AuthService.currentUser) saveUserSession(AuthService.currentUser.matricula);
    }
    else{errorEl.textContent=result.error;errorEl.style.display='block';document.getElementById('login-pass').value='';document.getElementById('login-pass').focus();}
  } catch(e) {
    console.error('handleLogin error:', e);
    const errorEl=document.getElementById('login-error');
    if(errorEl){errorEl.textContent='Erro inesperado. Tente novamente.';errorEl.style.display='block';}
    const btn=document.getElementById('login-btn');
    if(btn){btn.disabled=false; btn.textContent='Entrar';}
  }
}

async function handleCreateAccount() {
  try {
    const mat=document.getElementById('create-mat').value.trim();
    const pass=document.getElementById('create-pass').value;
    const passConfirm=document.getElementById('create-pass-confirm').value;
    const errorEl=document.getElementById('create-error');
    const btn=document.getElementById('create-btn');
    errorEl.style.display='none';
    if(!mat||!pass){errorEl.textContent='Preencha matrícula e senha.';errorEl.style.display='block';return;}
    if(pass!==passConfirm){errorEl.textContent='As senhas não coincidem.';errorEl.style.display='block';return;}
    if(pass.length<6){errorEl.textContent='A senha deve ter pelo menos 6 caracteres.';errorEl.style.display='block';return;}
    btn.disabled=true; btn.textContent='Criando...';
    const result=await AuthService.createAccount(mat,pass);
    btn.disabled=false; btn.textContent='Criar Conta';
    if(result.success){
      await initStorageForUser();
      document.getElementById('login-screen').classList.add('hidden');
      loadState(); render();
      // Salva nome real do colaborador no sessionStorage
      if(AuthService.currentUser) saveUserSession(AuthService.currentUser.matricula);
      toast('Conta criada!','success');
    }
    else{errorEl.textContent=result.error;errorEl.style.display='block';}
  } catch(e) {
    console.error('handleCreateAccount error:', e);
    const errorEl=document.getElementById('create-error');
    if(errorEl){errorEl.textContent='Erro inesperado. Tente novamente.';errorEl.style.display='block';}
    const btn=document.getElementById('create-btn');
    if(btn){btn.disabled=false; btn.textContent='Criar Conta';}
  }
}


// ============================================================
// EXPORT TO EXCEL
// ============================================================




// ============================================================
// BACKUP
// ============================================================

function openBackupModal() { renderBackupList(); openModal('modal-backup'); }

async function renderBackupList() {
  const box=document.getElementById('backup-list');
  box.innerHTML='<div class="empty-backup">Carregando backups...</div>';
  if(!storage.getBackups){box.innerHTML='<div class="empty-backup">Sistema de backup não disponível (servidor offline).</div>';return;}
  const backups=await storage.getBackups();
  if(!backups.length){box.innerHTML='<div class="empty-backup">Nenhum backup encontrado.</div>';return;}
  box.innerHTML=backups.map(b=>{
    let ts=null;
    if(b.timestamp){
      if(typeof b.timestamp.toDate==='function'){ts=b.timestamp.toDate();}
      else if(typeof b.timestamp==='number'){ts=new Date(b.timestamp);}
      else{ts=new Date(b.timestamp);}
    }
    const dateStr=ts?ts.toLocaleDateString('pt-BR')+' '+ts.toLocaleTimeString('pt-BR'):'Data desconhecida';
    const colCount=b.data&&b.data.colaboradores?b.data.colaboradores.length:0;
    const trainCount=b.data&&b.data.registros?Object.values(b.data.registros).reduce((sum,r)=>sum+Object.keys(r).length,0):0;
    return `<div class="backup-item"><div class="backup-item-info"><div class="backup-item-date">${dateStr}</div><div class="backup-item-meta">${colCount} colaboradores • ${trainCount} treinamentos</div></div><button class="btn-restore" data-backup-id="${b.id}">Restaurar</button></div>`;
  }).join('');
  box.querySelectorAll('.btn-restore').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const backup=backups.find(b=>b.id===btn.dataset.backupId);
      if(backup&&backup.data){askConfirm('Restaurar este backup? Os dados atuais serão substituídos.',async()=>{await storage.restoreBackup(backup.data);AppState.data=backup.data;render();closeModal('modal-backup');toast('Backup restaurado!','success');});}
    });
  });
}


// ============================================================
// EVENT LISTENERS (centralizados — sem inline onclick)
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
  // Login
  document.getElementById('login-btn').addEventListener('click', handleLogin);
  document.getElementById('login-pass').addEventListener('keydown', e => { if(e.key==='Enter')handleLogin(); });
  document.getElementById('login-user').addEventListener('keydown', e => { if(e.key==='Enter')document.getElementById('login-pass').focus(); });
  document.getElementById('show-create-account').addEventListener('click', e => { e.preventDefault(); document.getElementById('login-form').style.display='none'; document.getElementById('create-account-form').style.display='block'; });
  document.getElementById('show-login').addEventListener('click', e => { e.preventDefault(); document.getElementById('create-account-form').style.display='none'; document.getElementById('login-form').style.display='block'; });
  document.getElementById('create-btn').addEventListener('click', handleCreateAccount);
  document.getElementById('create-pass-confirm').addEventListener('keydown', e => { if(e.key==='Enter')handleCreateAccount(); });

  // Header actions
  document.getElementById('add-colab-open').addEventListener('click', openAddCollaboratorModal);
  document.getElementById('btn-add-treino').addEventListener('click', () => openModal('modal-treino'));
  document.getElementById('btn-batch').addEventListener('click', openBatchModal);
  document.getElementById('btn-dashboard').addEventListener('click', openDashboard);
  document.getElementById('btn-close-dashboard').addEventListener('click', () => closeModal('modal-dashboard'));
  document.getElementById('btn-backup').addEventListener('click', openBackupModal);
  document.getElementById('btn-logout').addEventListener('click', () => { askConfirm('Deseja realmente sair?', async () => { sessionStorage.removeItem('treinamentos_session'); await AuthService.logout(); location.reload(); }); });
  document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

  // Save buttons
  document.getElementById('btn-save-colab').addEventListener('click', saveNewColab);
  document.getElementById('btn-save-treino').addEventListener('click', saveNewTreino);
  document.getElementById('catalogo-save').addEventListener('click', () => {
    document.querySelectorAll('#catalogo-list input[type="number"]').forEach(inp => {
      const cat=catalogoById(inp.dataset.cat); if(!cat)return;
      const val=Number(inp.value); if(!val||val<1)return;
      if(inp.dataset.nivel){if(!cat.niveis)cat.niveis={};cat.niveis[inp.dataset.nivel]=val;}
      else cat.meses=val;
    });
    saveState(); closeModal('modal-catalogo'); render(); toast('Catálogo atualizado!','success');
  });
  document.getElementById('confirm-yes').addEventListener('click', () => {
    const action=AppState.ui.pendingConfirmAction; AppState.ui.pendingConfirmAction=null;
    closeModal('modal-confirm'); if(action)action();
  });
  document.getElementById('req-save').addEventListener('click', saveRequirementsFromModal);
  document.getElementById('edit-colab-save').addEventListener('click', saveEditColab);
  document.getElementById('renovar-save').addEventListener('click', saveRenovar);
  document.getElementById('add-treino-save').addEventListener('click', saveAddTreino);
  document.getElementById('transfer-save').addEventListener('click', saveTransfer);
  document.getElementById('batch-save').addEventListener('click', saveBatch);

  // Cancel/close buttons
  document.getElementById('btn-cancel-colab').addEventListener('click', () => closeModal('modal-colab'));
  document.getElementById('btn-cancel-treino').addEventListener('click', () => closeModal('modal-treino'));
  document.getElementById('btn-cancel-catalogo').addEventListener('click', () => closeModal('modal-catalogo'));
  document.getElementById('btn-cancel-confirm').addEventListener('click', () => closeModal('modal-confirm'));
  document.getElementById('btn-cancel-renovar').addEventListener('click', () => closeModal('modal-renovar'));
  document.getElementById('btn-cancel-add-treino').addEventListener('click', () => closeModal('modal-add-treino'));
  document.getElementById('btn-cancel-transfer').addEventListener('click', () => closeModal('modal-transfer'));
  document.getElementById('btn-cancel-ignored').addEventListener('click', () => closeModal('modal-ignored'));
  document.getElementById('btn-cancel-novos').addEventListener('click', () => closeModal('modal-novos'));
  document.getElementById('btn-cancel-backup').addEventListener('click', () => closeModal('modal-backup'));
  document.getElementById('btn-cancel-batch').addEventListener('click', () => closeModal('modal-batch'));
  document.getElementById('edit-colab-cancel').addEventListener('click', () => { AppState.ui.editColabId=null; closeModal('modal-edit-colab'); });
  document.getElementById('req-cancel').addEventListener('click', () => { AppState.ui.reqModalState=null; closeModal('modal-requisitos'); });
  document.getElementById('req-filter').addEventListener('input', renderRequirementChecklist);

  // Toolbar
  document.getElementById('btn-expand-all').addEventListener('click', () => {
    for(const sec of [...new Set(AppState.data.colaboradores.map(c=>c.setor))])AppState.ui.sectorOpenState[sec]=true;
    render();
  });
  document.getElementById('btn-collapse-all').addEventListener('click', () => {
    for(const sec of [...new Set(AppState.data.colaboradores.map(c=>c.setor))])AppState.ui.sectorOpenState[sec]=false;
    render();
  });
  document.getElementById('btn-toggle-expired').addEventListener('click', () => {
    AppState.ui.hideExpiredTrainings=!AppState.ui.hideExpiredTrainings;
    syncToolbarButtons(); render();
  });

  // Search
  document.getElementById('search').addEventListener('input', () => {
    const searchVal=document.getElementById('search').value.trim();
    const panel=document.querySelector('.panel');
    if(panel){if(searchVal)panel.classList.add('collapsed');else panel.classList.remove('collapsed');}
    clearTimeout(AppState.ui.searchDebounceTimer);
    AppState.ui.searchDebounceTimer=setTimeout(()=>{
      renderColaboradores(document.getElementById('search').value);
      if(searchVal){const firstCard=document.querySelector('#col-list .colcard');if(firstCard)firstCard.scrollIntoView({behavior:'smooth',block:'start'});}
    },250);
  });

  // Batch search/select
  document.getElementById('batch-search').addEventListener('input', () => renderBatchColList(document.getElementById('batch-search').value));
  document.getElementById('batch-select-all').addEventListener('click', () => { document.querySelectorAll('#batch-col-list input[type="checkbox"]').forEach(cb=>{cb.checked=true;batchSelectedCols.add(cb.value);}); });
  document.getElementById('batch-deselect-all').addEventListener('click', () => { document.querySelectorAll('#batch-col-list input[type="checkbox"]').forEach(cb=>{cb.checked=false;batchSelectedCols.delete(cb.value);}); });

  // FABs
  document.getElementById('fab-chat').addEventListener('click', toggleActionChat);
  document.getElementById('af-chat-close').addEventListener('click', toggleActionChat);
  document.getElementById('fab-new').addEventListener('click', openNovosModal);
  document.getElementById('fab-ignored').addEventListener('click', openIgnoredModal);
  document.getElementById('fab-db').addEventListener('click', openCatalogModal);

  // Click outside modal to close
  document.querySelectorAll('.modal-overlay').forEach(overlay=>{
    overlay.addEventListener('click', e => { if(e.target===overlay)closeModal(overlay.id); });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();document.getElementById('search').focus();document.getElementById('search').select();}
    if(e.key==='Escape'){
      ['modal-colab','modal-edit-colab','modal-treino','modal-catalogo','modal-confirm','modal-requisitos','modal-renovar','modal-transfer','modal-ignored','modal-novos','modal-backup','modal-batch','modal-dashboard'].forEach(id=>{const el=document.getElementById(id);if(el&&el.classList.contains('active'))closeModal(id);});
    }
  });
});


// ============================================================
// INITIALIZATION
// ============================================================

(async function init() {
  try {
    // Verifica login primeiro
    const loggedIn = await checkLogin();
    if(!loggedIn) {
      // Mostra tela de login, esconde o app
      document.getElementById('login-screen').classList.remove('hidden');
    }
  } catch(e) {
    console.error('Init error:', e);
    // Em caso de erro, garante que a tela de login aparece
    document.getElementById('login-screen').classList.remove('hidden');
  }

  // Logo entrance animation
  const el = document.getElementById('logo-entrance');
  if (el) {
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
      el.classList.add('done');
      document.body.style.overflow = '';
    }, 2000);
  }

  initTheme();
})();

// Mark initial new collaborators on first load
if(!localStorage.getItem(storage.key+'_new_cols_initialized')){
  ['c_lucas_daniel_gomes','c_jose_cicero_da_silva','c_mariha_alice_dos_santos_melo'].forEach(id=>{if(colaboradorById(id))markCollaboratorAsNew(id);});
  localStorage.setItem(storage.key+'_new_cols_initialized','1');
  updateNewBadge();
}
