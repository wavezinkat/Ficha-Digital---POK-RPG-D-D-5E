// js/master/capture.js — Modo Mestre: aba "Captura" (calculadora + animação de Pokébola)
/* Regra (Pokémon 5e):  CD = 10 + SR base (arredondado p/ baixo) + nível + PV atuais ÷ 10 (p/ baixo).
   O Mestre escolhe um Pokémon selvagem criado, uma Pokébola (só visual) e o valor que o treinador rolou.
   Capturou se valor >= CD. Vantagem/desvantagem e bônus de bola são ignorados: conta só o valor digitado. */
XWINS.push(['tab-capture', 'Captura', 'fa-circle-dot']);
SHORT['tab-capture'] = 'Captura';

/* Quantos giros a Pokébola dá quando NÃO captura, conforme quanto faltou para a CD.
   [faltou até, giros]. Acima do último limite a bola quebra direto (0 giros). */
const CAP_SHAKES = [[2, 3], [5, 2], [9, 1]];

document.body.insertAdjacentHTML('beforeend', `<section id="tab-capture" class="win hide"><header class="bar"><b><i class="fas fa-circle-dot"></i> Captura</b><span class="grow"></span><button onclick="closeTab('tab-capture')" title="Fechar"><i class="fas fa-xmark"></i></button></header><div class="wb"><div id="cap-b" class="capw"></div></div></section>`);

const CAP = {p: null, ball: 'Pokébola', val: '', busy: false, caught: new Set(), ready: false, showCD: false};

/* ---------- cálculo ---------- */
const capSR = p => { const s = SPX[p.sp]; return s && isFinite(+s.sr) ? Math.floor(+s.sr) : 0; };
function capCalc(p) {
  const sr = capSR(p), lvl = parseInt(p.lvl) || 1, hp = Math.max(0, parseInt(p.hpCur) || 0), hpPart = Math.floor(hp / 10);
  return {base: 10, sr, lvl, hp, hpPart, cd: 10 + sr + lvl + hpPart};
}
function capShakes(miss) { for (const [lim, n] of CAP_SHAKES) if (miss <= lim) return n; return 0; }

/* ---------- sprites das Pokébolas (img/balls, vindos da PokéAPI) ---------- */
function capBallImg(name, cls = '') {
  const hyper = name == 'Hyper Ball', file = hyper ? 'ultra-ball' : (typeof slug == 'function' ? slug(name) : 'poke-ball');
  return `<img class="cap-bi ${hyper ? 'hyper ' : ''}${cls}" src="img/balls/${file}.png" alt="" draggable="false" onerror="this.onerror=null;this.src='img/balls/poke-ball.png'">`;
}
const capBallNames = () => (typeof ITEMDB != 'undefined' ? ITEMDB.filter(x => x.c == 'ball').map(x => x.n) : ['Pokébola']);

/* ---------- interface ---------- */
const capStatus = p => [p.st, ...(p.vol || [])].filter(Boolean);
function capSkeleton() {
  $('cap-b').innerHTML = `<aside class="cap-side"><h3><i class="fas fa-leaf"></i> Selvagens criados</h3><div id="cap-list" class="cap-list"></div></aside>
<section class="cap-main"><div id="cap-empty" class="cap-empty"></div><div id="cap-play" hidden>
 <div class="cap-top"><div id="cap-stage" class="cap-stage" aria-label="Cena da captura"><div class="cap-floor"></div><img id="cap-mon" class="cap-mon" alt=""><div id="cap-ball" class="cap-ball"></div><div id="cap-flash" class="cap-flash"></div><div id="cap-lights" class="cap-lights" aria-hidden="true"><i></i><i></i><i></i></div><div id="cap-spark" class="cap-spark"></div></div>
 <div class="cap-panel"><div id="cap-info"></div>
  <div class="cap-lbl">Pokébola <small>(só visual)</small> <b id="cap-bn"></b></div><div id="cap-balls" class="cap-balls"></div>
  <div class="cap-row"><label class="cap-lbl" for="cap-val">Valor do treinador</label><input id="cap-val" type="number" inputmode="numeric" placeholder="Ex.: 14" onkeydown="if(event.key=='Enter')capThrow()"><button id="cap-go" class="btn" onclick="capThrow()"><i class="fas fa-circle-dot"></i> Lançar Pokébola</button></div>
  <div id="cap-msg" class="cap-msg" role="status" aria-live="polite"></div><div id="cap-done" class="cap-done" hidden></div></div></div></div></section>`;
  const balls = $('cap-balls');
  balls.innerHTML = capBallNames().map(n => `<button type="button" class="cap-bb" data-ball="${esc(n)}" title="${esc(n)}" aria-label="${esc(n)}">${capBallImg(n)}</button>`).join('');
  balls.onclick = e => { const b = e.target.closest('.cap-bb'); if (b && !CAP.busy) capBall(b.dataset.ball); };
  $('cap-val').oninput = e => { CAP.val = e.target.value; };
  CAP.ready = true;
}
function capBall(name) {
  CAP.ball = name;
  document.querySelectorAll('#cap-balls .cap-bb').forEach(b => b.classList.toggle('on', b.dataset.ball == name));
  $('cap-bn').textContent = name;
  $('cap-ball').innerHTML = capBallImg(name);
}
function capList() {
  const L = $('cap-list');
  if (!MASTER || !MASTER.wild.length) { L.innerHTML = '<p class="note">Nenhum Pokémon selvagem criado. Gere alguns na janela <b>Pokémon Selvagens</b>.</p>'; return; }
  L.innerHTML = MASTER.wild.map((p, i) => {
    const m = maxHp(p), on = p === CAP.p, st = capStatus(p), got = CAP.caught.has(p);
    return `<button type="button" class="cap-card ${on ? 'on' : ''} ${got ? 'got' : ''}" onclick="capSelect(${i})"><img class="ps" ${pokemonSprite(p)} alt=""><span class="cap-cm"><b>${esc(p.name)}${p.shiny ? ' ✨' : ''}</b><small>Nv ${p.lvl} · PV ${p.hpCur}/${m}${got ? ' · ✔ capturado' : ''}</small><span class="cap-hp"><i style="width:${m ? Math.max(0, Math.min(100, p.hpCur / m * 100)) : 0}%;background:${hpCol(p.hpCur, m)}"></i></span>${st.length ? `<span class="cap-st">${st.map(s => `<em>${esc(s)}</em>`).join('')}</span>` : ''}</span></button>`;
  }).join('');
}
function capInfo() {
  const p = CAP.p;
  if (!p) return;
  const c = capCalc(p), m = maxHp(p), st = capStatus(p), s = SPX[p.sp];
  $('cap-info').innerHTML = `<div class="cap-name"><b>${esc(p.name)}${p.shiny ? ' ✨' : ''}</b><small>Nv ${p.lvl}${s ? ' · SR ' + srl(s.sr) : ''}${p.sex == 'M' ? ' · ♂' : p.sex == 'F' ? ' · ♀' : ''}</small></div>
<div class="cap-hpbar"><span>PV ${p.hpCur}/${m}</span><span class="cap-hp"><i style="width:${m ? Math.max(0, Math.min(100, p.hpCur / m * 100)) : 0}%;background:${hpCol(p.hpCur, m)}"></i></span></div>
<div class="cap-state">${st.length ? st.map(x => `<em>${esc(x)}</em>`).join('') : '<small>Sem estado alterado</small>'}</div>
<div class="cap-cd ${CAP.showCD ? 'open' : ''}"><button type="button" class="cap-cdtog" onclick="capToggleCD()" aria-expanded="${CAP.showCD}"><i class="fas fa-${CAP.showCD ? 'eye-slash' : 'eye'}"></i> ${CAP.showCD ? 'Esconder CD' : 'Mostrar CD de captura'}</button>${CAP.showCD ? `<div class="cap-cdbig"><small>CD</small><b>${c.cd}</b></div><div class="cap-cdmath"><span>10</span><span>+ SR <b>${c.sr}</b></span><span>+ Nível <b>${c.lvl}</b></span><span>+ PV÷10 <b>${c.hpPart}</b></span></div>` : ''}</div>`;
}
function capToggleCD() { CAP.showCD = !CAP.showCD; capInfo(); }
function capSelect(i) {
  if (CAP.busy) return;
  const p = MASTER && MASTER.wild[i];
  if (!p) return;
  CAP.p = p;
  CAP.showCD = false;
  capReset();
  capShow();
}
function capShow() {
  const has = !!(MASTER && CAP.p && MASTER.wild.includes(CAP.p));
  if (!has) CAP.p = null;
  $('cap-empty').hidden = has;
  $('cap-play').hidden = !has;
  $('cap-empty').innerHTML = MASTER && MASTER.wild.length ? '<i class="fas fa-circle-dot"></i><p>Escolha um Pokémon selvagem na lista para calcular a captura.</p>' : '<i class="fas fa-leaf"></i><p>Ainda não há Pokémon selvagens. Crie alguns na janela <b>Pokémon Selvagens</b> e volte aqui.</p>';
  if (!has) return;
  const mon = $('cap-mon');
  mon.outerHTML = `<img id="cap-mon" class="cap-mon" ${pokemonSprite(CAP.p)} alt="${esc(CAP.p.name)}">`;
  capBall(CAP.ball);
  capInfo();
}
function capReset() {
  $('cap-done').hidden = true;
  $('cap-done').innerHTML = '';
  $('cap-msg').textContent = '';
  $('cap-msg').className = 'cap-msg';
  const stage = $('cap-stage');
  stage.querySelectorAll('*').forEach(el => el.getAnimations && el.getAnimations().forEach(a => a.cancel()));
  $('cap-ball').classList.remove('caught', 'thrown');
  $('cap-ball').style.transform = '';
  $('cap-lights').querySelectorAll('i').forEach(i => i.classList.remove('on', 'win'));
  $('cap-spark').innerHTML = '';
  $('cap-flash').style.opacity = 0;
}
function capRender() {
  if (!MASTER || !CAP.ready || CAP.busy) return;
  const w = $('tab-capture');
  if (!w || w.classList.contains('hide')) return;
  capList();
  if (CAP.p && !MASTER.wild.includes(CAP.p)) { CAP.p = null; capShow(); }
  else if (CAP.p) capInfo();
}

/* ---------- sons e animação ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const capReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const capAnim = (el, kf, o = {}) => {
  try { return el.animate(kf, {fill: 'forwards', easing: 'ease-in-out', ...o, duration: capReduced() ? Math.min(o.duration || 300, 120) : (o.duration || 300)}).finished.catch(() => {}); }
  catch (e) { return Promise.resolve(); }
};
function capSpark(x, y, color) {
  const box = $('cap-spark');
  for (let i = 0; i < 14; i++) {
    const b = document.createElement('b'), a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 70;
    b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.background = color || (i % 2 ? '#ffd84a' : '#fff6c2');
    box.append(b);
    capAnim(b, [{transform: 'translate(-50%,-50%) scale(1)', opacity: 1}, {transform: `translate(${Math.cos(a) * d - 3}px,${Math.sin(a) * d - 3}px) scale(.2)`, opacity: 0}], {duration: 800 + Math.random() * 400, easing: 'ease-out'}).then(() => b.remove());
  }
}
async function capThrow() {
  if (CAP.busy) return;
  const p = CAP.p;
  if (!p || !MASTER || !MASTER.wild.includes(p)) return toast('Escolha um Pokémon selvagem.');
  const raw = String($('cap-val').value).trim();
  if (raw === '' || !isFinite(+raw)) { $('cap-val').focus(); return toast('Digite o valor que o treinador tirou no teste.'); }
  const value = Math.round(+raw), c = capCalc(p), caught = value >= c.cd, miss = c.cd - value, shakes = caught ? 3 : capShakes(miss);
  CAP.busy = true;
  $('cap-go').disabled = true; $('cap-val').disabled = true;
  document.querySelectorAll('#cap-balls .cap-bb').forEach(b => b.disabled = true);
  capReset();
  const stage = $('cap-stage'), ball = $('cap-ball'), mon = $('cap-mon'), flash = $('cap-flash'), lights = [...$('cap-lights').children], msg = $('cap-msg');
  const W = stage.clientWidth, H = stage.clientHeight, S = ball.offsetWidth || 56;
  const P = (x, y, extra = '') => `translate(${x - S / 2}px,${y - S / 2}px) ${extra}`;
  const sx = W * .13, sy = H * .88, mx = W / 2, my = H * .43, fy = H * .8;
  const monPose = (s, b, o) => ({transform: `translate(-50%,-50%) scale(${s})`, filter: `brightness(${b})`, opacity: o});
  try {
    ball.classList.add('thrown');
    ball.style.transform = P(sx, sy, 'scale(.6)');
    msg.textContent = 'Lançando a Pokébola…';
    await sleep(120);
    sfx('throw');
    await capAnim(ball, [{transform: P(sx, sy, 'scale(.6) rotate(0deg)')}, {transform: P((sx + mx) / 2, my - H * .3, 'scale(.95) rotate(360deg)'), offset: .5}, {transform: P(mx, my, 'scale(1) rotate(720deg)')}], {duration: 720, easing: 'cubic-bezier(.35,.1,.55,1)'});
    /* o Pokémon é sugado */
    sfx('absorb');
    await Promise.all([
      capAnim(flash, [{opacity: 0}, {opacity: .95}, {opacity: 0}], {duration: 460}),
      capAnim(mon, [monPose(1, 1, 1), monPose(.08, 7, 0)], {duration: 460, easing: 'ease-in'})
    ]);
    /* a bola cai e quica */
    const bounce = [{transform: P(mx, my), easing: 'ease-in'}, {transform: P(mx, fy), offset: .38, easing: 'ease-out'}, {transform: P(mx, fy - 40), offset: .58, easing: 'ease-in'}, {transform: P(mx, fy), offset: .76, easing: 'ease-out'}, {transform: P(mx, fy - 14), offset: .89, easing: 'ease-in'}, {transform: P(mx, fy)}];
    capAnim(ball, bounce, {duration: 1000, easing: 'linear'});
    await sleep(380); sfx('thud'); await sleep(380); sfx('thud'); await sleep(260); sfx('thud');
    await sleep(380);
    /* giros */
    for (let i = 0; i < shakes; i++) {
      sfx('tock');
      await capAnim(ball, [{transform: P(mx, fy, 'rotate(0deg)')}, {transform: P(mx - 4, fy, 'rotate(-30deg)')}, {transform: P(mx + 4, fy, 'rotate(28deg)')}, {transform: P(mx - 2, fy, 'rotate(-12deg)')}, {transform: P(mx, fy, 'rotate(0deg)')}], {duration: 760, easing: 'ease-in-out'});
      lights[i].classList.add('on');
      await sleep(i == shakes - 1 ? 420 : 520);
    }
    if (caught) {
      lights.forEach(l => l.classList.add('win'));
      ball.classList.add('caught');
      sfx('catch');
      capAnim(ball, [{transform: P(mx, fy, 'scale(1)')}, {transform: P(mx, fy, 'scale(1.18)')}, {transform: P(mx, fy, 'scale(1)')}], {duration: 420});
      capSpark(mx, fy - 6);
      msg.textContent = '✔ Capturado!';
      msg.className = 'cap-msg ok';
      CAP.caught.add(p);
      await sleep(900);
      capDone(p, value, c);
    } else {
      sfx('escape');
      await Promise.all([
        capAnim(flash, [{opacity: 0}, {opacity: .9}, {opacity: 0}], {duration: 420}),
        capAnim(ball, [{transform: P(mx, fy, 'scale(1)'), opacity: 1}, {transform: P(mx, fy, 'scale(1.5)'), opacity: 0}], {duration: 360}),
        capAnim(mon, [monPose(.08, 7, 0), monPose(1.08, 3, 1), monPose(1, 1, 1)], {duration: 520, easing: 'ease-out'})
      ]);
      const how = shakes == 0 ? 'A Pokébola quebrou na hora! Nem chegou perto.' : shakes == 1 ? 'A Pokébola girou 1 vez e o Pokémon escapou.' : shakes == 2 ? 'A Pokébola girou 2 vezes: quase!' : 'A Pokébola girou 3 vezes e abriu por muito pouco!';
      msg.textContent = how;
      msg.className = 'cap-msg bad';
    }
  } finally {
    CAP.busy = false;
    $('cap-go').disabled = false; $('cap-val').disabled = false;
    document.querySelectorAll('#cap-balls .cap-bb').forEach(b => b.disabled = false);
    capList();
    if (!caught) { ball.classList.remove('thrown'); ball.style.transform = ''; }
  }
}

/* ---------- Pokémon capturado: compartilhar em .json ---------- */
function capExport(p) {
  const o = JSON.parse(JSON.stringify(p));
  delete o.loc; delete o.held; delete o.isMain; delete o.wildFrom;
  if (o.mg) { const b = o.mg.bk; o.at = b.at; o.ac = b.ac; o.sx = b.sx; o.ab = b.ab; if (b.abDesc !== undefined) o.abDesc = b.abDesc; else delete o.abDesc; if (b.abAny !== undefined) o.abAny = b.abAny; else delete o.abAny; delete o.mg; }
  return {format: 'pokerpg-pokemon', version: 1, pokemon: o};
}
function capShare() {
  const p = CAP.p;
  if (!p) return;
  const name = (p.name || 'pokemon').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  /* saveJSON abre a janela "Salvar como" do sistema (Chrome/Edge/Opera); em outros navegadores baixa direto. */
  saveJSON(JSON.stringify(capExport(p), null, 1), `pokemon-${name}.json`).then(ok => { if (ok) { sfx('ok'); toast(`${p.name} exportado! Envie o arquivo para o treinador que o capturou.`); } });
}
function capRemove() {
  const i = MASTER.wild.indexOf(CAP.p);
  if (i < 0) return;
  if (wildLocked()) return wLockMsg();
  const name = CAP.p.name;
  CAP.caught.delete(CAP.p);
  MASTER.wild.splice(i, 1);
  CAP.p = null;
  masterRender(); masterAuto(); sfx('del');
  capList(); capShow();
  toast(`${name} saiu da lista de selvagens.`);
}
function capDone(p, value, c) {
  const m = maxHp(p), el = $('cap-done');
  el.hidden = false;
  el.innerHTML = `<div class="cap-trophy"><img class="ps" ${pokemonSprite(p)} alt=""><div><small>POKÉMON CAPTURADO</small><b>${esc(p.name)}${p.shiny ? ' ✨' : ''}</b><span>Nv ${p.lvl} · PV ${p.hpCur}/${m} · ${esc(CAP.ball)}</span></div></div>
<div class="cap-acts"><button class="btn" onclick="capShare()"><i class="fas fa-share-nodes"></i> Compartilhar (.json)</button><button class="btn alt" onclick="capRemove()" title="Tira da lista de selvagens"><i class="fas fa-trash"></i> Remover</button><button class="btn alt" onclick="capReset();$('cap-val').value='';CAP.val='';capShow()"><i class="fas fa-rotate"></i> Nova</button></div>`;
}

/* ---------- ligação com o resto do modo Mestre ---------- */
{const f = masterRender; masterRender = function () { f.apply(this, arguments); capRender(); }}
{const f = openTab; openTab = function (id) {
  const r = f.apply(this, arguments);
  if (id == 'tab-capture') { if (!CAP.ready) capSkeleton(); capList(); capShow(); }
  return r;
}}
{const f = goHome; goHome = function () { const m = MASTER, r = f.apply(this, arguments); if (m && !MASTER) { $('tab-capture').classList.add('hide'); CAP.p = null; CAP.caught.clear(); } return r; }}
