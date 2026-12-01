// js/master/mark-parser.js — Mark Kvothe: entende ordens em português SEM IA (funciona offline e na Vercel)
/* Transforma uma frase em um plano [{tool,args}] para o MarkEngine. Cobre as tarefas mais comuns;
   o que for complexo demais (ex.: Pokémon novo com golpes inventados) pede a IA conectada. */
(() => {
  'use strict';
  const H = () => MarkEngine.helpers;
  const WORDS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30 };
  const NUMRX = '(\\d+|' + Object.keys(WORDS).join('|') + ')';
  const toNum = s => { s = norm(String(s || '')).trim(); return /^\d+$/.test(s) ? +s : (WORDS[s] || null) };
  const clean = s => String(s || '').replace(/^[\s"'“”‘’«»:,.-]+|[\s"'“”‘’«»,.!?;:-]+$/g, '').trim();
  const list = s => clean(s).split(/\s*,\s*|\s+e\s+/i).map(clean).filter(Boolean);
  const exactSpecies = q => { q = norm(q).trim(); return q && PKDB.find(s => !/mega|primal|gmax/.test(s.i) && (norm(s.n) == q || s.i == q.replace(/\s+/g, '-'))) };
  const ART = /^(?:(?:o|a|os|as|ao|aos|à|às)\s+)?(?:(?:treinador(?:a|es|as)?|npcs?)\s+)?/i;

  /* um "contexto" de frase: n (normalizado) e o (original), com mesmos índices */
  function ctx(o) { o = String(o || ''); const n = norm(o); return { o, n: n.length == o.length ? n : o.toLowerCase() } }
  const g = (c, m, i) => m && m.indices && m.indices[i] ? clean(c.o.slice(m.indices[i][0], m.indices[i][1])) : '';
  const X = (c, src) => { const r = new RegExp(src, 'd').exec(c.n); return r };

  function target(s) {
    s = clean(s); const n = norm(s);
    if (!s) return {};
    let m;
    if ((m = /^(?:todos|todas)\s+(?:os\s+)?(?:treinadores|npcs?)\s+(?:d[aeo]s?|que estao (?:na|em))\s+(?:a\s+)?(?:pasta\s+)?(.+)$/.exec(n))) return { folder: clean(s.slice(s.length - m[1].length)) };
    if (/^(?:todos|todas|todo mundo|geral)(?:\s+(?:os\s+)?(?:treinadores|npcs?|jogadores))?$/.test(n)) return { all_trainers: true };
    if ((m = /^(?:d[aeo]s?\s+|a\s+|na\s+|em\s+|para\s+a\s+)?pasta\s+(.+)$/.exec(n))) return { folder: clean(s.slice(s.length - m[1].length)) };
    const body = s.replace(/^(?:o\s+)?(?:time|equipe|party|pc|mochila|inventario|inventário|bolsa)\s+d[aeo]s?\s+/i, '').replace(ART, '');
    return { trainers: list(body).map(x => x.replace(ART, '')).filter(Boolean) };
  }
  /* tira o "para X" do fim de um texto: devolve [texto sem o destino, destino] */
  function splitDest(c, from) {
    const rx = /\s(?:para|pra|pro|ao|aos|à|às|no time d[aeo]s?|na equipe d[aeo]s?|na party d[aeo]s?|no pc d[aeo]s?|na mochila d[aeo]s?|no inventario d[aeo]s?)\s+(?!.*\s(?:para|pra|pro)\s)(.+)$/d;
    const m = rx.exec(c.n.slice(from || 0)); if (!m) return null;
    const off = from || 0;
    return { head: clean(c.o.slice(off, off + m.index)), dest: clean(c.o.slice(off + m.indices[1][0], off + m.indices[1][1])) };
  }
  const levelOf = c => {
    let m = X(c, '(?:nivel|niveis|nv|lvl|lv)\\.?\\s*(\\d{1,2})(?:\\s*(?:a|ate|ao|-|–)\\s*(?:nivel\\s*)?(\\d{1,2}))?');
    if (!m) m = X(c, '(?:de\\s+)?(?:nivel|nv)\\s+' + NUMRX);
    if (!m) return {};
    const a = toNum(m[1]), b = m[2] ? toNum(m[2]) : null;
    return b && b != a ? { level_min: Math.min(a, b), level_max: Math.max(a, b) } : { level: a };
  };
  const srOf = c => {
    const m = X(c, '\\bsr\\s*(?:de\\s+)?(\\d+(?:[.,]\\d+)?|1/2|1/4|1/8)?\\s*(?:(?:a|ate|-)\\s*(\\d+(?:[.,]\\d+)?|1/2|1/4|1/8))?') ;
    const m2 = X(c, '\\bsr\\s*(?:ate|maximo|max|<=|menor que)\\s*(\\d+(?:[.,]\\d+)?|1/2|1/4|1/8)');
    const v = s => s === '1/2' ? .5 : s === '1/4' ? .25 : s === '1/8' ? .125 : parseFloat(String(s).replace(',', '.'));
    if (m2) return { sr_max: v(m2[1]) };
    if (!m || !m[1]) return {};
    return m[2] ? { sr_min: v(m[1]), sr_max: v(m[2]) } : { sr_max: v(m[1]) };
  };
  const TW = 'fogo|agua|grama|planta|eletrico|gelo|lutador|luta|venenoso|veneno|terra|voador|psiquico|inseto|pedra|fantasma|dragao|sombrio|noturno|aco|fada|normal';
  const typesOf = c => {
    const out = [], rx = new RegExp('\\b(?:de|do|dos|tipos?)\\s+(?:tipo\\s+)?(?:' + TW + ')(?:\\s*(?:,|e|ou|/)\\s*(?:' + TW + '))*', 'g'); let m;
    while ((m = rx.exec(c.n))) m[0].split(/[^a-z]+/).forEach(w => { if (new RegExp('^(?:' + TW + ')$').test(w)) out.push(w) });
    return [...new Set(out)];
  };
  const habitatsOf = c => {
    const out = [], B = { floresta: 1, caverna: 1, praia: 1, deserto: 1, campo: 1, pradaria: 1, selva: 1, lago: 1, montanha: 1, oceano: 1, mar: 1, pantano: 1, vulcao: 1, geleira: 1, cidade: 1, rio: 1, tundra: 1, ruinas: 1, recife: 1, bosque: 1, lagoa: 1 };
    const m = /\b(?:na|no|em|de|do|da)\s+(?:(?:regiao|area|bioma|habitat)\s+(?:de\s+|do\s+|da\s+)?)?(floresta|caverna|praia|deserto|campo|pradaria|selva|lago|montanha|oceano|mar|pantano|vulcao|geleira|cidade|rio|tundra|ruinas|recife|bosque|lagoa)\b/g;
    let r; while ((r = m.exec(c.n))) out.push(r[1]);
    return [...new Set(out)];
  };
  const regionOf = c => (RGS.find(r => new RegExp('\\b' + norm(r) + '\\b').test(c.n)) || '');
  const folderOfText = c => { const m = X(c, '(?:\\bna|\\bpara a|\\bpra|\\bem|\\bdentro d[aeo]|\\bno)\\s+pasta\\s+(.+?)(?=\\s+(?:com|nivel|nv|de nivel|e\\s+(?:cole|dei|entr|d[eê])|que)\\b|$)'); return m ? g(c, m, 1) : '' };

  /* ---------- parsers por tipo de ordem ---------- */
  const rules = [];
  const rule = (name, fn) => rules.push({ name, fn });

  rule('undo', c => /^(?:desfa\w+|desfaz\w*|volt\w+ atras|reverta?|cancel\w+ (?:a )?(?:ultima|ordem|acao))\b/.test(c.n) ? { undo: true } : null);

  rule('folder-rename', c => { const m = X(c, '^renome\\w*\\s+(?:a\\s+)?pasta\\s+(.+?)\\s+(?:para|por|como|pra)\\s+(.+)$'); return m && { tool: 'rename_folder', args: { folder: g(c, m, 1), new_name: g(c, m, 2) } } });
  rule('folder-delete', c => { const m = X(c, '^(?:exclu\\w*|apag\\w*|delet\\w*|remov\\w*|elimin\\w*)\\s+(?:a\\s+|as\\s+)?pastas?\\s+(.+)$'); return m && { tool: 'delete_folder', args: { folder: g(c, m, 1) } } });
  rule('folder-create', c => {
    const m = X(c, '^(?:cri\\w*|fa[cz]\\w*|nov[ao]s?|adicion\\w*|ger\\w*|monte)\\s+(?:' + NUMRX + '\\s+|a\\s+|as\\s+|o\\s+)?(?:nov[ao]s?\\s+)?pastas?(?:\\s+(?:chamad[ao]s?|com o nome|de nome|nome|com nome|com os nomes))?\\s*:?\\s*(.*)$');
    if (!m) return null; const nm = list(g(c, m, 2));
    if (!nm.length) return { ask: 'Qual o nome da pasta, Mestre? Ex.: "crie a pasta Ginásio de Pewter".' };
    return { tool: 'create_folder', args: { names: nm } };
  });
  rule('folder-move', c => {
    const m = X(c, '^(?:mov\\w*|colo[cq]\\w*|pon\\w*|poe|transfir\\w*|bote|jog\\w*|guard\\w*|adicion\\w*|organiz\\w*)\\s+(.+?)\\s+(?:para|pra|na|no|em|dentro d[aeo])\\s+(?:a\\s+)?pasta\\s+(.+)$');
    if (m) { const who = g(c, m, 1), t = target(/^(?:todos|todas)\b/i.test(who) && !/pasta/i.test(who) ? 'todos' : who); const sem = /sem pasta/.test(norm(who)); return { tool: 'move_trainers', args: { ...(sem ? { only_unfiled: true } : t), to_folder: g(c, m, 2) } } }
    const r = X(c, '^(?:tir\\w*|remov\\w*|retir\\w*)\\s+(.+?)\\s+d[aeo]\\s+pasta(?:\\s+(.+))?$');
    return r ? { tool: 'move_trainers', args: { ...(r[2] && /^(?:todos|todas)/i.test(g(c, r, 1)) ? { from_folder: g(c, r, 2) } : target(g(c, r, 1))), to_folder: '' } } : null;
  });

  rule('wild-delete', c => X(c, '^(?:exclu\\w*|apag\\w*|limp\\w*|remov\\w*|delet\\w*)\\s+(?:todos\\s+)?(?:os\\s+)?(?:pokemons?\\s+)?selvagens?\\b') ? { tool: 'delete_wild', args: {} } : null);
  rule('wild-deliver', c => {
    const m = X(c, '^(?:entreg\\w*|d[eê]\\w*|pass\\w*|mand\\w*|envi\\w*|transfir\\w*|doe|doar|distribu\\w*)\\s+(?:todos\\s+)?(?:os\\s+|as\\s+)?(?:pokemons?\\s+)?selvagens?\\s*(?:gerados?\\s+)?(?:para|pra|ao|aos|a|à|às|na|no|entre)\\s+(.+)$');
    return m && { tool: 'deliver_wild', args: target(g(c, m, 1)) };
  });
  rule('wild-create', c => {
    const m = X(c, '^(?:cri\\w*|ger\\w*|fa[cz]\\w*|invoc\\w*|sort\\w*|spawn\\w*|apare\\w*|adicion\\w*|quero|prepar\\w*|monte)\\b.*?\\b(?:' + NUMRX + '\\s+)?(?:(?:pokemons?|monstros?)\\s+)?(?:selvagens?|encontro)\\b(.*)$');
    if (!m || /\b(treinador|treinadores|npc|pasta)\b/.test(c.n.slice(0, m.indices[0][1] - (m[2] || '').length))) return null;
    const args = { count: toNum(m[1]) || 1, ...levelOf(c), ...srOf(c) }, t = typesOf(c), h = habitatsOf(c), r = regionOf(c);
    if (t.length) args.types = t; if (h.length) args.habitats = h; if (r) args.region = r;
    if (/\bshiny|brilhante/.test(c.n)) args.shiny = true;
    if (/\b(?:com|segurando|que segura\w*)\s+(?:um\s+)?item(?:s)?(?:\s+segurad\w+)?\b|item segurado/.test(c.n)) args.held_item = true;
    if (/\b(?:com|incluindo|inclua)\s+(?:formas|regionais)|formas regionais/.test(c.n) && !/\bsem formas|sem regionais/.test(c.n)) args.include_forms = true;
    if (/\bsem formas|sem regionais/.test(c.n)) args.include_forms = false;
    if (/\bfan[- ]?made|homebrew|nao oficiais/.test(c.n)) args.official = false;
    const sp = X(c, '(?:de especie|especie|da especie|so de|apenas|somente|:)\\s+([a-z][a-z\\s,.\'-]+?)(?=\\s+(?:nivel|nv|sr|em|na|no|e entreg|e d[eê]|para)\\b|$)');
    if (sp) { const sl = list(g(c, sp, 1)).filter(exactSpecies); if (sl.length) args.species = sl }
    const dm = X(c, '\\be?\\s*(?:ja\\s+)?(?:entreg\\w*|d[eê]\\w*|mande|envie)\\s+(?:eles\\s+|elas\\s+)?(?:para|pra|ao|aos|a|à)\\s+(.+)$');
    if (dm) args.deliver_to = target(g(c, dm, 1));
    return { tool: 'create_wild_pokemon', args };
  });

  rule('trainer-delete', c => {
    const m = X(c, '^(?:exclu\\w*|apag\\w*|delet\\w*|remov\\w*|elimin\\w*)\\s+(?:o\\s+|os\\s+|a\\s+|as\\s+)?(?:treinador(?:es|a|as)?|npcs?)\\s+(.+)$');
    return m && { tool: 'delete_trainers', args: target(g(c, m, 1)) };
  });
  rule('trainer-create', c => {
    const m = X(c, '^(?:cri\\w*|ger\\w*|fa[cz]\\w*|adicion\\w*|monte|invent\\w*|quero|preciso de|prepar\\w*|me d[eê])\\b.*?\\b(?:' + NUMRX + '\\s+)?(?:(?:novos?|novas?|genericos?|genericas?|aleatorios?|aleatorias?|simples|basicos?)\\s+)*(treinador(?:es|a|as)?|npcs?|capangas?|rivais?|lideres?)\\b');
    if (!m || /^(?:d[eê]|entreg|coloc|pon)\w*\s/.test(c.n) && !/^(?:cri|ger|fa[cz]|monte|adicion|invent)/.test(c.n)) return null;
    if (X(c, '^(?:adicion\\w*|colo[cq]\\w*|pon\\w*)\\s+(?:o\\s+|a\\s+)?(?:treinador|npc)\\s+.+\\s+(?:na|para a|em)\\s+pasta')) return null;
    const args = { count: toNum(m[1]) || 1 }, lv = levelOf(c); Object.assign(args, lv);
    const noun = m[2];
    const nm = X(c, '(?:chamad[oa]s?|de nome|com o nome|com os nomes|com nome|nome|nomes)\\s*:?\\s+(.+?)(?=\\s+(?:nivel|nv|na pasta|para a pasta|na|com|de tipo|e coloc|e d[eê]|que)\\b|$)');
    if (nm) { const l = list(g(c, nm, 1)); args.names = l; if (m[1] == null && l.length > 1) args.count = l.length; if (l.length > args.count) args.count = l.length }
    else if (/capanga/.test(noun)) args.name_prefix = 'Capanga'; else if (/rival|rivais/.test(noun)) args.name_prefix = 'Rival'; else if (/lider/.test(noun)) args.name_prefix = 'Líder';
    else if (/generic|npc/.test(c.n) && args.count > 1) args.name_prefix = '';
    const f = folderOfText(c); if (f) args.folder = f;
    const p = X(c, '(?:caminho|path)\\s+(?:de\\s+|do\\s+)?([a-z\\s]+?)(?=\\s+(?:nivel|nv|na|com|e)\\b|$)'); if (p && H().mkPath(g(c, p, 1))) args.path = H().mkPath(g(c, p, 1));
    const money = X(c, '(?:com\\s+)?(\\d[\\d.]*)\\s*(?:reais|pokedolares|moedas|dinheiro|₽|\\$)'); if (money) args.money = parseInt(money[1].replace(/\./g, ''));
    /* "com 3 pokémon", "com um Pikachu", "com 5 pokébolas" */
    const wi = X(c, '\\bcom\\s+(.+?)(?=\\s+(?:nivel|nv|na pasta|para a pasta|em pasta|chamad\\w*)\\b|$)');
    if (wi) {
      const team = {}, items = [], parts = list(g(c, wi, 1));
      parts.forEach(pt => {
        const q = pt.match(new RegExp('^' + NUMRX + '\\s+(.+)$', 'i')), n = q ? toNum(q[1]) : null, rest = q ? q[2] : pt;
        if (/^(?:pokemons?|monstros?)\b/.test(norm(rest))) { team.count = n || 1; return }
        if (/dinheiro|reais|pokedolares/.test(norm(rest))) return;
        const sp = exactSpecies(rest.replace(/^(?:um|uma)\s+/i, ''));
        if (sp) { (team.species = team.species || []).push(sp.n); return }
        const it = rest && H().mkItem(rest.replace(/s$/i, '')) || (rest && H().mkItem(rest));
        if (it && norm(rest).length > 2 && !/^(?:um|uma|o|a)$/.test(norm(rest))) items.push({ name: it.n, qty: n || 1 });
      });
      if (team.count || team.species) { const t = typesOf(c); if (t.length) team.types = t; const h = habitatsOf(c); if (h.length) team.habitats = h; args.team = team }
      if (items.length) args.items = items;
    }
    if (!args.team) { const tm = X(c, '(?:time|equipe)\\s+(?:de|com)\\s+' + NUMRX); if (tm) args.team = { count: toNum(tm[1]) } }
    return { tool: 'create_trainers', args };
  });

  rule('money', c => {
    const m = X(c, '^(?:d[eê]\\w*|adicion\\w*|colo[cq]\\w*|pon\\w*|entreg\\w*|pague|pagu\\w*)\\s+(\\d[\\d.]*)\\s*(?:reais|pokedolares|moedas|dinheiro|de dinheiro|₽|\\$)\\s+(?:para|pra|ao|aos|a|à)\\s+(.+)$');
    return m && { tool: 'set_trainer', args: { ...target(g(c, m, 2)), add_money: parseInt(g(c, m, 1).replace(/\./g, '')) } };
  });
  rule('heal', c => {
    const m = X(c, '^(?:cur\\w*|restaur\\w*|recuper\\w*|revit\\w*)\\s+(?:todos\\s+)?(?:os\\s+)?(?:pokemons?|time|equipe)?\\s*(?:d[aeo]s?\\s+)?(.*)$');
    if (!m || !/(pokemon|time|equipe|selvag|tudo|todos)/.test(c.n)) return null;
    const rest = g(c, m, 1);
    if (/\bselvag\w*/.test(c.n)) return { tool: 'heal', args: { wild: true } };
    return { tool: 'heal', args: rest ? target(rest) : { all_trainers: true } };
  });
  rule('level-up', c => {
    const m = X(c, '^(?:sub\\w*|aument\\w*|evolu\\w*)\\s+(?:' + NUMRX + '\\s+)?niveis?\\s+(?:d[oa]s?\\s+)?(?:pokemons?\\s+d[aeo]s?\\s+|time\\s+d[aeo]s?\\s+|equipe\\s+d[aeo]s?\\s+)?(.+)$');
    return m && { tool: 'level_up_pokemon', args: { ...target(g(c, m, 2)), levels: toNum(m[1]) || 1 } };
  });
  rule('talent', c => {
    const m = X(c, '^(?:cri\\w*|d[eê]\\w*|adicion\\w*|colo[cq]\\w*|invent\\w*|fa[cz]\\w*)\\s+(?:um\\s+|o\\s+)?(?:novo\\s+)?talento\\s+(?:chamado\\s+|de nome\\s+|nome\\s+)?(.+)$');
    if (!m) return null; let rest = g(c, m, 1), dest = '';
    const sd = splitDest(c, m.indices[1][0]); if (sd) { rest = sd.head; dest = sd.dest }
    const dm = X({ n: norm(rest), o: rest }, '^(.+?)\\s*(?:[:,;]|\\s-\\s|\\s(?:com descri\\w+|descri\\w+|que\\s)\\s*:?)\\s*(.+)$');
    const name = dm ? clean(rest.slice(0, dm.indices[1][1])) : clean(rest), desc = dm ? clean(rest.slice(dm.indices[2][0])) : '';
    if (!dest) return { ask: 'Para quem é o talento? Ex.: "crie o talento Chama Eterna para o Ash".' };
    return { tool: 'create_talent', args: { ...target(dest), name, description: desc } };
  });
  rule('custom-item', c => {
    const m = X(c, '^(?:cri\\w*|invent\\w*|fa[cz]\\w*)\\s+(?:' + NUMRX + '\\s+)?(?:um\\s+|o\\s+|uma\\s+)?(?:novo\\s+|nova\\s+)?item\\s+(?:chamado\\s+|de nome\\s+|nome\\s+)?(.+)$');
    if (!m) { return X(c, '^(?:cri\\w*|invent\\w*|fa[cz]\\w*)\\s+(?:um\\s+|o\\s+|uma\\s+)?(?:novo\\s+|nova\\s+)?item\\s*$') ? { ask: 'Qual o nome do item, o que ele faz e para quem? Ex.: "crie o item Espada Flamejante: causa 1d6 de fogo, para o Ash".' } : null }
    const args = {}; let rest = g(c, m, 2), dest = '';
    const pr = X({ n: norm(rest), o: rest }, '\\b(?:custa|valor|preco|por)\\s+(\\d[\\d.]*)\\s*(?:reais|pokedolares|moedas|₽|\\$)?'); if (pr) { args.price = parseInt(pr[1].replace(/\./g, '')); rest = clean(rest.slice(0, pr.index) + ' ' + rest.slice(pr.index + pr[0].length)) }
    const sd = splitDest({ n: norm(rest), o: rest }, 0); if (sd) { rest = sd.head; dest = sd.dest }
    const dm = X({ n: norm(rest), o: rest }, '^(.+?)\\s*(?:[:;]|\\s-\\s|\\s(?:com descri\\w+|descri\\w+|que\\s|efeito)\\s*:?)\\s*(.+)$');
    args.name = dm ? clean(rest.slice(0, dm.indices[1][1])) : clean(rest); if (dm) args.description = clean(rest.slice(dm.indices[2][0]));
    if (m[1]) args.qty = toNum(m[1]);
    if (!dest) return { ask: 'Para quem é o item? Ex.: "crie o item Espada Flamejante para o Ash".' };
    return { tool: 'create_custom_item', args: { ...target(dest), ...args } };
  });
  rule('custom-pokemon', c => {
    const m = X(c, '^(?:cri\\w*|invent\\w*|fa[cz]\\w*)\\s+(?:um\\s+|uma\\s+)?(?:novo\\s+|nova\\s+)?pokemon\\s+(?:novo\\s+|nova\\s+)?(?:chamado\\s+|de nome\\s+|nome\\s+)?(.+)$');
    if (!m) return null; let rest = g(c, m, 1), dest = '';
    const sd = splitDest(c, m.indices[1][0]); if (sd) { rest = sd.head; dest = sd.dest }
    const rc = { n: norm(rest), o: rest }, args = { ...levelOf(rc) }, t = typesOf(rc); if (t.length) args.types = t;
    const nmEnd = rc.n.search(/\s(?:tipo|do tipo|de tipo|nivel|nv|lvl|com|que|na|no)\b/);
    args.name = clean(nmEnd > 0 ? rest.slice(0, nmEnd) : rest);
    if (!args.name) return { ask: 'Qual o nome do Pokémon novo?' };
    if (!dest || /selvagens?/.test(norm(dest))) args.to_wild = true; else Object.assign(args, target(dest));
    return { tool: 'create_custom_pokemon', args };
  });
  /* "dê/adicione X a Y": item do catálogo ou Pokémon */
  rule('give', c => {
    const m = X(c, '^(?:d[eê]\\w*|entreg\\w*|colo[cq]\\w*|pon\\w*|bote|adicion\\w*|mand\\w*|envi\\w*|pass\\w*|presente\\w*|cri\\w*|ger\\w*)\\s+(.+)$');
    if (!m) return null;
    const sd = splitDest(c, m.indices[1][0]); if (!sd) return null;
    let head = sd.head;
    const hc = { n: norm(head), o: head }, lv = levelOf(hc);
    const shiny = /\b(?:shiny|brilhante)\b/.test(hc.n);
    head = head.replace(/\b(?:shiny|brilhante)\b/gi, '').replace(/(?:de\s+)?(?:n[ií]vel|nv|lvl|lv)\.?\s*\d{1,2}/gi, '').replace(/\bpok[eé]mon\b/gi, '').replace(/\s+/g, ' ');
    const q = head.match(new RegExp('^\\s*(?:' + NUMRX + '\\s*x?\\s+)?(?:um\\s+|uma\\s+|o\\s+|a\\s+)?(.+?)\\s*$', 'i')); if (!q) return null;
    const n = q[1] ? toNum(q[1]) : null, name = clean(q[2]), tg = target(sd.dest);
    if (/\b(pasta|selvagens?)\b/.test(norm(name))) return null;
    const sp = exactSpecies(name) || exactSpecies(name.replace(/s$/i, ''));
    if (sp) return { tool: 'add_pokemon', args: { ...tg, species: sp.n, count: n || 1, ...(lv.level ? { level: lv.level } : {}), ...(shiny ? { shiny: true } : {}) } };
    const its = list(head).map(part => { const mm = part.match(new RegExp('^\\s*(?:' + NUMRX + '\\s*x?\\s+)?(.+?)\\s*$', 'i')), nn = mm[1] ? toNum(mm[1]) : null, nm = clean(mm[2]), it = H().mkItem(nm) || H().mkItem(nm.replace(/s$/i, '')); return it ? { name: it.n, qty: nn || 1 } : { bad: nm } });
    if (its.length && its.every(x => !x.bad)) return { tool: 'give_items', args: { ...tg, items: its } };
    const sp2 = exactSpecies(name.replace(/^(?:um|uma)\s+/i, ''));
    if (sp2) return { tool: 'add_pokemon', args: { ...tg, species: sp2.n, count: n || 1, ...(lv.level ? { level: lv.level } : {}) } };
    return { ask: `Não reconheci "${clean(its.find(x => x.bad) ? its.find(x => x.bad).bad : name)}" como espécie nem como item do catálogo. Se for um item novo, diga "crie o item ${clean(name)} para ...".` };
  });

  const VERB = /^(?:cri\w*|ger\w*|fa[cz]\w*|mov\w*|coloc\w*|pon\w*|poe|adicion\w*|d[eê]\w*|entreg\w*|exclu\w*|apag\w*|delet\w*|remov\w*|renome\w*|cur\w*|sub\w*|invent\w*|sort\w*|mand\w*|envi\w*|organiz\w*|desfa\w*|monte|bote|distribu\w*|preciso|quero|prepar\w*)\b/;
  function parseOne(o) {
    const c = ctx(o); if (!c.n.trim()) return null;
    for (const r of rules) { const x = r.fn(c); if (x) return x }
    return VERB.test(c.n.trim()) ? { unknown: true } : null;
  }
  function parse(text) {
    const c = ctx(String(text || '').slice(0, 1500)), cuts = [0], rx = /\s*(?:;|\n|\s+e depois\s+|\s+depois\s+|\s+em seguida\s+|\s+e entao\s+)\s*/g; let m;
    const parts = []; while ((m = rx.exec(c.n))) { parts.push(c.o.slice(cuts[cuts.length - 1], m.index)); cuts.push(m.index + m[0].length) } parts.push(c.o.slice(cuts[cuts.length - 1]));
    const plan = [], asks = [], unknown = []; let undo = false, command = false;
    parts.map(p => clean(p)).filter(Boolean).forEach(p => {
      const r = parseOne(p); if (!r) return;
      command = true;
      if (r.undo) undo = true; else if (r.ask) asks.push(r.ask); else if (r.unknown) unknown.push(p); else plan.push(r);
    });
    return { plan, asks, unknown, undo, command };
  }
  window.MarkParser = Object.freeze({ parse });
})();
