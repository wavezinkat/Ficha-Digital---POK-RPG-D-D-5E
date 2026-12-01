// js/master/folders.js — Modo Mestre: pastas de treinadores + entrega de selvagens a pastas/treinadores
/* Camada ADITIVA: não altera nenhum arquivo anterior; só envolve funções já existentes.
   - As pastas ficam em MASTER.folders = [{id,name,open}] e cada treinador guarda a pasta em t.fid.
   - Para entrar no .json/localStorage SEM mexer em masterData(), a lista de pastas é guardada no perfil
     "Selvagem" (sempre presente) em t.mf. Perfis antigos, sem pastas, continuam abrindo normalmente. */

const fdWild = () => MASTER && MASTER.trainers.find(t => t.isWild);
const fdId = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const fdGet = id => (MASTER && MASTER.folders || []).find(f => f.id == id);
const fdName = s => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60);

function fdLoad() {
  if (!MASTER) return;
  const w = fdWild(), src = Array.isArray(w && w.mf) ? w.mf : [];
  MASTER.folders = src.filter(f => f && f.id && f.name).map(f => ({ id: String(f.id).replace(/[^a-z0-9]/gi, ''), name: fdName(f.name), open: f.open !== false }));
}
function fdSave() { const w = fdWild(); if (w && MASTER) w.mf = MASTER.folders; masterAuto(); }

/* ---- operações (usadas pela tela e pelo assistente) ---- */
function fdCreate(name) {
  name = fdName(name);
  if (!name) throw new Error('Dê um nome à pasta.');
  MASTER.folders = MASTER.folders || [];
  const dup = MASTER.folders.find(f => norm(f.name) == norm(name));
  if (dup) return { folder: dup, created: false };
  const f = { id: fdId(), name, open: true };
  MASTER.folders.push(f); fdSave();
  return { folder: f, created: true };
}
function fdRename(id, name) {
  const f = fdGet(id); name = fdName(name);
  if (!f) throw new Error('Pasta não encontrada.');
  if (!name) throw new Error('Dê um nome à pasta.');
  f.name = name; fdSave(); return f;
}
/* tira a pasta; os treinadores dela voltam para "Sem pasta" (a tela e o Mark apagam os perfis por fdTrashDo) */
function fdRemove(id) {
  const f = fdGet(id); if (!f) throw new Error('Pasta não encontrada.');
  let n = 0;
  MASTER.trainers.forEach(t => { if (t.fid == id) { delete t.fid; n++ } });
  MASTER.folders = MASTER.folders.filter(x => x.id != id); fdSave();
  return n;
}
function fdAssign(t, fid) { if (t.isWild) return; if (fid && fdGet(fid)) t.fid = fid; else delete t.fid }
const fdMembers = id => MASTER.trainers.filter(t => !t.isWild && (id ? t.fid == id : !t.fid || !fdGet(t.fid)));

/* ---- entrega de Pokémon a treinadores (mesma regra do wildGive original) ---- */
function fdNormLoc(t) {
  const a = t.pokemons = t.pokemons || [];
  if (a.every(p => p.loc)) return;
  let n = a.filter(p => p.loc == 'party').length;
  const mx = getMaxMain(+t.level || 1);
  a.filter(p => !p.loc).forEach(p => { if (n < mx) { p.loc = 'party'; n++ } else p.loc = 'box' });
}
function fdPlace(p, t) {
  fdNormLoc(t);
  const c = JSON.parse(JSON.stringify(p));
  delete c.wildFrom; c.held = p.held ? JSON.parse(JSON.stringify(p.held)) : null;
  c.loc = t.pokemons.filter(q => q.loc == 'party').length < getMaxMain(+t.level || 1) ? 'party' : 'box';
  t.pokemons.push(c);
  return c;
}
/* entrega uma lista de Pokémon (objetos) a uma lista de treinadores em rodízio. Retorna [{p,t,loc}] */
function fdDistribute(pokes, trainers) {
  const out = pokes.map((p, n) => { const t = trainers[n % trainers.length], c = fdPlace(p, t); return { p: c, t, loc: c.loc } });
  trainers.forEach(t => { if (charData === t) renderLists() });
  return out;
}
function fdGiveWild(idxs, trainers) {
  const list = idxs.map(i => MASTER.wild[i]).filter(Boolean), res = fdDistribute(list, trainers);
  MASTER.wild = MASTER.wild.filter(p => !list.includes(p));
  if (typeof PKSRC != 'undefined' && PKSRC == 'w') closePk();
  masterRender(); masterAuto(); sfx('ok');
  return res;
}
const fdSummary = res => { const m = {}; res.forEach(r => { const k = r.t.name || 'treinador'; (m[k] = m[k] || []).push(r.p.name + (r.loc == 'box' ? ' (PC)' : '')) }); return Object.entries(m).map(([k, v]) => `${k}: ${v.join(', ')}`).join(' · ') };

/* ---- tela: gaveta de treinadores com pastas ---- */
const fdCard = (t, i) => {
  const W = t.isWild, ps = W ? MASTER.wild.slice(0, 6) : tParty(t);
  return `<div class="tcard ${i == MASTER.active ? 'on' : ''} ${W ? 'wildp' : ''}" data-ti="${i}" ${W ? '' : `draggable="true" ondragstart="fdDrag(event,${i})" ondragend="fdDragEnd()"`} onclick="switchTo(${i})"><img class="tav" src="${esc(av(t.img, t.name))}" alt=""><div class="tinfo"><b>${esc(t.name || 'Sem nome')}</b> ${i == MASTER.active ? '<span class="ub u-seguravel">ativo</span>' : ''}${COMB.get(t) ? '<span class="ub u-reacao">⚔ em combate</span>' : ''}<small>${W ? `Perfil padrão · ${MASTER.wild.length} selvagem(ns) gerado(s) · sem bônus de treinador` : `Nv ${t.level || 1}${t.path ? ' · ' + esc(t.path) : ''}`}</small><div class="tpk">${ps.map(p => `<img class="ps sm" ${pokemonSprite(p)} title="${esc(p.name)} · Nv ${p.lvl}" alt="">`).join('') || `<small>${W ? 'Nenhum selvagem gerado' : 'Party vazia'}</small>`}</div></div>${W ? '' : `<div class="pa" onclick="event.stopPropagation()"><button title="Mover para pasta" onclick="fdMoveDlg(${i})"><i class="fas fa-folder-open"></i></button><button title="Duplicar" onclick="masterDup(${i})"><i class="fas fa-copy"></i></button><button title="Baixar ficha (.json)" onclick="masterExport(${i})"><i class="fas fa-download"></i></button><button class="delete-btn" title="Excluir" onclick="masterDel(${i})"><i class="fas fa-trash"></i></button></div>`}</div>`;
};
function fdHTML() {
  const T = MASTER.trainers, F = MASTER.folders || [], idx = t => T.indexOf(t);
  const zone = id => `ondragover="fdOver(event,this)" ondragleave="this.classList.remove('over')" ondrop="fdDrop(event,'${id}')"`;
  const wild = T.map((t, i) => t.isWild ? fdCard(t, i) : '').join('');
  const folders = F.map(f => {
    const m = fdMembers(f.id);
    return `<div class="fdr ${f.open ? 'open' : ''}" data-f="${f.id}" ${zone(f.id)}><div class="fdh" onclick="fdTog('${f.id}')"><i class="fas fa-chevron-right fd-ch"></i><i class="fas ${f.open ? 'fa-folder-open' : 'fa-folder'} fd-ic"></i><b>${esc(f.name)}</b>${f.open ? `<span class="fd-n">${m.length}</span><span class="fd-b" onclick="event.stopPropagation()"><button title="Entregar selvagens a esta pasta" onclick="fdGiveAllDlg('${f.id}')"><i class="fas fa-hand-holding-heart"></i></button><button title="Renomear pasta" onclick="fdNameDlg('${f.id}')"><i class="fas fa-pen"></i></button><button class="delete-btn" title="Apagar pasta e perfis" onclick="fdDelDlg('${f.id}')"><i class="fas fa-trash"></i></button></span>` : ''}</div>${f.open ? `<div class="fdb">${m.map(t => fdCard(t, idx(t))).join('') || '<p class="note">Pasta vazia. Arraste treinadores para cá.</p>'}</div>` : ''}</div>`;
  }).join('');
  const loose = fdMembers('');
  return `<div class="itb"><button class="btn" onclick="masterAddMenu()"><i class="fas fa-plus"></i> Novo treinador</button><button class="btn alt" onclick="fdNameDlg('')"><i class="fas fa-folder-plus"></i> Nova pasta</button><span class="note">${T.length} perfil(is)</span></div>${wild}${folders}${F.length ? `<div class="fdr fd-loose open" ${zone('')}><div class="fdh static"><i class="fas fa-inbox fd-ic"></i><b>Sem pasta</b><span class="fd-n">${loose.length}</span></div><div class="fdb">${loose.map(t => fdCard(t, idx(t))).join('') || '<p class="note">Arraste aqui para tirar da pasta.</p>'}</div></div>` : loose.map(t => fdCard(t, idx(t))).join('')}${F.length ? '' : '<p class="note">Dica: crie pastas para organizar seus treinadores e arraste os cartões para dentro delas.</p>'}`;
}
/* troca o desenho da aba Treinadores sem tocar no original (trHTML continua existindo) */
{
  const f = masterRender;
  masterRender = function () {
    const r = f.apply(this, arguments);
    if (MASTER && DR == 'tr' && $('dr-b')) { const b = $('dr-b'), t = b.scrollTop; b.innerHTML = fdHTML(); b.scrollTop = t }
    return r;
  };
}
{ const f = enterMaster; enterMaster = function () { const r = f.apply(this, arguments); fdLoad(); masterRender(); return r } }

/* ---- interação ---- */
const fdTog = id => { const f = fdGet(id); if (f) { f.open = !f.open; fdSave(); masterRender() } };
const fdDrag = (e, i) => { e.dataTransfer.setData('text/plain', 'tr:' + i); e.dataTransfer.effectAllowed = 'move'; document.body.classList.add('fd-dragging') };
const fdDragEnd = () => { document.body.classList.remove('fd-dragging'); document.querySelectorAll('.fdr.over').forEach(z => z.classList.remove('over')) };
const fdOver = (e, el) => { e.preventDefault(); el.classList.add('over') };
function fdDrop(e, fid) {
  e.preventDefault(); e.stopPropagation(); fdDragEnd();
  const m = /^tr:(\d+)$/.exec(e.dataTransfer.getData('text/plain') || ''), t = m && MASTER.trainers[+m[1]];
  if (!t || t.isWild) return;
  if ((t.fid || '') == fid) return;
  fdAssign(t, fid); fdSave(); masterRender(); sfx('box');
  toast(fid ? `${t.name || 'Treinador'} movido para a pasta "${fdGet(fid).name}".` : `${t.name || 'Treinador'} saiu da pasta.`);
}
function fdNameDlg(id) {
  const f = id ? fdGet(id) : null;
  $('pkd').innerHTML = `<div class="wc" style="width:min(420px,94vw)"><div class="steps"><b style="flex:1;color:#fff;padding:6px 8px"><i class="fas fa-folder"></i> ${f ? 'Renomear pasta' : 'Nova pasta'}</b><button class="st" style="flex:none" onclick="show('pkd',0)"><i class="fas fa-xmark"></i></button></div><div class="wbody"><input type="text" id="fd-n" maxlength="60" value="${esc(f ? f.name : '')}" placeholder="Nome da pasta (ex.: Ginásio de Pewter)" onkeydown="if(event.key=='Enter')fdNameOk('${id || ''}')"></div><div class="wnav"><button class="btn alt" onclick="show('pkd',0)">Cancelar</button><button class="btn" onclick="fdNameOk('${id || ''}')"><i class="fas fa-check"></i> Salvar</button></div></div>`;
  show('pkd', 1); sfx('open'); setTimeout(() => { const n = $('fd-n'); if (n) { n.focus(); n.select() } }, 50);
}
function fdNameOk(id) {
  try { const n = $('fd-n').value; if (id) fdRename(id, n); else fdCreate(n); show('pkd', 0); masterRender(); sfx('ok') } catch (e) { toast(e.message) }
}
/* ---- apagar com aviso + "Desfazer" por 15 s ---- */
const FD_UNDO_MS = 15000;
let FDW = null;
function fdWarnDlg(title, body, okLabel, fn) {
  FDW = fn;
  $('pkd').innerHTML = `<div class="wc" style="width:min(440px,94vw)"><div class="steps"><b style="flex:1;color:#fff;padding:6px 8px"><i class="fas fa-triangle-exclamation"></i> ${title}</b><button class="st" style="flex:none" onclick="FDW=null;show('pkd',0)"><i class="fas fa-xmark"></i></button></div><div class="wbody fd-warn">${body}</div><div class="wnav"><button class="btn alt" onclick="FDW=null;show('pkd',0)">Cancelar</button><button class="btn fd-danger" onclick="fdWarnOk()"><i class="fas fa-trash"></i> ${okLabel}</button></div></div>`;
  show('pkd', 1); sfx('open');
}
function fdWarnOk() { const f = FDW; FDW = null; show('pkd', 0); if (f) f() }
function fdUndoToast(msg, onUndo) {
  let box = $('fd-undo');
  if (!box) { box = document.createElement('div'); box.id = 'fd-undo'; box.setAttribute('role', 'status'); document.body.append(box) }
  const e = document.createElement('div'); e.className = 'fd-ut';
  const sp = document.createElement('span'); sp.textContent = msg;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'fd-ub'; b.innerHTML = '<i class="fas fa-rotate-left"></i> Desfazer';
  const bar = document.createElement('i'); bar.className = 'fd-bar'; bar.style.animationDuration = FD_UNDO_MS + 'ms';
  e.append(sp, b, bar); box.append(e);
  let done = false; const close = () => { done = true; clearTimeout(tm); e.remove() };
  const tm = setTimeout(close, FD_UNDO_MS);
  b.onclick = () => { if (done) return; close(); onUndo() };
}
/* apaga perfis (e, se informada, a pasta) de uma vez e guarda tudo para desfazer */
function fdTrashDo(trainers, folder) {
  const T = MASTER.trainers, act = T[MASTER.active];
  const rec = { items: trainers.map(t => ({ t, idx: T.indexOf(t) })).sort((a, b) => a.idx - b.idx), folder: folder ? { f: folder, pos: MASTER.folders.indexOf(folder) } : null, wasActive: trainers.includes(act) };
  MASTER.trainers = T.filter(t => !trainers.includes(t));
  if (folder) MASTER.folders = MASTER.folders.filter(f => f !== folder);
  fdSave();
  if (rec.wasActive) switchTo(Math.max(0, Math.min(rec.items[0].idx, MASTER.trainers.length - 1)), 1);
  else { MASTER.active = Math.max(0, MASTER.trainers.indexOf(act)); masterRender() }
  sfx('del');
  fdUndoToast(folder ? `Pasta "${folder.name}"${trainers.length ? ` e ${trainers.length} perfil(is)` : ''} apagada.` : `Perfil "${trainers[0].name || 'Sem nome'}" apagado.`, () => fdTrashUndo(rec));
}
function fdTrashUndo(rec) {
  if (!MASTER) return;
  if (rec.folder && !MASTER.folders.includes(rec.folder.f)) MASTER.folders.splice(Math.min(rec.folder.pos, MASTER.folders.length), 0, rec.folder.f);
  const act = MASTER.trainers[MASTER.active];
  rec.items.forEach(({ t, idx }) => { if (!MASTER.trainers.includes(t)) MASTER.trainers.splice(Math.min(idx, MASTER.trainers.length), 0, t) });
  MASTER.active = Math.max(0, MASTER.trainers.indexOf(act));
  fdSave();
  if (rec.wasActive) switchTo(MASTER.trainers.indexOf(rec.items[0].t), 1); else masterRender();
  sfx('ok'); toast('Restaurado.');
}
function fdDelDlg(id) {
  const f = fdGet(id); if (!f) return;
  const m = fdMembers(id);
  if (m.some(t => COMB.get(t))) return toast('Há treinador desta pasta em combate. Encerre o combate antes de apagar a pasta.');
  const nm = m.slice(0, 12).map(t => `<li>${esc(t.name || 'Sem nome')} <small>(Nv ${t.level || 1}, ${(t.pokemons || []).length} Pokémon)</small></li>`).join('') + (m.length > 12 ? `<li>…e mais ${m.length - 12}</li>` : '');
  fdWarnDlg('Apagar pasta', `<p>A pasta <b>${esc(f.name)}</b> será <b>APAGADA</b>${m.length ? `, junto com os <b>${m.length} perfil(is)</b> dentro dela:` : '.'}</p>${m.length ? `<ul>${nm}</ul>` : ''}<p class="note">Depois de apagar, você terá 15 segundos para desfazer.</p>`, m.length ? 'Apagar pasta e perfis' : 'Apagar pasta', () => { if (MASTER.folders.includes(f)) fdTrashDo(fdMembers(id), f) });
}
/* o botão da lixeira de cada perfil passa a avisar e permitir desfazer (substitui o confirm() antigo) */
masterDel = function (i) {
  const t = MASTER.trainers[i]; if (!t) return;
  if (t.isWild) return toast('O perfil Selvagem é padrão e não pode ser excluído.');
  if (COMB.get(t)) return toast('Encerre o combate deste treinador antes de excluí-lo.');
  fdWarnDlg('Apagar perfil', `<p>O perfil <b>${esc(t.name || 'Sem nome')}</b> (Nv ${t.level || 1}, ${(t.pokemons || []).length} Pokémon) será <b>APAGADO</b>.</p><p class="note">Depois de apagar, você terá 15 segundos para desfazer.</p>`, 'Apagar perfil', () => { if (MASTER.trainers.includes(t) && !COMB.get(t)) fdTrashDo([t], null) });
};
function fdMoveDlg(i) {
  const t = MASTER.trainers[i]; if (!t || t.isWild) return;
  const row = (id, ic, name, cnt) => `<button class="irow ${(t.fid || '') == id ? 'sel' : ''}" onclick="fdMoveTo(${i},'${id}')"><i class="fas ${ic}" style="width:26px;text-align:center"></i><span class="m"><b>${esc(name)}</b>${cnt == null ? '' : `<small>${cnt} treinador(es)</small>`}</span></button>`;
  $('pkd').innerHTML = `<div class="wc" style="width:min(420px,94vw);max-height:80vh"><div class="steps"><b style="flex:1;color:#fff;padding:6px 8px">Mover ${esc(t.name || 'treinador')} para...</b><button class="st" style="flex:none" onclick="show('pkd',0)"><i class="fas fa-xmark"></i></button></div><div class="wbody">${row('', 'fa-inbox', 'Sem pasta')}${(MASTER.folders || []).map(f => row(f.id, 'fa-folder', f.name, fdMembers(f.id).length)).join('')}<button class="lnk" onclick="fdNameDlg('')">+ criar nova pasta</button></div></div>`;
  show('pkd', 1);
}
function fdMoveTo(i, fid) { const t = MASTER.trainers[i]; fdAssign(t, fid); fdSave(); show('pkd', 0); masterRender(); sfx('box'); toast(fid ? `${t.name} movido para "${fdGet(fid).name}".` : `${t.name} saiu da pasta.`) }

/* ---- entregar selvagens: um específico (botão do cartão) ou todos ---- */
const fdTrRow = (t, k, fn) => `<button class="irow" onclick="${fn}"><img class="tav sm" src="${esc(av(t.img, t.name))}" alt=""><span class="m"><b>${esc(t.name || 'Sem nome')}</b><small>Nv ${t.level || 1} · party ${tParty(t).length}/${getMaxMain(+t.level || 1)}</small></span></button>`;
wildGiveDlg = function (i) {
  if (wildLocked()) return wLockMsg();
  const p = MASTER.wild[i]; if (!p) return;
  const T = MASTER.trainers, groups = (MASTER.folders || []).map(f => [f, fdMembers(f.id)]).filter(g => g[1].length), loose = fdMembers('');
  $('pkd').innerHTML = `<div class="wc" style="width:min(460px,94vw);max-height:80vh"><div class="steps"><b style="flex:1;color:#fff;padding:6px 8px">Dar ${esc(p.name)} a...</b><button class="st" style="flex:none" onclick="show('pkd',0)"><i class="fas fa-xmark"></i></button></div><div class="wbody">${groups.map(([f, m]) => `<div class="fd-gh"><i class="fas fa-folder"></i> ${esc(f.name)}<button class="lnk" onclick="fdGiveRandom(${i},'${f.id}')"><i class="fas fa-dice"></i> sortear um da pasta</button></div>${m.map(t => fdTrRow(t, 0, `wildGive(${i},${T.indexOf(t)})`)).join('')}`).join('')}${groups.length && loose.length ? '<div class="fd-gh"><i class="fas fa-inbox"></i> Sem pasta</div>' : ''}${loose.map(t => fdTrRow(t, 0, `wildGive(${i},${T.indexOf(t)})`)).join('') || (groups.length ? '' : '<p class="note">Sem treinadores.</p>')}</div></div>`;
  show('pkd', 1);
};
function fdGiveRandom(i, fid) {
  if (wildLocked()) return wLockMsg();
  const m = fdMembers(fid); if (!m.length) return toast('A pasta está vazia.');
  const t = pick(m), p = MASTER.wild[i]; if (!p) return;
  const res = fdGiveWild([i], [t]); show('pkd', 0);
  toast(`${res[0].p.name} foi dado a ${t.name} (${res[0].loc == 'party' ? 'party' : 'PC — party cheia'}).`);
}
function fdGiveAllDlg(preFid) {
  if (wildLocked()) return wLockMsg();
  if (!MASTER.wild.length) return toast('Não há selvagens na lista.');
  const T = MASTER.trainers, groups = (MASTER.folders || []).map(f => [f, fdMembers(f.id)]).filter(g => g[1].length), loose = fdMembers('');
  $('pkd').innerHTML = `<div class="wc" style="width:min(460px,94vw);max-height:80vh"><div class="steps"><b style="flex:1;color:#fff;padding:6px 8px">Entregar ${MASTER.wild.length} selvagem(ns) a...</b><button class="st" style="flex:none" onclick="show('pkd',0)"><i class="fas fa-xmark"></i></button></div><div class="wbody"><p class="note">Pasta = os Pokémon são distribuídos em rodízio entre os treinadores dela. Treinador = ele recebe todos.</p>${groups.map(([f, m]) => `<button class="irow ${preFid == f.id ? 'sel' : ''}" onclick="fdGiveAllGo('f','${f.id}')"><i class="fas fa-folder" style="width:36px;text-align:center"></i><span class="m"><b>${esc(f.name)}</b><small>distribuir entre ${m.length} treinador(es)</small></span></button>`).join('')}${[...groups.flatMap(g => g[1]), ...loose].map(t => fdTrRow(t, 0, `fdGiveAllGo('t',${T.indexOf(t)})`)).join('') || '<p class="note">Sem treinadores.</p>'}</div></div>`;
  show('pkd', 1);
}
function fdGiveAllGo(kind, ref) {
  if (wildLocked()) return wLockMsg();
  const trs = kind == 'f' ? fdMembers(ref) : [MASTER.trainers[ref]];
  if (!trs.length || !trs[0]) return toast('Nenhum treinador de destino.');
  const res = fdGiveWild(MASTER.wild.map((_, i) => i), trs); show('pkd', 0);
  toast(`${res.length} Pokémon entregue(s). ${fdSummary(res)}`);
}
/* botão "Entregar todos" na janela de selvagens (sem editar wdHTML original) */
{
  const f = wdHTML;
  wdHTML = function () {
    const h = f.apply(this, arguments);
    if (!MASTER || !MASTER.wild.length) return h;
    return h.replace('<div class="pklist wl">', `<div class="itb"><button class="btn alt" ${wildLocked() ? 'disabled' : ''} onclick="fdGiveAllDlg()"><i class="fas fa-hand-holding-heart"></i> Entregar todos a uma pasta/treinador</button></div><div class="pklist wl">`);
  };
}
