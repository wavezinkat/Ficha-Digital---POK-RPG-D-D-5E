// js/master/pk-transfer.js — Modo Mestre: (1) aba Pokémon no perfil Selvagem  (2) arrastar/transferir Pokémon
/* Camada aditiva (não edita arquivos anteriores; só envolve funções existentes).
   (1) No perfil "Selvagem" a aba Pokémon volta a existir: ela edita a MESMA lista da janela Selvagens
       (o campo pokemons do perfil aponta para MASTER.wild; não é gravado em duplicidade no arquivo).
   (2) Qualquer cartão de Pokémon (aba Pokémon de qualquer perfil, ou janela Selvagens) pode ser arrastado
       até um treinador da gaveta da esquerda — ou até o perfil Selvagem — para transferi-lo. */

/* ---------- (1) perfil Selvagem com seção Pokémon ---------- */
function ptLink() {
  const w = typeof fdWild == 'function' && fdWild(); if (!w || !MASTER) return;
  const d = Object.getOwnPropertyDescriptor(w, 'pokemons'); if (d && d.get) return;
  Object.defineProperty(w, 'pokemons', { get() { return MASTER ? MASTER.wild : [] }, set(v) { if (MASTER && Array.isArray(v)) MASTER.wild = v }, enumerable: false, configurable: true });
}
{ const i = WILDHIDE.indexOf('tab-pokemon'); if (i >= 0) WILDHIDE.splice(i, 1) }
{ const f = switchTo; switchTo = function () { ptLink(); return f.apply(this, arguments) } }
{ const f = masterRender; masterRender = function () { ptLink(); return f.apply(this, arguments) } }
{ const f = enterMaster; enterMaster = function () { const r = f.apply(this, arguments); ptLink(); return r } }
{
  const f = buildDock;
  buildDock = function () {
    const r = f.apply(this, arguments), b = document.body.classList;
    if (b.contains('wildp') && b.contains('master') && !document.querySelector('#dock [data-w="tab-pokemon"]')) {
      const el = document.createElement('button'); el.dataset.w = 'tab-pokemon'; el.title = 'Pokémons selvagens'; el.setAttribute('onclick', "openTab('tab-pokemon')");
      el.innerHTML = '<i class="fas fa-paw"></i><span>Pokémons</span>';
      const c = document.querySelector('#dock [data-w="tab-combat"]'); if (c) c.before(el); else $('dock').prepend(el);
      sync();
    }
    return r;
  };
}
/* no perfil Selvagem a lista é uma só (sem party/PC e sem limite de nível) */
{
  const f = renderPk;
  renderPk = function () {
    if (!(MASTER && charData && charData.isWild)) { const r = f.apply(this, arguments); ptDecorate(); return r }
    const P = $('pk-party'); if (!P) return;
    const a = PKT(); a.forEach(p => { p.loc = 'party' });
    const q = norm($('pk-q') ? $('pk-q').value : ''), ix = a.map((p, i) => [p, i]).filter(([p]) => !q || norm(p.name + ' ' + (p.sp || '')).includes(q));
    P.innerHTML = ix.map(([p, i]) => pkCard(p, i, 0)).join('') || '<p class="note">Nenhum Pokémon selvagem. Use "Adicionar Pokémon" ou o gerador da janela Selvagens.</p>';
    if ($('pk-box')) $('pk-box').innerHTML = '';
    if ($('pk-pc')) $('pk-pc').innerHTML = `Selvagens <b style="color:var(--gold)">${a.length}</b> · mesma lista da janela Selvagens`;
    if ($('pk-bc')) $('pk-bc').textContent = '';
    ptDecorate();
  };
}
{ const f = openPk; openPk = function (i, src) { return f.call(this, i, MASTER && charData && charData.isWild ? 'w' : src) } }

/* ---------- (2) arrastar e transferir ---------- */
let PTD = null;           // arrasto em andamento: {kind:'pk'|'wild', i}
let PTH = { fid: null, tm: 0 };

function ptHeldBack(owner, p) {
  const h = p.held; if (!h) return;
  owner.inventory = owner.inventory || [];
  const ex = owner.inventory.find(v => v.name == h.name && v.cat == h.cat);
  if (ex) ex.qtd = (+ex.qtd || 0) + 1; else owner.inventory.push({ ...h, qtd: 1 });
  p.held = null;
}
/* kind 'pk' = lista do perfil aberto · 'wild' = lista de selvagens; dest = objeto do treinador (ou perfil Selvagem) */
function ptTransfer(kind, i, dest) {
  if (!MASTER || !dest) return false;
  const owner = kind == 'wild' ? fdWild() : charData, list = kind == 'wild' ? MASTER.wild : (charData && charData.pokemons), p = list && list[i];
  if (!p || !owner || dest === owner) return false;
  if ((owner.isWild || dest.isWild) && wildLocked()) { wLockMsg(); return false }
  if (!owner.isWild && COMB.get(owner)) { toast(`Encerre o combate de ${owner.name || 'treinador'} antes de transferir Pokémon dele.`); return false }
  const held = p.held;
  list.splice(i, 1);
  let msg;
  if (dest.isWild) {
    const c = JSON.parse(JSON.stringify(p)); c.held = held || null; ptHeldBack(owner, c); c.wildFrom = 1; c.loc = 'party'; MASTER.wild.unshift(c);
    msg = `${p.name} voltou para a lista de selvagens.`;
  } else {
    const c = fdPlace(p, dest); if (held && !owner.isWild) c.held = held;
    msg = `${p.name} foi para ${dest.name || 'treinador'} (${c.loc == 'party' ? 'party' : 'PC — party cheia'}).`;
  }
  if (typeof PKI != 'undefined' && $('pk') && !$('pk').classList.contains('hide')) closePk();
  if (charData) { try { renderLists() } catch (e) { } }
  masterRender(); masterAuto(); sfx('box'); toast(msg);
  return true;
}
const ptIdx = el => { const m = /openPk\((\d+)/.exec(el.getAttribute('onclick') || ''); return m ? +m[1] : -1 };

/* deixa os cartões arrastáveis e põe o botão "Enviar a…" (só no modo Mestre) */
function ptDecorate() {
  if (!MASTER) return;
  document.querySelectorAll('#pk-party .pc, #pk-box .pc').forEach(c => {
    c.setAttribute('draggable', 'true');
    const pa = c.querySelector('.pa');
    if (pa && !pa.querySelector('.pt-send')) {
      const i = ptIdx(c); if (i < 0) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pt-send'; b.title = 'Enviar a outro treinador (ou arraste o cartão)'; b.innerHTML = '<i class="fas fa-paper-plane"></i>';
      b.setAttribute('onclick', `ptSendDlg('pk',${i})`); pa.prepend(b);
    }
  });
  document.querySelectorAll('#wild-b .pc.wild').forEach(c => c.setAttribute('draggable', 'true'));
}
{ const f = wildRender; wildRender = function () { const r = f.apply(this, arguments); ptDecorate(); return r } }

function ptSource(el) {
  const wc = el.closest && el.closest('#wild-b .pc.wild');
  if (wc) return { kind: 'wild', i: [...wc.parentNode.children].indexOf(wc) };
  const pc = el.closest && el.closest('#pk-party .pc, #pk-box .pc');
  if (pc) { const i = ptIdx(pc); if (i >= 0) return { kind: 'pk', i } }
  return null;
}
const ptClear = () => { document.querySelectorAll('.fd-pk-over').forEach(e => e.classList.remove('fd-pk-over')); document.body.classList.remove('fd-pk-dragging'); clearTimeout(PTH.tm); PTH = { fid: null, tm: 0 } };

document.addEventListener('dragstart', e => {
  if (!MASTER) return;
  const s = e.target && e.target.nodeType == 1 ? ptSource(e.target) : null; if (!s || s.i < 0) return;
  PTD = s;
  try { if (e.dataTransfer) { if (!e.dataTransfer.getData('text/plain')) e.dataTransfer.setData('text/plain', s.kind == 'pk' ? String(s.i) : 'wd:' + s.i); e.dataTransfer.effectAllowed = 'move' } } catch (x) { }
  document.body.classList.add('fd-pk-dragging');
  setTimeout(() => { if (PTD && DR != 'tr') masterDrawer('tr') }, 0);   // abre a gaveta de treinadores para soltar
}, false);
document.addEventListener('dragover', e => {
  if (!PTD) return;
  const t = e.target.closest ? e.target : e.target.parentElement, c = t && t.closest('#drawer .tcard'), h = t && t.closest('#drawer .fdr:not(.open) > .fdh');
  document.querySelectorAll('.fd-pk-over').forEach(x => { if (x !== c) x.classList.remove('fd-pk-over') });
  if (c) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; c.classList.add('fd-pk-over') }
  if (h) {
    const fid = h.parentNode.dataset.f;
    if (PTH.fid !== fid) { clearTimeout(PTH.tm); PTH = { fid, tm: setTimeout(() => { const f = fdGet(fid); PTH = { fid: null, tm: 0 }; if (f && !f.open && PTD) fdTog(fid) }, 650) } }
  } else if (PTH.fid) { clearTimeout(PTH.tm); PTH = { fid: null, tm: 0 } }
}, true);
document.addEventListener('drop', e => {
  if (!PTD) return;
  const t = e.target.closest ? e.target : e.target.parentElement, c = t && t.closest('#drawer .tcard'); if (!c) return;
  e.preventDefault(); e.stopPropagation();
  const s = PTD, d = MASTER.trainers[+c.dataset.ti]; PTD = null; ptClear();
  ptTransfer(s.kind, s.i, d);
}, true);
document.addEventListener('dragend', () => { PTD = null; ptClear() }, true);

/* botão "Enviar a…" (celular não arrasta): escolhe o destino numa lista */
function ptSendDlg(kind, i) {
  if (!MASTER) return;
  const owner = kind == 'wild' ? fdWild() : charData, list = kind == 'wild' ? MASTER.wild : charData.pokemons, p = list[i]; if (!p) return;
  const T = MASTER.trainers, row = (t, extra) => `<button class="irow" onclick="ptSendGo('${kind}',${i},${T.indexOf(t)})"><img class="tav sm" src="${esc(av(t.img, t.name))}" alt=""><span class="m"><b>${esc(t.name || 'Sem nome')}</b><small>${t.isWild ? `${MASTER.wild.length} selvagem(ns)` : `Nv ${t.level || 1} · party ${tParty(t).length}/${getMaxMain(+t.level || 1)}`}${extra || ''}</small></span></button>`;
  const groups = (MASTER.folders || []).map(f => [f, fdMembers(f.id)]).filter(g => g[1].length), loose = fdMembers('');
  const w = fdWild();
  $('pkd').innerHTML = `<div class="wc" style="width:min(460px,94vw);max-height:80vh"><div class="steps"><b style="flex:1;color:#fff;padding:6px 8px">Enviar ${esc(p.name)} para...</b><button class="st" style="flex:none" onclick="show('pkd',0)"><i class="fas fa-xmark"></i></button></div><div class="wbody">${w && w !== owner ? row(w) : ''}${groups.map(([f, m]) => `<div class="fd-gh"><i class="fas fa-folder"></i> ${esc(f.name)}</div>${m.filter(t => t !== owner).map(t => row(t)).join('')}`).join('')}${groups.length && loose.length ? '<div class="fd-gh"><i class="fas fa-inbox"></i> Sem pasta</div>' : ''}${loose.filter(t => t !== owner).map(t => row(t)).join('')}</div></div>`;
  show('pkd', 1);
}
function ptSendGo(kind, i, ti) { show('pkd', 0); ptTransfer(kind, i, MASTER.trainers[ti]) }
