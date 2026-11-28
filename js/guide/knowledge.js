/* Consultas locais do Phillip. Os registros públicos do jogo e do livro são os únicos dados lidos. */
window.ExtraKnowledge = (() => {
  const bookURL = new URL('book.js', document.currentScript.src).href;
  const dexURL = new URL('mundo-perfeito.js', document.currentScript.src).href;
  const bookName = 'Pokémon 5e · Livro de Regras';
  const site = 'PokeRPG · ';
  const page = n => bookName + ', p. ' + n;
  const fold = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/♀/g, ' femea ').replace(/♂/g, ' macho ').replace(/[^a-z0-9]+/g, ' ').trim();
  const normalizeQuestion = value => fold(value).replace(/\b(super |hiper |max )?pocao\b/g,
    (_, prefix = '') => (prefix === 'hiper ' ? 'hyper ' : prefix) + 'potion')
    .replace(/\banti ?doto\b/g, 'antidote').replace(/\bpoke ?bola\b/g, 'pokebola');
  const stop = new Set(('a ao aos as o os e de do da dos das em no na nos nas um uma uns umas por para com que qual quais como eu ' +
    'me meu minha meus minhas se seu sua seus suas esse essa este esta esses essas tal voce voces ele ela eles elas phillip ai aqui ai ' +
    'quero queria preciso saber explica explique explicar funciona funcionam funcionar usar uso usa fazer faco faz sobre serve ' +
    'por favor posso consigo tem ser sao muito tambem extra chat oi ola bom dia boa noite obrigada obrigado ' +
    'acontece ficar fica estiver quando onde vejo diz coisa coisa teria poderia gostaria').split(' '));
  const tokens = value => [...new Set(fold(value).split(' ').filter(word => word && !stop.has(word)))];
  const hasName = (q, name) => !!name && (' ' + q + ' ').includes(' ' + name + ' ');
  const distinct = entries => [...new Set(entries.filter(Boolean))];
  let bookPromise, index, names;

  function loadBook() {
    if (Array.isArray(window.ExtraBook)) return Promise.resolve(window.ExtraBook);
    if (!bookPromise) bookPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = bookURL;
      script.onload = () => {
        script.remove();
        if (Array.isArray(window.ExtraBook)) resolve(window.ExtraBook);
        else { bookPromise = null; reject(new Error('Índice do livro inválido')); }
      };
      script.onerror = () => {
        script.remove();
        bookPromise = null;
        reject(new Error('O livro ainda não está disponível neste aparelho'));
      };
      document.head.append(script);
    });
    return bookPromise;
  }

  function modeNow() {
    const body = document.body.classList;
    if (document.getElementById('start') && !document.getElementById('start').classList.contains('hide')) return 'home';
    if (body.contains('master')) return body.contains('wildp') ? 'wild' : 'master';
    return 'trainer';
  }

  const entry = (text, ...sources) => ({text, sources});
  const trainerLevelText = 'Quando a mesa confirmar o avanço, toque na seta ao lado do nível do treinador, no topo da ficha. Escolha “Rolar e subir”. O site soma 1d8 + o modificador de Constituição aos PV, com ganho mínimo de 1. Para corrigir a ficha, “Definir nível” ajusta o valor sem rolar PV.\n\nO livro permite usar a soma dos níveis dos Pokémon de maior nível até o número de Pokéslots, ou a quantidade de registros da Pokédex. A página 17 também menciona uma terceira opção do tradutor. Combine com o mestre qual progressão vale para a campanha.';
  function navigation(q, mode) {
    const gm = mode === 'master' || mode === 'wild';
    const inWild = mode === 'wild';
    const trainerStart = inWild ? 'Na lista Treinadores, selecione primeiro a ficha de um jogador ou NPC. ' : '';
    if (/\b(selvagen[ms]?|selvagem|encontros?|biomas?)\b/.test(q) && /gerar|gero|geracao|montar|cri[aoe]|sortear|filtro|preparar|construir/.test(q)) {
      if (!gm) return entry('O gerador de encontros fica no modo Mestre. Na tela inicial, escolha “Modo Mestre” e abra um perfil para acessar a aba Selvagens.', site + 'Modo Mestre');
      return entry('Abra a aba Selvagens. Escolha a quantidade e ajuste região, biomas, tipos, níveis e SR. Gere os Pokémon. Para enfrentá-los, selecione o perfil Selvagem e abra Combate. Esse perfil usa os Pokémon gerados e dispensa bônus de treinador.', site + 'Selvagens e Combate', page(27));
    }
    if (/modo mestre|como mestre|mestrar|gerenciar treinadores|criar npc|perfil de mestre|modo treinador/.test(q))
      return entry('Para jogar com uma ficha, escolha “Novo treinador” ou “Carregar ficha” no início. “Modo Mestre” abre uma mesa própria com fichas de jogadores e NPCs, um perfil Selvagem e um gerador de encontros. No modo Mestre, use Treinadores para mudar de ficha.', site + 'Tela inicial e modos');
    if (/subir|aumentar|ganhar|ganho|passar|evoluir|up[ao]r?|experiencia|progr[ei]|level up|nivel/.test(q) &&
        /treinador|personagem|meu nivel|minha ficha/.test(q) && !/pokemons? (pode|podem|cabem)|pok[eé]slots?|maximo de|limite|caminho|especializa|sr|talento/.test(q))
      return entry(trainerStart + trainerLevelText, site + 'Nível do treinador', page(4), page(17));
    if (/\b(sha?iny|brilhante|cromatico)\b/.test(q) && !/chance|probabilidade|encontro/.test(q))
      return entry('Abra a ficha do Pokémon e toque no botão ✨ junto aos símbolos de sexo. A escolha de shiny acompanha esse Pokémon na ficha e no combate.', site + 'Ficha do Pokémon');
    if (/mega ?evol|mega ?pedra|mega ring|mega anel|pedra chave|reversao primal/.test(q)) {
      if (inWild) return entry('A Mega Evolução do site pertence à ficha de treinador. No modo Mestre, abra Treinadores e selecione uma ficha de jogador ou NPC para usar essa mecânica.', site + 'Combate do perfil Selvagem');
      return entry('No site, coloque o Mega Ring ou Pedra-Chave no inventário do treinador e dê ao Pokémon sua Mega Pedra correspondente. No combate, toque no ícone de DNA ao lado dele. A janela lista cada requisito: treinador de nível 13, Pokémon de nível 10, lealdade +3, ação bônus disponível e usos restantes. Rayquaza usa o golpe Dragon Ascent no lugar da Mega Pedra. A Reversão Primal usa os orbes correspondentes e tem requisitos próprios.\n\nO livro apresenta a Pedra-Chave e a Mega Pedra e remete os detalhes ao suplemento de Mega Evoluções.', site + 'Combate · Mega Evolução', page(27));
    }
    if (/captur|arremessar pokebola|cd da pokebola/.test(q) && !/registr|pokedex|marcar|filtro/.test(q))
      return entry('Gaste uma ação para arremessar a Pokébola em um selvagem a até 18 m. Faça um teste de Adestrar Animais. A CD é 10 + SR base arredondado para baixo + nível do alvo + PV restantes divididos por 10, arredondados para baixo. Considere o bônus da bola. Envenenado, queimado, paralisado, congelado, dormindo, confuso ou impedido concede vantagem. Um alvo desmaiado não pode ser capturado.', page(10), page(32));
    if (/pok[eé]slots?|party|equipe cheia|enviar ao pc|levar (ao|para o) pc|quantos pokemon|limite.*equipe/.test(q))
      return entry(trainerStart + 'Na aba Pokémons, a party comporta 3 Pokémon nos níveis 1–4, 4 nos níveis 5–9, 5 nos níveis 10–14 e 6 a partir do nível 15. Abra espaço enviando um Pokémon ao PC com o botão das duas setas no cartão. O mesmo botão traz um Pokémon do PC para a party.', site + 'Pokémons · Party e PC', page(4));
    if (/\bxp\b|experiencia|upar|subir.*nivel|passar.*nivel|ganhar.*nivel/.test(q))
      return entry((inWild ? 'Abra o Pokémon na aba Selvagens.' : 'Na aba Pokémons, abra a ficha do Pokémon.') + ' Toque em “Subir nível” quando atingir a experiência necessária. O site acrescenta o nível e rola o dado de vida.\n\nPelo livro, quem agiu na luta pode receber XP, inclusive se desmaiou. A captura concede um quinto do XP normal. Um Pokémon desmaiado precisa recobrar a consciência para subir de nível. A tabela da página 15 indica os limiares, e a da página 137 ajuda o mestre a calcular a recompensa por nível e SR.', site + 'Ficha do Pokémon', page(15), page(137));
    if (/evoluir|evolucao|evolui/.test(q))
      return entry('Abra a seção “Evolução” na ficha do Pokémon. Confira o nível mínimo e as condições próprias da espécie, como item ou lealdade. Ao subir de nível, o site também oferece as evoluções por nível disponíveis. Pelo livro, a evolução ocorre no momento de subir de nível e concede, entre outros benefícios, PV adicionais iguais ao dobro do nível.', site + 'Ficha do Pokémon · Evolução', page(16));
    if (/aprender|ensinar|esquecer|trocar.*golpe|trocar.*move|quantos (moves|golpes)/.test(q) && /golpe|moves?|ataque|\btm\b/.test(q))
      return entry('Na ficha do Pokémon, toque em “Aprender Move”. A opção “Aprende no nível” mostra os golpes disponíveis, e “Lista da espécie” permite consultar os demais. O limite normal é quatro Moves, ou cinco com o talento Move Extra. O livro permite substituir um Move quando o Pokémon sobe de nível.', site + 'Ficha do Pokémon · Moves', page(15));
    if (/\b(inventario|mochila|itens|item)\b/.test(q) && !/segur|equip|evolu/.test(q))
      return entry(trainerStart + 'Abra Inventário e toque em “Adicionar item”. Busque por nome ou efeito, escolha a quantidade e confirme em “Adicionar à mochila”. Para gastar um item compatível durante um combate, abra Mochila, toque em “Usar” e escolha o alvo quando o site pedir.', site + 'Inventário e Combate');
    if (/seguravel|segurar|equipar|equipado|dar (um )?item/.test(q))
      return entry(trainerStart + 'Adicione o item ao Inventário. Na ficha do Pokémon, toque na mão junto à imagem e escolha o item. Para trocar, abra o mesmo controle. O livro permite um único item segurado por Pokémon e limita trocas durante a batalha.', site + 'Ficha do Pokémon · Item segurável', page(34));
    if (/iniciar combate|batalhar|iniciar batalha|como (combater|lutar)|entrar (em|no) combate|funciona (a |o )?(batalha|combate)/.test(q))
      return entry(inWild ? 'Gere os participantes em Selvagens. No perfil Selvagem, abra Combate, toque em “Iniciar combate”, marque os Pokémon disponíveis e confirme em “Lançar!”. O perfil usa os selvagens gerados sem bônus de treinador.' : 'Abra Combate e toque em “Iniciar combate”. Escolha um ou dois Pokémon conscientes da party e confirme em “Lançar!”. Os cartões dos Moves permitem rolar acerto e dano. Use as ações do turno para comandar, abrir a mochila ou trocar de Pokémon.', site + 'Combate');
    if (/\bpokedex\b|registrar (um )?pokemon|marcar.*visto/.test(q))
      return entry(trainerStart + 'Abra Pokédex. Busque por nome ou filtre por região, tipo e estado. Toque na espécie para alternar entre vista, capturada e desmarcada. Pokémon presentes na party ou no PC contam automaticamente como capturados.', site + 'Pokédex');
    if (/criar|comecar|iniciar|primeir[oa]|montar|novo treinador/.test(q) && /treinador|jornada|ficha|personagem|jogar/.test(q))
      return entry('No início, toque em “Novo treinador”. Preencha as etapas de nome, nível, caminho, especializações, perícias, atributos e dados de vida. Na revisão, confirme “Criar treinador”. Depois, em Pokémons, toque em “Adicionar Pokémon” para escolher o inicial. Pelo livro, o inicial é uma espécie não evoluída com SR de até ½.', site + 'Criação de treinador', page(4));
    if (/salv[ao]r?|carreg[ao]r?|import[ao]r?|export[ao]r?|backup|recuperar.*ficha|biblioteca/.test(q))
      return entry(gm ? 'Em Configurar, use a opção de baixar o perfil de mestre para guardar a mesa em JSON. Para retomá-la, vá à tela inicial, escolha “Modo Mestre” e “Carregar .json do mestre”. Também é possível retomar o perfil salvo neste navegador.' : '“Salvar rápido” guarda a ficha neste navegador. Use “Carregar ficha” ou “Carregar rápido” para encontrá-la. Em Configurar você também pode baixar a ficha em JSON e carregá-la em outro aparelho.', site + (gm ? 'Perfil de mestre' : 'Biblioteca de treinadores'));
    if (/descanso|descansar|recuperar pp|curar.*pokemon|cura.*centro/.test(q))
      return entry(trainerStart + 'Na barra de status, “Descanso longo” abre as opções de recuperação. Pelo livro, um descanso longo dura pelo menos oito horas e restaura PV, status e PP dos Pokémon. Um descanso curto pode durar meia hora, permite gastar dados de vida e não restaura PP nem revive um Pokémon desmaiado.', site + 'Barra de status', page(11));
    if (/rolar.*dados?|bandeja|vantagem.*d20|\b2d6\b/.test(q))
      return entry('Toque no dado no topo da tela para abrir a bandeja. Digite uma expressão como 2d6 + 3, ou escolha uma rolagem da ficha. Para um d20, você também pode selecionar vantagem ou desvantagem. O histórico fica na própria bandeja.', site + 'Bandeja de dados');
    if (/musica|trilha|volume|papel de parede|som do site/.test(q))
      return entry('Abra Configurar para escolher a faixa e o modo de reprodução. Também é possível ativar o papel de parede associado à música ou informar uma imagem própria na personalização visual.', site + 'Configurar');
    if (/\babas?\b|navegacao|navegar|menu do site|funcionalidades|funciona o site/.test(q))
      return entry('Use o menu de abas para alternar entre as áreas da ficha. No celular, toque na Pokébola do menu para escolher a aba. Pokédex registra espécies, Pokémons organiza a equipe, Inventário guarda os itens e Combate conduz os turnos.' + (gm ? ' A mesa ainda tem Treinadores e Selvagens.' : ''), site + 'Navegação');
    return null;
  }

  function bookIndex(records) {
    if (index) return index;
    const titles = new Map(), items = new Map(), frequencies = new Map();
    const passages = records.map(([number, title, body]) => {
      const words = new Set(tokens(body));
      const heading = fold(title);
      const titleWords = new Set(tokens(title));
      const passage = {number, title, heading, titleWords, body, words};
      for (const word of new Set([...words, ...titleWords])) {
        frequencies.set(word, 1 + (frequencies.get(word) || 0));
      }
      for (const part of [title, ...title.split(/[()]/)]) {
        const key = fold(part);
        if (key && !titles.has(key)) titles.set(key, passage);
      }
      if (number >= 30 && number <= 38) {
        for (const row of body.split('\n')) {
          const cells = row.split(' | ');
          if (cells.length >= 3 && !items.has(fold(cells[0]))) items.set(fold(cells[0]), number);
        }
      }
      return passage;
    });
    index = {titles, items, passages, frequencies};
    return index;
  }

  function searchBook(book, q) {
    const raw = tokens(q);
    const topics = raw.filter(word => !['pokemon','pokemons','livro','regra','regras','site','diz'].includes(word));
    if (!topics.length) return [];
    const weighted = topics.map(word => [word, Math.log(1 + book.passages.length / (1 + (book.frequencies.get(word) || 0)))]);
    const results = [];
    for (const passage of book.passages) {
      let score = 0, covered = 0, inHeading = 0;
      for (const [word, weight] of weighted) {
        if (passage.titleWords.has(word)) { score += weight * 3.5; inHeading++; }
        else if (passage.words.has(word)) score += weight;
        else continue;
        covered++;
      }
      if (!covered || covered < Math.ceil(topics.length / 2)) continue;
      if (!inHeading && topics.length === 1 && (book.frequencies.get(topics[0]) || 0) > 4) continue;
      if (hasName(q, passage.heading)) score += 16;
      if (covered === topics.length) score += 4;
      results.push({passage, score});
    }
    return results.sort((a,b) => b.score - a.score).slice(0, 3).map(hit => hit.passage);
  }

  function gameNames() {
    if (names) return names;
    names = new Map();
    function add(kind, data, ...aliases) {
      const ref = {kind, data};
      for (const key of distinct(aliases.map(fold))) {
        const list = names.get(key) || [];
        list.push(ref);
        names.set(key, list);
      }
    }
    if (typeof ITEMDB !== 'undefined') ITEMDB.forEach(it => add('item', it, it.n));
    if (typeof PKDB !== 'undefined') PKDB.forEach(s => add('species', s, s.n, s.i));
    if (typeof PKAB !== 'undefined') Object.entries(PKAB).forEach(([id, values]) => add('ability', {id, values}, id, values[0]));
    if (typeof PKMV !== 'undefined') Object.entries(PKMV).forEach(([id, values]) => add('move', {id, values}, id, values[0]));
    return names;
  }

  function named(q) {
    const registry = gameNames(), words = q.split(' ');
    const hits = [];
    for (let start = 0; start < words.length; start++) {
      const limit = Math.min(start + 8, words.length);
      for (let end = start + 1; end <= limit; end++) {
        const key = words.slice(start, end).join(' ');
        for (const ref of registry.get(key) || []) hits.push({...ref, key});
      }
    }
    const preference = /habilidade|passiva/.test(q) ? 'ability' : /item|pedra|potion|preco/.test(q) ? 'item' : null;
    return hits.sort((a,b) => b.key.length - a.key.length || Number(b.kind === preference) - Number(a.kind === preference));
  }

  const typeName = key => typeof TYP !== 'undefined' && TYP[key] || key;
  const namedMove = id => typeof PKMV !== 'undefined' && PKMV[id]?.[0] || id;
  const namedAbility = id => typeof PKAB !== 'undefined' && PKAB[id]?.[0] || id;

  function speciesAnswer(s, q) {
    const source = site + 'Pokédex · ' + s.n;
    if (/evolu/.test(q) && typeof PKEV !== 'undefined') {
      const options = PKEV.filter(e => e.f === s.i);
      if (!options.length) return entry('O catálogo da ficha não registra outra evolução para ' + s.n + '.', source);
      const lines = options.map(e => {
        const target = PKDB.find(p => p.i === e.t)?.n || e.t;
        const conditions = (e.c || []).map(([type, value]) => {
          if (type === 'level') return 'nível ' + value;
          if (type === 'item') return 'item ' + value;
          if (type === 'loyalty') return 'lealdade +' + value;
          return String(value || type);
        });
        return target + (e.nc ? ' [não canônica]' : '') + (conditions.length ? ' (' + conditions.join(', ') + ')' : '');
      });
      return entry(s.n + ' pode evoluir para ' + lines.join(' ou ') + '. Confira a seção Evolução da ficha para aplicar a mudança.', source);
    }
    if (/golpes?|moves?|ataques?/.test(q)) {
      const available = Object.entries(s.mv || {}).filter(([group]) => group === 'start' || group.startsWith('level'));
      return entry('Golpes por nível de ' + s.n + ':\n' + available.map(([group, ids]) =>
        (group === 'start' ? 'Iniciais' : 'Nível ' + group.slice(5)) + ' — ' + ids.map(namedMove).join(', ')).join('\n'), source);
    }
    if (/habilidade|passiva/.test(q)) {
      const values = (s.ab || []).map(([id, hidden]) => namedAbility(id) + (hidden ? ' (oculta)' : ''));
      return entry('Habilidades de ' + s.n + ': ' + (values.join(', ') || 'sem registro no catálogo') + '.', source);
    }
    if (/fraqueza|resist[eê]n|imun|fraco/.test(q) && typeof tyDef === 'function') {
      const d = tyDef(s.t);
      return entry(s.n + ' — Fraquezas: ' + (d[2].map(typeName).join(', ') || 'nenhuma') +
        '. Resistências: ' + ([...d[0.5], ...d[0.25]].map(typeName).join(', ') || 'nenhuma') +
        '. Imunidades: ' + (d[0].map(typeName).join(', ') || 'nenhuma') + '. A lista considera os tipos da espécie.', source);
    }
    return entry(s.n + ' é do tipo ' + s.t.map(typeName).join(' / ') + '. ' +
      'Na ficha base, tem ' + s.hp + ' PV, CA ' + s.ac + ', SR ' + String(s.sr).replace('.', ',') + ' e nível mínimo ' + s.ml + '.' +
      (s.rg ? ' Região: ' + s.rg + '.' : ''), source);
  }


  /* ---------- Livro dos Pokémon · Mundo Perfeito (carregado só quando a pergunta cita um Pokémon) ---------- */
  const dexName = 'Livro dos Pokémon · Mundo Perfeito';
  let dexPromise, dexKeys;
  function loadDex() {
    if (window.ExtraDex) return Promise.resolve(window.ExtraDex);
    if (!dexPromise) dexPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = dexURL;
      script.onload = () => { script.remove(); window.ExtraDex ? resolve(window.ExtraDex) : (dexPromise = null, reject(new Error('Livro de Pokémon inválido'))); };
      script.onerror = () => { script.remove(); dexPromise = null; reject(new Error('Livro de Pokémon indisponível')); };
      document.head.append(script);
    });
    return dexPromise;
  }
  function findDex(q) {
    const D = window.ExtraDex;
    if (!dexKeys) dexKeys = D.mons.map(m => [fold(m.n), m]).filter(([k]) => k).sort((a, b) => b[0].length - a[0].length);
    const hit = dexKeys.find(([key]) => hasName(q, key));
    return hit ? hit[1] : null;
  }
  function dexAnswer(e, q, catalog) {
    const D = window.ExtraDex, mv = i => D.moves[i], src = dexName + ' · ' + e.n + ' (pág. ' + e.pg + ')';
    const head = e.n + ' (nº ' + e.no + ')';
    const levels = Object.entries(e.lv || {}).sort((a, b) => a[0] - b[0]);
    const learn = /aprend|consegue|pode (aprender|usar|ter)|tem (o )?(golpe|move|ataque)|compat|\btms?\b|\bovos?\b|\begg\b/.test(q);
    if (learn) {
      const move = D.moves.map(name => [fold(name), name]).filter(([key]) => key && hasName(q, key)).sort((a, b) => b[0].length - a[0].length)[0];
      if (move) {
        const id = D.moves.indexOf(move[1]), how = [];
        levels.forEach(([lv, ids]) => { if (ids.includes(id)) how.push('no nível ' + lv); });
        if ((e.tm || []).includes(id)) how.push('por TM');
        if ((e.em || []).includes(id)) how.push('como Egg Move');
        return entry(how.length ? head + ' aprende ' + move[1] + ' ' + how.join(', ') + '.' : head + ' não aprende ' + move[1] + ' segundo o livro.', src);
      }
      if (/\btms?\b/.test(q)) return entry('TMs que ' + e.n + ' aprende: ' + ((e.tm || []).map(mv).join(', ') || 'nenhuma') + '.', src);
      if (/\bovos?\b|\begg\b/.test(q)) return entry('Egg Moves de ' + e.n + ': ' + ((e.em || []).map(mv).join(', ') || 'nenhum') + '.', src);
    }
    if (/\btms?\b/.test(q)) return entry('TMs que ' + e.n + ' aprende: ' + ((e.tm || []).map(mv).join(', ') || 'nenhuma') + '.', src);
    if (/\bovos?\b.*golpe|golpes? de ovo|egg ?moves?/.test(q)) return entry('Egg Moves de ' + e.n + ': ' + ((e.em || []).map(mv).join(', ') || 'nenhum') + '.', src);
    if (/golpes?|moves?|ataques?|movimentos?/.test(q)) {
      const body = levels.map(([lv, ids]) => 'Nível ' + lv + ' — ' + ids.map(mv).join(', ')).join('\n');
      const extra = [(e.tm || []).length ? (e.tm.length + ' TMs') : '', (e.em || []).length ? (e.em.length + ' Egg Moves') : ''].filter(Boolean);
      return entry('Golpes por nível de ' + e.n + ':\n' + body + (extra.length ? '\n\nTambém aprende ' + extra.join(' e ') + '. Pergunte pelos “TMs” ou “Egg Moves” de ' + e.n + ' para ver a lista.' : ''), src);
    }
    if (/evolu/.test(q)) return entry(head + ' — Estágio evolutivo ' + (e.es || '?') + '. ' + (e.ev || 'O livro não registra evolução.'), src);
    if (/habilidade|passiva|oculta/.test(q))
      return entry('Habilidades de ' + e.n + ': ' + (e.ab || 'sem registro') + (e.ho ? '. Habilidade oculta: ' + e.ho : '') + '.', src);
    if (/atributo|forca|destreza|constituicao|inteligencia|sabedoria|carisma|pericia/.test(q) && (e.at || []).length)
      return entry(head + ' — FOR ' + e.at[0] + ', DES ' + e.at[1] + ', CON ' + e.at[2] + ', INT ' + e.at[3] + ', SAB ' + e.at[4] + ', CAR ' + e.at[5] + '.' + (e.sk ? ' Perícias: ' + e.sk + '.' : ''), src);
    if (/fraqueza|resist[eê]n|imun|fraco/.test(q) && catalog) return speciesAnswer(catalog, q);
    if (/descri|quem e|o que e|fale|conta|historia|conhecido/.test(q) && e.d) return entry(head + ': ' + e.d, src);
    const bits = [head + ' é do tipo ' + (e.t || []).join(' / ') + '.'];
    bits.push('SR ' + (e.sr || '?') + (e.sz ? ', tamanho ' + e.sz : '') + (e.ml ? ', nível mínimo ' + e.ml : '') + '.');
    bits.push('CA ' + (e.ca || '?') + ', ' + (e.hp || '?') + ' PV' + (e.hd ? ' (dado de vida ' + e.hd + ')' : '') + (e.sp ? ', deslocamento ' + e.sp : '') + '.');
    if (e.ab || e.ho) bits.push('Habilidades: ' + [e.ab, e.ho && e.ho + ' (oculta)'].filter(Boolean).join(', ') + '.');
    if (e.g || e.eg) bits.push([e.g && 'Gênero: ' + e.g, e.eg && 'Grupo de Ovos: ' + e.eg].filter(Boolean).join(' · ') + '.');
    return entry(bits.join(' '), src);
  }

  function itemAnswer(it, book, mode) {
    const refs = [site + 'Inventário · ' + it.n];
    const number = book?.items.get(fold(it.n));
    if (number) refs.push(page(number));
    let method = '';
    if (mode === 'wild') method = ' Para usar a mochila de um treinador, selecione a ficha dele na aba Treinadores.';
    else if (/^Ação|^Reação/.test(it.u)) method = ' Em combate, abra Mochila e toque em “Usar” ao lado do item. Ele precisa estar no seu Inventário.';
    else if (/Segurável/.test(it.u)) method = ' Na ficha do Pokémon, use o botão de item segurável para equipá-lo.';
    const price = Number.isFinite(it.p) ? ' Preço: ₽' + it.p.toLocaleString('pt-BR') + '.' : '';
    return entry(it.n + ' — ' + it.d + (it.u ? ' Uso: ' + it.u + '.' : '') + price + method, ...refs);
  }

  function featureAnswer(hit, book) {
    const {id, values} = hit.data;
    const match = book?.titles.get(fold(id));
    const expected = hit.kind === 'ability' ? [125,135] : [39,124];
    const source = site + (hit.kind === 'ability' ? 'Habilidades · ' : 'Moves · ') + values[0];
    if (match && match.number >= expected[0] && match.number <= expected[1]) {
      const text = match.body.replace(/^Níveis Superiores:.*$/gm, '').trim();
      return entry(values[0] + ' (' + id.replace(/-/g, ' ') + ')\n' + text, source, page(match.number));
    }
    if (hit.kind === 'ability') return entry(values[0] + ' — ' + values[1], source);
    const stats = typeof PKMD !== 'undefined' && PKMD[id];
    const details = stats ? 'Tipo ' + typeName(stats.t) + ', ' + stats.pp + ' PP.' : '';
    const desc = values[1] && !values[1].includes('{') ? ' ' + values[1] : ' A ficha do Pokémon mostra o dano e os efeitos para o nível atual.';
    return entry(values[0] + '. ' + details + desc, source);
  }

  const pack = (result, extra = '') => ({
    answer: result.text, sources: distinct(result.sources),
    context: [result.text, ...result.sources, extra].filter(Boolean).join('\n')
  });
  async function ask(question, options = {}) {
    const q = normalizeQuestion(String(question ?? '').slice(0, 700));
    const mode = options.mode || modeNow();
    if (!q) return {answer:'Escreva uma dúvida sobre a ficha, um item, uma espécie ou o livro de regras.', sources:[], context:''};
    const hits = named(q);
    const species = hits.find(x => x.kind === 'species');
    const localBook = () => loadBook().then(bookIndex).catch(() => null);
    const item = hits.find(x => x.kind === 'item' && !['mochila','pokedex'].includes(x.key));
    if (item) {
      const found = itemAnswer(item.data, await localBook(), mode);
      if (item.data.c === 'ball' && /captur|arremessar|como us/.test(q)) {
        const capture = navigation('capturar', mode);
        return pack(entry(found.text + '\n\n' + capture.text, ...found.sources, ...capture.sources));
      }
      return pack(found);
    }
    const feature = hits.find(x => ['move','ability'].includes(x.kind) &&
      (q === x.key || /golpe|move|habilidade|passiva|ataque/.test(q) || x.key.includes(' ') || x.key.length >= 6));
    if (species || /\bde (alola|galar|hisui|paldea)\b/.test(q)) {
      const dexData = await loadDex().catch(() => null), dex = dexData && findDex(q);
      const learn = /aprend|consegue|pode (aprender|usar|ter)|tem (o )?(golpe|move|ataque)|compat|\btms?\b|\bovos?\b|\begg\b/.test(q);
      if (dex && !/captur|shiny|brilhante|subir de nivel|upar|mega ?evol/.test(q) && (!feature || learn))
        return pack(dexAnswer(dex, q, species?.data));
    }
    if (feature && species && /habilidade|passiva|golpe|move/.test(q)) return pack(featureAnswer(feature, await localBook()));
    const xpLevel = q.match(/\bnivel\s+(\d{1,2})\b/);
    if (xpLevel && /\bxp\b|experiencia/.test(q) && !/treinador|personagem|derrot|recompensa|\bsr\b/.test(q)) {
      const source = (await localBook())?.passages.find(p => p.number === 15 && p.body.includes('XP necessário'));
      const row = source?.body.split('\n').find(line => line.startsWith(Number(xpLevel[1]) + 'º | '));
      if (row) return pack(entry('Para atingir o nível ' + Number(xpLevel[1]) + ', o Pokémon precisa acumular ' +
        row.split(' | ')[1].replace(/,/g,'.') + ' XP. Na ficha do Pokémon, use “Subir nível” para registrar o avanço.', page(15), site + 'Ficha do Pokémon'));
    }
    if (species && !/captur|shiny|brilhante|subir de nivel|upar|mega ?evol/.test(q)) return pack(speciesAnswer(species.data, q));
    if (!species && /^(?:como |quero |posso )?(?:subir(?: de)? nivel|upar|passar de nivel)(?: no site)?$/.test(q)) {
      const start = mode === 'wild' ? 'Para avançar um treinador, selecione a ficha dele na aba Treinadores. ' : '';
      const location = mode === 'wild' ? 'em Selvagens' : 'em Pokémons';
      return pack(entry(start + trainerLevelText + '\n\nPara subir o nível de um Pokémon, abra a ficha dele ' + location + ' e escolha “Subir nível” quando atingir o XP necessário.', site + 'Nível do treinador e ficha do Pokémon', page(15), page(17)));
    }
    const help = navigation(q, mode);
    if (help) return pack(help);
    const book = await localBook();
    const status = [[/\b(sono|adormecido|dormindo)\b/, 'Dormindo'], [/\b(envenenad[oa]|envenenamento)\b/, 'Envenenado'],
      [/\b(queimadura|queimad[oa])\b/, 'Queimado'], [/\b(confusao|confus[oa])\b/, 'Confuso'],
      [/\b(paralisia|paralisad[oa])\b/, 'Paralisado'], [/\b(congelamento|congelad[oa])\b/, 'Congelado'],
      [/\b(atordoamento|atordoad[oa])\b/, 'Atordoado']].find(([pattern]) => pattern.test(q));
    if (status && !/golpe|move|habilidade|passiva/.test(q) && (!feature || !feature.key.includes(' '))) {
      const passage = book?.passages.find(p => p.number === 26 && p.title === status[1]);
      if (passage) return pack(entry(passage.title + '\n' + passage.body, page(26)));
    }
    if (feature) return pack(featureAnswer(feature, book));
    const matches = book ? searchBook(book, q) : [];
    if (matches.length) {
      const first = matches[0];
      const excerpt = first.body.length <= 1200 ? first.body : first.body.slice(0,1190).replace(/\s+\S*$/, '') + '…';
      return pack(entry(first.title + '\n' + excerpt, page(first.number)),
        matches.slice(1).filter(m => m.number === first.number && m.title === first.title).map(m => m.body).join('\n'));
    }
    return {answer: book ? 'Não encontrei uma regra específica para essa pergunta. Diga o nome do item, golpe, Pokémon ou a ação que você quer fazer na ficha.' :
      'O livro ainda não está disponível neste aparelho. Abra o guia uma vez com conexão para guardar os trechos. Posso consultar os dados da ficha e do catálogo.', sources:[], context:''};
  }
  return Object.freeze({ask});
})();
