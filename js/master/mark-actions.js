// js/master/mark-actions.js — Mark Kvothe: motor de ações do modo Mestre
/* Tudo o que o assistente faz passa por aqui. Não existe nenhuma forma de a IA executar código,
   abrir links ou mexer fora do perfil de mestre: cada "ferramenta" abaixo valida e limita os valores
   (nomes de espécies/golpes/itens são procurados nos catálogos do próprio site, números são limitados,
   textos são cortados e só aparecem na tela escapados). O parser local e a IA geram o MESMO formato de plano:
   [{tool:'create_trainers', args:{...}}, ...]. */
(() => {
  'use strict';
  const MAX = { trainers: 30, pokemon: 40, items: 99, text: 1200 };
  const arr = v => Array.isArray(v) ? v : (v == null || v === '' ? [] : [v]);
  const num = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d };
  const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, '').trim().slice(0, n || 200);
  const fail = m => { throw new Error(m) };
  const plural = (n, s, p) => n + ' ' + (n == 1 ? s : p || (/^Pok[eé]mon$/.test(s) ? s : s + 's'));

  /* ---------- procura nos catálogos do site ---------- */
  function best(list, q, nameOf) {
    q = norm(q).trim(); if (!q) return null;
    const L = list.map(x => [x, norm(nameOf(x))]);
    const ex = L.find(([, n]) => n == q); if (ex) return ex[0];
    const st = L.filter(([, n]) => n.startsWith(q)).sort((a, b) => a[1].length - b[1].length)[0]; if (st) return st[0];
    const inc = L.filter(([, n]) => n.includes(q)).sort((a, b) => a[1].length - b[1].length)[0]; if (inc) return inc[0];
    const rev = L.filter(([, n]) => n.length > 3 && q.includes(n)).sort((a, b) => b[1].length - a[1].length)[0];
    return rev ? rev[0] : null;
  }
  const FORM = /(^|-)mega(-|$)|primal|gmax|gigantamax|eternamax/;
  const mkSpecies = name => {
    const q = norm(name).trim(); if (!q) return null;
    const pool = PKDB.filter(s => !FORM.test(s.i));
    return pool.find(s => s.i == q.replace(/\s+/g, '-')) || best(pool, q, s => s.n) || best(PKDB, q, s => s.n);
  };
  const MVL = Object.keys(PKMV).map(id => ({ id, n: PKMV[id][0] }));
  const mkMove = name => { const q = norm(name).trim(); return MVL.find(m => m.id == q.replace(/\s+/g, '-')) || best(MVL, q, m => m.n) };
  const ABL = Object.keys(PKAB).map(id => ({ id, n: PKAB[id][0] }));
  const mkAbility = name => best(ABL, name, a => a.n);
  const TSYN = { grama: 'grass', planta: 'grass', fogo: 'fire', agua: 'water', eletrico: 'electric', gelo: 'ice', lutador: 'fighting', luta: 'fighting', venenoso: 'poison', veneno: 'poison', terra: 'ground', voador: 'flying', psiquico: 'psychic', inseto: 'bug', pedra: 'rock', fantasma: 'ghost', dragao: 'dragon', sombrio: 'dark', noturno: 'dark', aco: 'steel', fada: 'fairy', normal: 'normal' };
  const mkType = v => { const q = norm(v).trim(); return TSYN[q] || Object.keys(TYP).find(k => k == q) };
  const mkTypes = v => [...new Set(arr(v).map(mkType).filter(Boolean))].slice(0, 2);
  const BSYN = { mar: 'ocean', oceano: 'ocean', montanha: 'mountain', cidade: 'city', neve: 'glacier', gelo: 'glacier', mato: 'forest', gruta: 'cave' };
  const mkBiome = v => { const q = norm(v).trim(); return BSYN[q] || Object.keys(BIO).find(k => k == q || norm(BIO[k]) == q) };
  const mkRegion = v => RGS.find(r => norm(r) == norm(v));
  const mkPath = v => best(TRAINER_PATHS, v, x => x);
  const ISYN = { pocao: 'potion', 'super pocao': 'super potion', 'hiper pocao': 'hyper potion', antidoto: 'antidote', reviver: 'revive', 'max reviver': 'max revive', eter: 'ether', elixir: 'elixir', 'cura total': 'full heal', pokebola: 'pokebola', 'bola ultra': 'ultra ball', 'bola grande': 'great ball', 'super bola': 'great ball', 'ultra bola': 'ultra ball', 'bola mestre': 'master ball' };
  const mkItem = name => {
    const q0 = norm(name).trim(), vars = [q0, q0.replace(/oes$/, 'ao'), q0.replace(/s$/, ''), q0.replace(/es$/, '')];
    for (const q of vars) { const k = ISYN[q] || q; const x = best(ITEMDB, k, i => i.n); if (x) return x }
    return null;
  };
  const ATTR = { for: 'str', str: 'str', forca: 'str', des: 'dex', dex: 'dex', destreza: 'dex', con: 'con', constituicao: 'con', int: 'int', inteligencia: 'int', sab: 'wis', wis: 'wis', sabedoria: 'wis', car: 'cha', cha: 'cha', carisma: 'cha' };
  const mkAttr = v => ATTR[norm(v).trim()] || '';
  const mkNature = v => Object.keys(PKNAT).find(n => norm(n) == norm(v)) || '';

  /* ---------- alvos (treinadores / pastas) ---------- */
  const regulars = () => MASTER.trainers.filter(t => !t.isWild);
  const ACT = /^(ativo|atual|selecionado|este|esse|aberto)$/;
  function folderOf(name, create) {
    const q = norm(name).trim(); if (!q) fail('Faltou o nome da pasta.');
    const F = MASTER.folders || [];
    const f = F.find(x => norm(x.name) == q) || F.find(x => norm(x.name).includes(q)) || F.find(x => q.includes(norm(x.name)) && norm(x.name).length > 2);
    if (f) return f;
    if (create) return fdCreate(name).folder;
    fail(`Não achei a pasta "${txt(name, 60)}".`);
  }
  function targets(a, opt) {
    opt = opt || {};
    const T = regulars(); let out = [];
    if (a.all_trainers) out = out.concat(T);
    if (a.folder) { const f = folderOf(a.folder); out = out.concat(T.filter(t => t.fid == f.id)); if (!out.length) fail(`A pasta "${f.name}" está vazia.`) }
    arr(a.trainers).forEach(n => {
      if (ACT.test(norm(n).trim())) { const t = MASTER.trainers[MASTER.active]; if (t && !t.isWild) return out.push(t); fail('O perfil ativo é o Selvagem; diga o nome do treinador.') }
      const t = best(T, n, x => x.name || ''); if (!t) fail(`Não achei o treinador "${txt(n, 60)}".`); out.push(t);
    });
    out = [...new Set(out)];
    if (!out.length && !opt.optional) fail('Para quem? Diga o nome do treinador, da pasta ou "todos os treinadores".');
    return out;
  }
  const hasTarget = a => a && (a.all_trainers || a.folder || arr(a.trainers).length);
  const names = l => l.map(t => t.name || 'Sem nome').join(', ');

  /* ---------- construção de Pokémon ---------- */
  const NATS = () => Object.keys(PKNAT);
  function movesFor(s, L, wanted) {
    const mv = [], miss = [];
    arr(wanted).forEach(n => { const m = mkMove(n); if (m && !mv.some(x => x.id == m.id)) mv.push({ id: m.id, type: '', dice: '' }); else if (!m) miss.push(txt(n, 40)) });
    return { mv: mv.length ? mv.slice(0, 4) : wildMoves(s, L), miss };
  }
  function buildPk(s, L, o) {
    o = o || {};
    const lv = Math.max(num(L, 1, 20, 1), s.ml), nat = mkNature(o.nature) || pick(NATS());
    const p = newPk(s, lv, { nick: txt(o.nickname, 60), sex: ['M', 'F', '-'].includes(o.sex) ? o.sex : rollSex(s.g), shiny: o.shiny === undefined ? R(100) >= 98 : !!o.shiny, nat });
    const m = movesFor(s, lv, o.moves); p.mv = m.mv;
    let ab = o.ability && mkAbility(o.ability);
    if (ab) { p.ab = ab.id; p.abAny = !s.ab.some(x => x[0] == ab.id) } else { const c = s.ab.length ? pick(s.ab) : null; if (c) { p.ab = c[0]; if (c[1]) p.abAny = true } }
    if (o.notes) p.notes = txt(o.notes, 600);
    pkFix(p); p._miss = m.miss; p._lvAdj = lv != num(L, 1, 20, 1);
    return p;
  }
  const strip = p => { delete p._miss; delete p._lvAdj; return p };
  function pool(f) {
    f = f || {};
    const types = mkTypes(f.types), biomes = arr(f.habitats).map(mkBiome).filter(Boolean), reg = f.region ? mkRegion(f.region) : '';
    const lo = num(f.sr_min, 0, 30, 0), hi = num(f.sr_max, 0, 30, 30), lvMax = num(f.level_max, 1, 20, 20);
    return PKDB.filter(s => (f.official === false || !s.u) && (f.include_forms !== false || !s.nf) && !FORM.test(s.i) && s.sr >= lo && s.sr <= hi && s.ml <= lvMax &&
      (!types.length || s.t.some(t => types.includes(t))) && (!reg || s.rg == reg) && (!biomes.length || s.hb.some(b => biomes.includes(b))));
  }

  /* ---------- Pokémon criados do zero (espécie nova) ---------- */
  const CMUSE = { action: 'a', acao: 'a', bonus: 'b', bonus_action: 'b', reaction: 'r', reacao: 'r' }, CMRNG = { melee: 'm', self: 's', ranged: 'd', varies: 'v' },
    CMDUR = { instant: 'i', '1_round': 'r1', '1_minute': 'm1', '1_minute_concentration': 'm1c', '10_minutes': 'm10' };
  function customMove(d) {
    d = d || {}; const eff = ['damage', 'healing', 'reduction'].includes(d.effect) ? d.effect : '';
    const cm = cmClean({ name: txt(d.name, 60), t: mkType(d.type) || 'normal', desc: txt(d.description, 1500), pw: arr(d.power_attrs).map(mkAttr).filter(Boolean), at: d.attack == 'melee' ? 'm' : d.attack == 'ranged' ? 'r' : '',
      tm: CMUSE[d.use] || 'a', r: CMRNG[d.range] || 'm', rd: d.range_ft, eff, dice: eff ? txt(d.dice, 6) : '', mod: d.add_modifier !== false, flat: d.flat_bonus, pp: d.pp == null ? 10 : d.pp, du: CMDUR[d.duration] || 'i', sv: mkAttr(d.save) });
    if (eff && !cm.dice) fail(`O golpe "${cm.name}" tem efeito mas dados inválidos (use 2d8, 1d10...).`);
    const m = { id: 'cm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: '', dice: '', cm }; cmReg(m); return m;
  }
  function buildCustom(a, L) {
    const name = txt(a.name, 60); if (!name) fail('O Pokémon novo precisa de um nome.');
    const types = mkTypes(a.types), hd = /^d(4|6|8|10|12|20)$/.test(a.hit_die) ? a.hit_die : 'd8', hdn = +hd.slice(1), ab = a.ability_scores || {};
    const at = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map(k => num(ab[k], 1, 30, 10));
    const hp = num(a.hp, 1, 9999, Math.max(1, hdn + mod(at[2]) + (L - 1) * Math.max(1, Math.floor(hdn / 2) + 1 + mod(at[2]))));
    const sk = arr(a.skills).map(k => Object.keys(SKN).find(x => x == norm(k) || norm(SKN[x][0]) == norm(k))).filter(Boolean);
    const sv = arr(a.saves).map(mkAttr).filter(Boolean);
    const spd = Object.entries(a.speeds || {}).map(([k, v]) => [Object.keys(SPN).find(x => x == norm(k) || norm(SPN[x]) == norm(k)), num(v, 0, 999, 0)]).filter(x => x[0] && x[1]);
    const se = Object.entries(a.senses || {}).map(([k, v]) => [Object.keys(SEN).find(x => x == norm(k) || norm(SEN[x]) == norm(k)), num(v, 0, 999, 0)]).filter(x => x[0] && x[1]);
    const p = { sp: '', name: txt(a.nickname, 60) || name, nick: txt(a.nickname, 60), manName: name, lvl: L, lvlMin: 1, img: '', isMain: false, sex: ['M', 'F', '-'].includes(a.sex) ? a.sex : '-', shiny: !!a.shiny, loy: 0, hpMax: hp, hpCur: hp, ac: num(a.ac, 1, 40, 11 + Math.ceil(L / 4)), at, hd,
      sx: { t: types, sk, sv, se, spd, ab: [] }, ab: '', abAny: false, mv: [], tl: [], held: null, st: '', vol: [], asiPend: 0, evoPend: 0, asiSp: [0, 0, 0, 0, 0, 0], notes: txt([a.description, a.notes].filter(Boolean).join('\n'), 2000), nature: mkNature(a.nature), manSpd: txt(a.speed_text, 100) };
    if (a.sprite_from) { const s = mkSpecies(a.sprite_from); if (s) { const id = spriteId(s); if (id) p.img = SPR + spritePath(id, !!a.shiny, false, false) } }
    const miss = [];
    arr(a.existing_moves).forEach(n => { const m = mkMove(n); if (m) p.mv.push({ id: m.id, type: '', dice: '' }); else miss.push(txt(n, 40)) });
    arr(a.custom_moves).forEach(d => p.mv.push(customMove(d)));
    p.mv = p.mv.slice(0, 4);
    if (a.custom_ability && a.custom_ability.name) {
      p.ab = 'cm-ab-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4); p.abCm = { name: txt(a.custom_ability.name, 80), desc: txt(a.custom_ability.description, 800) }; p.abAny = true; PKAB[p.ab] = [p.abCm.name, p.abCm.desc, 0];
    } else if (a.ability) { const x = mkAbility(a.ability); if (x) { p.ab = x.id; p.abAny = true } }
    pkFix(p); p._miss = miss; return p;
  }

  /* ---------- inventário ---------- */
  const fromDb = x => ({ name: x.n, desc: x.d, uso: x.u, price: x.p == null ? null : x.p, priceNote: x.pn || '', cat: x.c });
  function invAdd(t, it, q) {
    t.inventory = t.inventory || [];
    const ex = t.inventory.find(v => v.name == it.name && v.cat == it.cat);
    if (ex) ex.qtd = Math.min(9999, (+ex.qtd || 0) + q); else t.inventory.push({ name: it.name, qtd: q, img: '', desc: it.desc || '', uso: it.uso || '', price: it.price == null ? null : it.price, priceNote: it.priceNote || '', cat: it.cat });
  }
  const CATS = Object.fromEntries(ICATS.map(c => [c.id, c.id]).concat(ICATS.map(c => [norm(c.t), c.id])));
  const mkCat = v => { const q = norm(v).trim(); return CATS[q] || (ICATS.find(c => norm(c.t).includes(q) && q.length > 2) || {}).id || 'custom' };

  /* ---------- gerar treinadores ---------- */
  function genTrainer(L, name, o) {
    o = o || {};
    const w = newW(); w.level = L; w.name = name; w.path = L > 1 ? ((o.path && mkPath(o.path)) || pick(TRAINER_PATHS)) : '';
    const specs = arr(o.specializations).map(s => best(SPECIALIZATIONS, s, x => x)).filter(Boolean);
    for (let i = 0; i < slots(w); i++) { const n = specs[i] || pick(SPECIALIZATIONS), c = G[n].sc || G[n].ac; w.picks.push({ n, c: c ? pick(c) : undefined }) }
    w.cls = shuf(CLS.filter(s => !taken(w, 'cls').has(s))).slice(0, 2);
    if (w.path == 'Versátil' && L >= 2) w.extra = shuf(ALLS.filter(s => !taken(w, 'extra').has(s))).slice(0, 2);
    if (L >= 10) w.save2 = pick(ATTRS.filter(a => a.id != 'car')).id;
    w.method = 'roll'; w.pool = [...Array(6)].map(() => { const d = [R(6), R(6), R(6), R(6)].sort((a, b) => a - b); return d[1] + d[2] + d[3] }).sort((a, b) => b - a);
    const pr = prio(w.path); w.pool.forEach((v, i) => w.as[pr[i]] = i); autoAsi(w); w.hd = Array.from({ length: L - 1 }, () => R(8));
    const t = normChar(build(w));
    if (o.money != null) t.coins = num(o.money, 0, 99999999, t.coins);
    if (o.backstory) t.history = txt(o.backstory, 3000);
    if (o.personality) t.personality = txt(o.personality, 1500);
    return t;
  }
  function uniqueNames(n, list, prefix) {
    const used = new Set(MASTER.trainers.map(t => norm(t.name))), out = [], bag = shuf(NAMES);
    for (let i = 0; i < n; i++) {
      let nm = txt(list[i], 60);
      if (!nm) { nm = prefix ? (n > 1 || used.has(norm(prefix)) ? `${prefix} ${i + 1}` : prefix) : (bag.length ? bag.pop() : 'Treinador ' + (i + 1)) }
      let k = 2, base = nm; while (used.has(norm(nm))) nm = `${base} ${k++}`;
      used.add(norm(nm)); out.push(nm);
    }
    return out;
  }

  /* ---------- as ferramentas ---------- */
  const TG = {
    trainers: { type: 'array', items: { type: 'string' }, description: 'Nomes de treinadores (use "ativo" para o treinador atualmente aberto).' },
    folder: { type: 'string', description: 'Nome de uma pasta: vale para todos os treinadores dentro dela.' },
    all_trainers: { type: 'boolean', description: 'true = todos os treinadores (exceto o perfil Selvagem).' }
  };
  const O = (props, req) => ({ type: 'object', properties: props, required: req || [] });
  const STR = d => ({ type: 'string', description: d }), NUM = d => ({ type: 'number', description: d }), BOOL = d => ({ type: 'boolean', description: d }), LST = (d, it) => ({ type: 'array', items: it || { type: 'string' }, description: d });
  const FILT = { types: LST('Tipos (ex.: fogo, água, fire).'), habitats: LST('Habitats: ' + Object.values(BIO).join(', ')), region: STR('Região: ' + RGS.join(', ')), sr_min: NUM('SR mínimo (0 a 30).'), sr_max: NUM('SR máximo (0 a 30).'), official: BOOL('false inclui fan-made. Padrão true.'), include_forms: BOOL('false exclui formas regionais/alternativas.') };
  const MVDEF = O({ name: STR('Nome do golpe'), type: STR('Tipo'), description: STR('Descrição/regras'), use: { type: 'string', enum: ['action', 'bonus', 'reaction'] }, range: { type: 'string', enum: ['melee', 'self', 'ranged', 'varies'] }, range_ft: NUM('Alcance em pés'), attack: { type: 'string', enum: ['melee', 'ranged'], description: 'Teste de acerto; omita se não usar' }, save: STR('Atributo da resistência do alvo (for/des/con/int/sab/car)'), effect: { type: 'string', enum: ['damage', 'healing', 'reduction'] }, dice: STR('Ex.: 2d8'), flat_bonus: NUM('Bônus fixo'), add_modifier: BOOL('Somar modificador do atributo ao dano'), pp: NUM('PP (0 = sem limite)'), power_attrs: LST('Atributos do golpe (for/des/con/int/sab/car)'), duration: { type: 'string', enum: ['instant', '1_round', '1_minute', '1_minute_concentration', '10_minutes'] } }, ['name']);

  const T = {};
  const def = (name, label, desc, schema, run, danger) => T[name] = { name, label, description: desc, input_schema: schema, run, danger: !!danger };

  def('create_folder', 'Criar pasta', 'Cria uma ou mais pastas para organizar treinadores do mestre.', O({ names: LST('Nomes das pastas.') }, ['names']), a => {
    const n = arr(a.names).map(x => fdCreate(x)); return n.map(r => `Pasta "${r.folder.name}" ${r.created ? 'criada' : 'já existia'}.`).join(' ');
  });
  def('rename_folder', 'Renomear pasta', 'Renomeia uma pasta de treinadores.', O({ folder: STR('Nome atual'), new_name: STR('Novo nome') }, ['folder', 'new_name']), a => {
    const f = folderOf(a.folder), old = f.name; fdRename(f.id, a.new_name); return `Pasta "${old}" agora se chama "${f.name}".`;
  });
  def('delete_folder', 'Apagar pasta e perfis', 'APAGA a pasta e TODOS os treinadores dentro dela (ação destrutiva).', O({ folder: STR('Nome da pasta') }, ['folder']), a => {
    const f = folderOf(a.folder), m = fdMembers(f.id);
    if (m.some(t => COMB.get(t))) fail(`Há treinador da pasta "${f.name}" em combate; encerre o combate antes.`);
    const act = MASTER.trainers[MASTER.active];
    MASTER.trainers = MASTER.trainers.filter(t => !m.includes(t)); MASTER.folders = MASTER.folders.filter(x => x !== f);
    MASTER.active = Math.max(0, MASTER.trainers.indexOf(act)); if (!MASTER.trainers.includes(act)) { MASTER.active = 0; MASTER._refocus = 1 }
    return `Pasta "${f.name}" apagada${m.length ? ` com ${plural(m.length, 'perfil', 'perfis')}: ${names(m)}` : ''}.`;
  }, true);
  def('move_trainers', 'Mover treinadores para pasta', 'Move treinadores para uma pasta (cria a pasta se não existir). to_folder vazio = tirar da pasta.', O({ ...TG, from_folder: STR('Pasta de origem: move todos os treinadores dela'), only_unfiled: BOOL('Move todos os treinadores que estão sem pasta'), to_folder: STR('Pasta de destino ("" = sem pasta)') }, ['to_folder']), a => {
    let list = [];
    if (a.only_unfiled) list = fdMembers('');
    if (a.from_folder) list = list.concat(MASTER.trainers.filter(t => !t.isWild && t.fid == folderOf(a.from_folder).id));
    if (hasTarget(a)) list = list.concat(targets(a));
    list = [...new Set(list)]; if (!list.length) fail('Nenhum treinador para mover.');
    const f = a.to_folder ? folderOf(a.to_folder, true) : null;
    list.forEach(t => fdAssign(t, f ? f.id : '')); fdSave();
    return `${plural(list.length, 'treinador', 'treinadores')} ${f ? `na pasta "${f.name}"` : 'fora de pastas'}: ${names(list)}.`;
  });
  def('create_trainers', 'Criar treinadores', 'Cria um ou vários treinadores/NPCs com ficha completa gerada pelas regras do livro (atributos, perícias, PV, inventário inicial). Pode já colocá-los numa pasta e dar equipe, itens e talentos.', O({
    count: NUM('Quantidade (1 a 30). Padrão 1.'), names: LST('Nomes (um por treinador). Se faltar, são gerados nomes.'), name_prefix: STR('Prefixo para nomes genéricos numerados (ex.: "Capanga" → Capanga 1, Capanga 2).'),
    level: NUM('Nível do treinador (1 a 20).'), level_min: NUM('Nível mínimo, se for sortear'), level_max: NUM('Nível máximo, se for sortear'), path: STR('Caminho: ' + TRAINER_PATHS.join(', ')), specializations: LST('Especializações: ' + SPECIALIZATIONS.join(', ')),
    folder: STR('Pasta onde colocar (criada se não existir).'), money: NUM('Dinheiro (₽).'), backstory: STR('História.'), personality: STR('Personalidade.'),
    team: O({ count: NUM('Pokémon por treinador'), species: LST('Espécies específicas (todas entram na equipe)'), level: NUM('Nível dos Pokémon'), level_min: NUM(''), level_max: NUM(''), ...FILT }),
    items: LST('Itens para cada um', O({ name: STR(''), qty: NUM('') }, ['name'])), talents: LST('Talentos para cada um', O({ name: STR(''), description: STR('') }, ['name']))
  }), a => {
    const n = num(a.count, 1, MAX.trainers, 1), fixed = a.level != null ? num(a.level, 1, 20, 1) : null, lo = num(a.level_min, 1, 20, fixed || 1), hi = Math.max(lo, num(a.level_max, 1, 20, fixed || lo));
    const nm = uniqueNames(n, arr(a.names), a.name_prefix ? txt(a.name_prefix, 40) : ''), f = a.folder ? folderOf(a.folder, true) : null, made = [], warn = [];
    let pk = 0;
    nm.forEach(name => {
      const L = fixed || lo + Math.floor(Math.random() * (hi - lo + 1)), t = genTrainer(L, name, a); if (f) t.fid = f.id;
      arr(a.items).forEach(i => { const x = mkItem(i && i.name); if (x) invAdd(t, fromDb(x), num(i.qty, 1, MAX.items, 1)); else warn.push(`item "${txt(i && i.name, 40)}" não encontrado`) });
      arr(a.talents).forEach(k => { if (k && k.name) { t.talents = t.talents || []; t.talents.push({ name: txt(k.name, 80), desc: txt(k.description, 1500), atk: 0, dmg: 0, type: '' }) } });
      if (a.team) {
        const tm = a.team, species = arr(tm.species).map(s => ({ s: mkSpecies(s), n: s }));
        species.filter(x => !x.s).forEach(x => warn.push(`espécie "${txt(x.n, 40)}" não encontrada`));
        const lvl = () => tm.level != null ? num(tm.level, 1, 20, L) : tm.level_min != null || tm.level_max != null ? num(tm.level_min, 1, 20, 1) + Math.floor(Math.random() * (Math.max(num(tm.level_min, 1, 20, 1), num(tm.level_max, 1, 20, L)) - num(tm.level_min, 1, 20, 1) + 1)) : L;
        let picks = species.filter(x => x.s).map(x => x.s);
        if (!picks.length) {
          const c = num(tm.count, 1, 6, Math.min(3, getMaxMain(L))), pl = pool({ ...tm, sr_max: tm.sr_max != null ? tm.sr_max : MAXSR[L - 1], level_max: Math.max(lvl(), 1) });
          if (!pl.length) warn.push('nenhum Pokémon bate com os filtros da equipe'); else for (let i = 0; i < c; i++) { const fit = pl.filter(x => x.ml <= lvl()); picks.push(pick(fit.length ? fit : pl)) }
        }
        picks.slice(0, 12).forEach(s => { const p = strip(buildPk(s, lvl(), { shiny: false })); fdPlace(p, t); pk++ });
      }
      MASTER.trainers.push(t); made.push(t);
    });
    return `${plural(made.length, 'treinador criado', 'treinadores criados')}${f ? ` na pasta "${f.name}"` : ''}: ${made.map(t => `${t.name} (Nv ${t.level})`).join(', ')}.${pk ? ` ${plural(pk, 'Pokémon')} na(s) equipe(s).` : ''}${warn.length ? ' Avisos: ' + [...new Set(warn)].join('; ') + '.' : ''}`;
  });
  def('create_wild_pokemon', 'Criar Pokémon selvagens', 'Gera Pokémon selvagens (aparecem na janela Selvagens) por filtros ou por espécie. Pode entregá-los direto a treinadores/pastas.', O({
    count: NUM('Quantidade (1 a 40).'), species: LST('Espécies específicas (se informado, ignora os filtros de tipo/habitat).'), level: NUM('Nível fixo.'), level_min: NUM('Nível mínimo'), level_max: NUM('Nível máximo'), ...FILT, shiny: BOOL('Forçar shiny (true) ou proibir (false). Omitido = chance normal de 2%.'),
    held_item: BOOL('true = cada selvagem vem com um item segurado aleatório (Chansey tem 5% de chance de Lucky Egg).'),
    deliver_to: O(TG)
  }), a => {
    const n = num(a.count, 1, MAX.pokemon, 1), fixed = a.level != null ? num(a.level, 1, 20, 1) : null, out = [], warn = [];
    const lo = num(a.level_min, 1, 20, fixed || 1), hi = Math.max(lo, num(a.level_max, 1, 20, fixed || lo));
    const L = () => fixed || lo + Math.floor(Math.random() * (hi - lo + 1));
    const spec = arr(a.species).map(s => ({ s: mkSpecies(s), n: s })); spec.filter(x => !x.s).forEach(x => warn.push(`espécie "${txt(x.n, 40)}" não encontrada`));
    const ok = spec.filter(x => x.s).map(x => x.s);
    if (arr(a.species).length && !ok.length) fail(`Não encontrei a espécie "${txt(arr(a.species)[0], 40)}".`);
    const pl = ok.length ? ok : pool({ ...a, level_max: hi });
    if (!pl.length) fail('Nenhum Pokémon corresponde a esses filtros. Afrouxe tipo, habitat, região ou SR.');
    for (let i = 0; i < n; i++) { const lv = Math.max(L(), 1), fit = pl.filter(x => x.ml <= lv), s = ok.length ? ok[i % ok.length] : pick(fit.length ? fit : pl), p = buildPk(s, lv, { shiny: a.shiny }); const wab = wildAbility(s); if (wab) { p.ab = wab[0]; p.abAny = !!wab[1] } if (a.held_item) { const h = wildHeld(s); if (h) p.held = h } p.wildFrom = 1; out.push(p) }
    if (a.deliver_to && hasTarget(a.deliver_to)) {
      const tr = targets(a.deliver_to), res = fdDistribute(out.map(strip), tr);
      return `${plural(res.length, 'Pokémon selvagem gerado', 'Pokémon selvagens gerados')} e entregue(s): ${fdSummary(res)}.`;
    }
    MASTER.wild.unshift(...out.map(strip));
    return `${plural(out.length, 'Pokémon selvagem gerado', 'Pokémon selvagens gerados')}: ${out.map(p => `${p.name} Nv ${p.lvl}${p.shiny ? ' ✨' : ''}`).join(', ')}.${[...new Set(warn)].length ? ' Avisos: ' + [...new Set(warn)].join('; ') + '.' : ''}`;
  });
  def('add_pokemon', 'Colocar Pokémon no time', 'Coloca Pokémon de uma espécie existente no time (party; vai para o PC se estiver cheia) de treinadores já existentes.', O({
    ...TG, species: STR('Espécie'), count: NUM('Quantidade (1 a 12).'), level: NUM('Nível (1 a 20).'), nickname: STR('Apelido'), shiny: BOOL(''), sex: { type: 'string', enum: ['M', 'F', '-'] }, nature: STR('Natureza'), ability: STR('Habilidade'), moves: LST('Até 4 golpes pelo nome (se omitido, escolhe golpes adequados).'), notes: STR('Anotações')
  }, ['species']), a => {
    const s = mkSpecies(a.species); if (!s) fail(`Não encontrei a espécie "${txt(a.species, 40)}".`);
    const tr = targets(a), c = num(a.count, 1, 12, 1), L = num(a.level, 1, 20, 1), res = [], warn = [];
    tr.forEach(t => { for (let i = 0; i < c; i++) { const p = buildPk(s, L, a); if (p._lvAdj) warn.push(`${s.n} só existe a partir do nível ${s.ml}`); (p._miss || []).forEach(m => warn.push(`golpe "${m}" não encontrado`)); res.push({ p: strip(p), t }) } });
    const placed = res.map(r => { const x = fdPlace(r.p, r.t); return { p: x, t: r.t, loc: x.loc } }); tr.forEach(t => { if (charData === t) renderLists() });
    return `${plural(placed.length, 'Pokémon')} adicionado(s): ${fdSummary(placed)}.${warn.length ? ' Avisos: ' + [...new Set(warn)].join('; ') + '.' : ''}`;
  });
  def('create_custom_pokemon', 'Criar Pokémon novo (espécie própria)', 'Cria um Pokémon inventado, com atributos, golpes e habilidade próprios, e o coloca em treinadores ou na lista de selvagens. Siga a escala de SR do livro (ver instruções do sistema) para PV e CA.', O({
    ...TG, to_wild: BOOL('true = colocar na lista de selvagens em vez de em treinadores.'), name: STR('Nome da espécie/Pokémon'), nickname: STR('Apelido'), types: LST('1 ou 2 tipos'), level: NUM('Nível (1 a 20)'), count: NUM('Cópias (1 a 12)'),
    hp: NUM('PV máximo'), ac: NUM('CA'), hit_die: { type: 'string', enum: ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'] },
    ability_scores: O({ str: NUM(''), dex: NUM(''), con: NUM(''), int: NUM(''), wis: NUM(''), cha: NUM('') }), skills: LST('Perícias proficientes (inglês ou português)'), saves: LST('Salvaguardas proficientes (for/des/con/int/sab/car)'),
    speeds: { type: 'object', description: 'Ex.: {"walking":30,"flying":60} em pés (walking, burrowing, climbing, flying, hover, swimming).' }, senses: { type: 'object', description: 'Ex.: {"darkvision":60}' }, speed_text: STR('Texto livre de velocidade'),
    existing_moves: LST('Golpes que já existem no livro, pelo nome'), custom_moves: LST('Golpes novos inventados', MVDEF), ability: STR('Habilidade existente pelo nome'), custom_ability: O({ name: STR(''), description: STR('') }, ['name']),
    description: STR('Descrição/lore'), sprite_from: STR('Espécie existente cujo sprite usar como aparência (opcional)'), shiny: BOOL(''), sex: { type: 'string', enum: ['M', 'F', '-'] }
  }, ['name']), a => {
    const L = num(a.level, 1, 20, 1), c = num(a.count, 1, 12, 1), made = []; let warn = [];
    for (let i = 0; i < c; i++) { const p = buildCustom(a, L); warn = warn.concat((p._miss || []).map(m => `golpe "${m}" não encontrado`)); made.push(strip(p)) }
    if (a.to_wild || !hasTarget(a)) { if (!a.to_wild && !hasTarget(a)) warn.push('sem destino: foi para a lista de Selvagens'); MASTER.wild.unshift(...made); return `${plural(made.length, 'Pokémon novo')} "${made[0].manName}" Nv ${L} criado(s) e colocado(s) em Selvagens.${warn.length ? ' Avisos: ' + warn.join('; ') + '.' : ''}` }
    const tr = targets(a), placed = []; tr.forEach(t => made.forEach(p => { const x = fdPlace(p, t); placed.push({ p: x, t, loc: x.loc }) }));
    tr.forEach(t => { if (charData === t) renderLists() });
    return `${plural(made.length, 'Pokémon novo')} "${made[0].manName}" Nv ${L} criado(s): ${fdSummary(placed)}.${warn.length ? ' Avisos: ' + warn.join('; ') + '.' : ''}`;
  });
  def('give_items', 'Dar itens do catálogo', 'Coloca itens do catálogo do livro na mochila de treinadores.', O({ ...TG, items: LST('Itens a entregar', O({ name: STR('Nome do item (português ou inglês)'), qty: NUM('Quantidade') }, ['name'])) }, ['items']), a => {
    const tr = targets(a), ok = [], miss = [];
    arr(a.items).forEach(i => { const x = mkItem(i && (i.name || i)); if (!x) return miss.push(txt(i && (i.name || i), 40)); const q = num(i.qty, 1, MAX.items, 1); tr.forEach(t => invAdd(t, fromDb(x), q)); ok.push(`${q}× ${x.n}`) });
    tr.forEach(t => { if (charData === t) renderLists() });
    if (!ok.length) fail(`Não encontrei no catálogo: ${miss.join(', ')}. Se for um item novo, peça para eu criar.`);
    return `${ok.join(', ')} → ${names(tr)}.${miss.length ? ` Não encontrei: ${miss.join(', ')}.` : ''}`;
  });
  def('create_custom_item', 'Criar item novo', 'Cria um item inventado e o coloca na mochila de treinadores.', O({ ...TG, name: STR('Nome'), description: STR('Descrição/efeito'), category: STR('Categoria: ' + ICATS.map(c => c.id + ' (' + c.t + ')').join(', ') + '. Padrão custom.'), price: NUM('Valor em ₽ (omita se sem valor)'), usage: STR('Uso: Ação, Ação bônus, Reação, Ação livre, Segurável'), qty: NUM('Quantidade') }, ['name']), a => {
    const name = txt(a.name, 80); if (!name) fail('O item precisa de um nome.');
    const it = { name, desc: txt(a.description, 1500), uso: txt(a.usage, 60), price: a.price == null || a.price === '' ? null : num(a.price, 0, 99999999, null), priceNote: '', cat: mkCat(a.category || 'custom') }, q = num(a.qty, 1, MAX.items, 1);
    const tr = targets(a); tr.forEach(t => invAdd(t, it, q)); tr.forEach(t => { if (charData === t) renderLists() });
    return `Item "${name}" ×${q} criado e entregue a ${names(tr)}.`;
  });
  def('create_talent', 'Criar talento/habilidade de treinador', 'Adiciona um talento (ou habilidade) escrito pelo mestre à aba Traços de treinadores.', O({ ...TG, name: STR('Nome'), description: STR('Descrição completa'), attack_bonus: NUM('Bônus de ataque no combate'), damage_bonus: NUM('Bônus de dano no combate'), only_type: STR('Vale só para golpes deste tipo (opcional)') }, ['name']), a => {
    const name = txt(a.name, 80); if (!name) fail('O talento precisa de um nome.');
    const tr = targets(a); tr.forEach(t => { t.talents = t.talents || []; t.talents.push({ name, desc: txt(a.description, 3000), atk: num(a.attack_bonus, -20, 20, 0), dmg: num(a.damage_bonus, -50, 50, 0), type: mkType(a.only_type) || '' }) });
    tr.forEach(t => { if (charData === t) renderLists() });
    return `Talento "${name}" adicionado a ${names(tr)}.`;
  });
  def('set_trainer', 'Alterar treinador', 'Altera nome, nível, caminho ou dinheiro de treinadores.', O({ ...TG, name: STR('Novo nome (só com um treinador)'), level: NUM('Novo nível (1 a 20)'), path: STR('Caminho'), set_money: NUM('Define o dinheiro'), add_money: NUM('Soma (ou subtrai, se negativo) ao dinheiro') }), a => {
    const tr = targets(a), ch = [];
    if (a.name && tr.length != 1) fail('Para renomear, indique um único treinador.');
    tr.forEach(t => {
      if (a.name) t.name = txt(a.name, 60);
      if (a.level != null) { t.level = num(a.level, 1, 20, t.level || 1); t.maxcr = MAXSR[t.level - 1] }
      if (a.path) { const p = mkPath(a.path); if (!p) fail(`Caminho "${txt(a.path, 40)}" não existe.`); t.path = p }
      if (a.set_money != null) t.coins = num(a.set_money, 0, 99999999, t.coins || 0);
      if (a.add_money != null) t.coins = Math.max(0, (+t.coins || 0) + num(a.add_money, -99999999, 99999999, 0));
    });
    if (a.name) ch.push('nome'); if (a.level != null) ch.push('nível'); if (a.path) ch.push('caminho'); if (a.set_money != null || a.add_money != null) ch.push('dinheiro');
    if (!ch.length) fail('Nada para alterar.');
    if (tr.includes(charData)) { boot() }
    return `${ch.join(', ')} atualizado(s) em ${names(tr)}.`;
  });
  def('heal', 'Curar Pokémon', 'Restaura PV e remove status de todos os Pokémon de treinadores ou dos selvagens.', O({ ...TG, wild: BOOL('true = curar os selvagens da lista') }), a => {
    let n = 0; const fix = p => { pkFix(p); p.hpCur = maxHp(p); p.st = ''; p.vol = []; n++ };
    if (a.wild) MASTER.wild.forEach(fix);
    if (hasTarget(a)) targets(a).forEach(t => (t.pokemons || []).forEach(fix));
    if (!n) fail('Não havia Pokémon para curar.');
    if (charData && !charData.isWild) renderLists();
    return `${plural(n, 'Pokémon curado', 'Pokémon curados')}.`;
  });
  def('level_up_pokemon', 'Subir nível de Pokémon', 'Sobe o nível de Pokémon de treinadores (rola o dado de vida de cada nível).', O({ ...TG, pokemon: LST('Nomes/apelidos dos Pokémon (vazio = todos do treinador)'), levels: NUM('Quantos níveis (1 a 10). Padrão 1.') }), a => {
    const tr = targets(a), k = num(a.levels, 1, 10, 1), sel = arr(a.pokemon).map(norm); let n = 0;
    tr.forEach(t => (t.pokemons || []).forEach(p => { if (sel.length && !sel.some(q => norm(p.name).includes(q) || norm(p.manName || '').includes(q))) return; pkFix(p); for (let i = 0; i < k && p.lvl < 20; i++) { const hdn = +(p.hd || 'd8').slice(1), g = Math.max(1, R(hdn) + mod(p.at[2])), s = SPX[p.sp]; p.lvl++; p.hpMax += g; p.hpCur += g; if (s && [4, 8, 12, 16, 20].includes(p.lvl) && p.lvl > s.ml) p.asiPend = (p.asiPend || 0) + pkAsi(s) } n++ }));
    if (!n) fail('Nenhum Pokémon encontrado para subir de nível.');
    if (charData && !charData.isWild) renderLists();
    return `${plural(n, 'Pokémon')} subiu(ram) ${plural(k, 'nível', 'níveis')}.`;
  });
  def('deliver_wild', 'Entregar selvagens', 'Entrega Pokémon da lista de Selvagens a treinadores ou pastas (em rodízio). Eles saem da lista.', O({ ...TG, which: LST('Nomes das espécies a entregar (vazio = todos os selvagens)') }), a => {
    if (wildLocked()) fail('Há um combate selvagem em andamento; encerre-o para entregar Pokémon.');
    const tr = targets(a), sel = arr(a.which).map(norm), idx = [];
    MASTER.wild.forEach((p, i) => { if (!sel.length || sel.some(q => norm(p.name).includes(q) || norm(p.manName || '').includes(q))) idx.push(i) });
    if (!idx.length) fail(MASTER.wild.length ? 'Nenhum selvagem corresponde a isso.' : 'Não há selvagens na lista.');
    const res = fdGiveWild(idx, tr); return `${plural(res.length, 'selvagem entregue', 'selvagens entregues')}: ${fdSummary(res)}.`;
  });
  def('delete_trainers', 'Excluir treinadores', 'EXCLUI treinadores (ação destrutiva).', O(TG), a => {
    const tr = targets(a).filter(t => !COMB.get(t)); if (!tr.length) fail('Nada excluído (treinadores em combate não podem ser excluídos).');
    if (MASTER.trainers.filter(t => !tr.includes(t)).length < 1) fail('O mestre precisa manter ao menos um perfil.');
    const act = MASTER.trainers[MASTER.active]; MASTER.trainers = MASTER.trainers.filter(t => !tr.includes(t));
    MASTER.active = Math.max(0, MASTER.trainers.indexOf(act)); if (!MASTER.trainers.includes(act)) { MASTER.active = 0; MASTER._refocus = 1 }
    return `${plural(tr.length, 'treinador excluído', 'treinadores excluídos')}: ${names(tr)}.`;
  }, true);
  def('delete_wild', 'Excluir selvagens', 'EXCLUI Pokémon da lista de Selvagens (ação destrutiva).', O({ which: LST('Espécies a excluir (vazio = todos)') }), a => {
    if (wildLocked()) fail('Há um combate selvagem em andamento.');
    const sel = arr(a.which).map(norm), keep = MASTER.wild.filter(p => sel.length && !sel.some(q => norm(p.name).includes(q))), n = MASTER.wild.length - keep.length;
    if (!n) fail('Nenhum selvagem corresponde.'); MASTER.wild = keep; return `${plural(n, 'selvagem removido', 'selvagens removidos')}.`;
  }, true);

  /* ---------- execução, desfazer ---------- */
  const UNDO = [];
  const snap = () => JSON.stringify({ trainers: MASTER.trainers, wild: MASTER.wild, folders: MASTER.folders || [], active: MASTER.active });
  const inCombat = () => MASTER.trainers.some(t => COMB.get(t));
  function refresh() {
    const t = MASTER.trainers[MASTER.active]; if (!t) MASTER.active = 0;
    fdSave();
    if (MASTER._refocus) { delete MASTER._refocus; switchTo(0, 1) } else if (charData && !charData.isWild) { try { renderLists() } catch (e) { } }
    masterRender(); masterAuto();
  }
  function run(plan, opt) {
    if (!MASTER) return [{ ok: false, msg: 'Entre no modo Mestre primeiro.' }];
    const steps = arr(plan).slice(0, 25), before = snap(), out = [];
    steps.forEach(s => {
      const tool = T[s && s.tool];
      if (!tool) return out.push({ ok: false, label: txt(s && s.tool, 40), msg: 'Ação desconhecida (não permitida).' });
      try { out.push({ ok: true, label: tool.label, msg: tool.run(s.args && typeof s.args == 'object' ? s.args : {}) }) } catch (e) { out.push({ ok: false, label: tool.label, msg: e && e.message ? e.message : 'Falhou.' }) }
    });
    if (out.some(r => r.ok)) { UNDO.push(before); if (UNDO.length > 8) UNDO.shift(); sfx('ok') }
    refresh();
    return out;
  }
  function undo() {
    if (!UNDO.length) return { ok: false, msg: 'Não há nada para desfazer.' };
    if (inCombat()) return { ok: false, msg: 'Há combate em andamento; encerre-o antes de desfazer.' };
    const d = JSON.parse(UNDO.pop());
    MASTER.trainers = d.trainers.map(normChar); MASTER.wild = d.wild; MASTER.folders = d.folders; MASTER.active = Math.min(d.active, MASTER.trainers.length - 1);
    fdSave(); switchTo(MASTER.active, 1); masterRender(); sfx('del');
    return { ok: true, msg: 'Desfeito. Tudo como estava antes da última ordem.' };
  }
  const needsConfirm = plan => arr(plan).some(s => T[s && s.tool] && T[s.tool].danger);
  const brief = v => { const s = typeof v == 'string' ? v : JSON.stringify(v); return s.length > 60 ? s.slice(0, 57) + '…' : s };
  const describe = s => { const t = T[s && s.tool]; if (!t) return 'Ação desconhecida'; const a = s.args || {}; return t.label + ': ' + (Object.entries(a).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}=${brief(v)}`).join(', ') || 'tudo') };
  /* contexto compacto do estado, para a IA (somente dados) */
  function context() {
    const F = MASTER.folders || [];
    return {
      pastas: F.map(f => f.name),
      treinadores: regulars().slice(0, 150).map(t => ({ nome: t.name, nivel: t.level || 1, caminho: t.path || '', pasta: (fdGet(t.fid) || {}).name || '', pokemon: (t.pokemons || []).length })),
      ativo: (MASTER.trainers[MASTER.active] || {}).name || '',
      selvagens: MASTER.wild.slice(0, 40).map(p => `${p.name} Nv ${p.lvl}`),
      opcoes: { tipos: Object.values(TYP), habitats: Object.values(BIO), regioes: RGS, caminhos: TRAINER_PATHS, especializacoes: SPECIALIZATIONS, categorias_item: ICATS.map(c => c.id) }
    };
  }
  window.MarkEngine = Object.freeze({ tools: T, run, undo, canUndo: () => UNDO.length > 0, needsConfirm, describe, context, schemas: () => Object.values(T).map(t => ({ name: t.name, description: t.description, input_schema: t.input_schema })), helpers: { mkSpecies, mkItem, mkType, mkTypes, mkBiome, mkRegion, mkPath, folderOf, arr, num } });
})();
