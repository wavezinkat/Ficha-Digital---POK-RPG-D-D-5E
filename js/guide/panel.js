/* Conversa efêmera, separada por modo e ficha. O livro abre sob demanda.
   Persona: Phillip (jogador / início) e Mark Kvothe (modo Mestre). */
(() => {
  const trigger = document.getElementById('extra-trigger');
  const panel = document.createElement('aside');
  panel.id = 'extra-panel';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'extra-title');
  panel.setAttribute('role', 'dialog');
  panel.innerHTML = `
    <header class="extra-head"><img class="extra-avatar" src="img/field/extra.webp" alt="" width="48" height="48">
      <div><strong id="extra-title">Phillip</strong><small>Guia de Pokémon 5e</small></div>
      <button type="button" data-close aria-label="Fechar conversa"><i class="fas fa-xmark"></i></button>
    </header>
    <div class="extra-log" role="log" aria-label="Conversa com Phillip" aria-live="polite"></div>
    <div class="extra-prompts" aria-label="Perguntas sugeridas"></div>
    <details class="extra-model" hidden><summary>IA do navegador</summary><div><p class="extra-notice" role="status"></p><button type="button" data-model hidden></button></div></details>
    <form class="extra-form"><label for="extra-input" class="extra-sr">Sua pergunta</label><input id="extra-input" type="text" maxlength="600" autocomplete="off" placeholder="Pergunte ao Phillip…"><button type="submit" aria-label="Enviar pergunta"><i class="fas fa-paper-plane"></i></button></form>`;
  document.body.append(panel);
  const log = panel.querySelector('.extra-log');
  const prompts = panel.querySelector('.extra-prompts');
  const input = panel.querySelector('input');
  const model = panel.querySelector('[data-model]');
  const notice = panel.querySelector('.extra-notice');
  const PERSONAS = {
    phillip: {name:'Phillip', img:'img/field/extra.webp', role:'Guia de Pokémon 5e',
      hello:'Fala, buxa! Sou o Phillip. Pergunta aí que eu consulto o livro da sua mesa pra você, bagre.',
      who:'Eu sou Phillip da cidade de Pallet, Campeão de Kanto.', placeholder:'Pergunte ao Phillip…', label:'Falar com Phillip'},
    mark: {name:'Mark Kvothe', img:'img/field/mark.webp', role:'Assistente do Mestre',
      hello:'Ora, ora… o grande Mestre veio pedir ajuda a um bardo. Sou Mark Kvothe. Pergunte logo, antes que eu mude de ideia.',
      who:'Eu sou O Primeiro e o Terrível.', placeholder:'Pergunte ao Mark Kvothe…', label:'Falar com Mark Kvothe'}
  };
  let previousFocus, scope, turn, previousQuestion = '', installing, support;
  const mode = () => !document.getElementById('start').classList.contains('hide') ? 'home' :
    document.body.classList.contains('master') ? (document.body.classList.contains('wildp') ? 'wild' : 'master') : 'trainer';
  const persona = () => PERSONAS[['master','wild'].includes(mode()) ? 'mark' : 'phillip'];
  const plain = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const asksWho = value => /\b(quem (e|eh|sao) (voce|vc|tu|ce)|quem (voce|vc|tu) (e|eh)|(se )?apresent[ae]( se)?|qual (e )?(o )?(seu )?nome|como (voce )?(se chama|te chamas))\b/.test(plain(value));

  /* ---------- Jeito de falar de cada assistente ---------- */
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const VOICE = {
    phillip: {
      open: ['Fala, buxa!', 'E aí, bagre!', 'Opa, buxa, essa eu sei.', 'Tá ligado, bagre?', 'Bora lá, buxa.'],
      close: ['Entendeu, bagre?', 'Se não entendeu, pergunta de novo, buxa.', 'Agora vai lá e não vacila, buxa.', 'Fácil, né, bagre?', 'Sem choro, buxa.'],
      waiting: 'Calma, buxa, tô procurando no livro…',
      error: 'Deu ruim aqui, buxa. Confere se os arquivos do site estão no ar e tenta de novo, bagre.'
    },
    mark: {
      open: ['Ora, ora… precisou perguntar isso? Que adorável.', 'Oh, que pergunta brilhante. Quase me comovi.', 'Hahaha! Sério, Mestre? Tudo bem, finjo que não é óbvio.', 'O grande Mestre precisando de ajuda. Anote aí, gênio:'],
      close: ['Consegue acompanhar ou eu desenho? Hehe.', 'Pronto. Tente não tropeçar na própria mesa.', 'De nada, viu? Não precisa agradecer… ainda.', 'Se esquecer de novo, canto uma balada fúnebre pelos seus neurônios.'],
      waiting: 'Hmm, deixa eu folhear o livro que você não sabe ler…',
      error: 'Os arquivos do site sumiram, Mestre? Que azar o seu. Confira e tente de novo, hehe.'
    }
  };
  const voiceOf = () => PERSONAS.mark === persona() ? VOICE.mark : VOICE.phillip;
  const speak = text => { const v = voiceOf(); return pick(v.open) + '\n\n' + text + '\n\n' + pick(v.close); };

  /* Mark Kvothe, às vezes, recusa uma pergunta UMA vez e pede uma arma em troca. */
  const refused = new Set();
  const REFUSALS = [
    'Hmm… não. Hoje não estou a fim de responder isso de graça. Traga uma arma de fogo e eu reconsidero. Pergunte de novo se tiver coragem.',
    'Responder? Assim, sem mais nem menos? Só em troca de uma arma de fogo, Mestre. Se quiser, repita a pergunta… depois de pensar no meu pagamento.',
    'Nem pensar. A não ser que você me entregue uma arma. Uma bela arma. Aí, quem sabe, eu me dignifico a repetir a resposta.'
  ];
  const maybeRefuse = question => {
    if (persona() !== PERSONAS.mark) return false;
    const key = plain(question);
    if (refused.has(key) || Math.random() >= 0.25) return false;
    refused.add(key);
    message(pick(REFUSALS), 'guide');
    return true;
  };

  /* Perguntas sobre os treinadores em destaque na página inicial. */
  const MEMBERS = {
    phillip: /\bphil+ip\b|\bfilipe?\b/, mark: /\bmark\b|\bkvothe\b|\bmarkinho\b/, sanjin: /\bsanjin\b/, heitor: /\bheitor\b/, giovanni: /\bgiovanni\b|\bgiovani\b/
  };
  const ABOUT = /^(quem|fale|fala|me fala|me diga|me conte|conta|o que (voce )?(acha|pensa|sabe)|o que e|conhece|sabe quem|sobre|opiniao|que tal|e o|e a|qual a sua opiniao|como e|que acha|e ai|oque)\b/;
  const BSG_MEMBERS = {
    'bug-catcher': /\b(bug ?catcher|bagre ?catcher|inseto maniaco|catador(?:es)? de insetos|cacador(?:es)? de (?:insetos|bugs)|meninos? dos? insetos|maniacos? por insetos)\b/,
    green: /\b(green|traicoeira)\b/,
    harrison: /\b(harrison|lamina do exodo)\b/,
    joseph: /\bjoseph\b|^(?:quem e |e )?o redimido$/
  };
  const OPINIONS = {
    phillip: {
      sanjin: 'Sanjin? Aquele ali é um buxa, bagre. Cheio da grana, mas continua sendo um buxa.',
      heitor: 'Heitor? Meu rival, mas é um buxa. Príncipe de quê, bagre? Buxa de coroa.',
      mark: 'O Kvothe é meu parceiro, buxa! Esse aí ninguém zoa. Só eu, bagre.',
      giovanni: 'O Giovanni? Aquele careca, buxa… eu chamo ele de águia careca na cara dura. Careca igual ave de rapina, bagre.',
      'bug-catcher': 'Bagre Catcher, o buxa supremo! O cara chega lá em cima na Liga de Kanto e eu ainda consigo ouvir a torcida gritando “Bagre”. Essa pegou, hein?',
      harrison: 'Harrison é um buxa supremo, bagre. Ele pode enfileirar insígnia de Johto à vontade. Quero ver o que ele faz quando der de cara com o meu Blaziken!',
      green: 'A Green é muito linda, bagre. Tô ensaiando uma cantada pra chamar ela pra sair depois da Liga. Do jeito que ela sorri, sou capaz de esquecer a fala e ainda entregar a insígnia.',
      joseph: 'O Joseph é forte, bagre! A gente fez uma dupla incrível naquele ginásio. Quando eu vi a abertura, ele já tinha mandado o golpe. Jogaria com ele de novo fácil.',
      bsg: 'Já te falaram que pra entrar no BSG precisa ser buxa? O Joseph estragou minha teoria, bagre.'
    },
    mark: {
      phillip: 'Phillip? Ah, o capitão! O maior campeão que este mundo já viu. Fale dele com respeito, ou eu componho uma balada de repreensão só para você.',
      sanjin: 'Sanjin? Aquele otário. Eu quebrei a perna dele uma vez, sabia? Hehe, ainda manca quando me vê.',
      heitor: 'Heitor, o Príncipe… vive posando para as câmeras e se achando herói. O Vaporeon é o único que ainda finge aguentar as histórias dele. Hehe.',
      giovanni: 'Giovanni? O chefe da máfia, claro. Redimido, dizem… mas eu ainda seguro a carteira quando ele passa. Hehe.',
      'bug-catcher': 'Bug Catcher passou a Liga inteira tentando fazer o público decorar o nome dele. No fim, “Bagre Catcher” foi o único refrão que pegou. Nem precisei compor, Mestre.',
      harrison: 'A Lâmina do Êxodo? Dei uma chance ao espetáculo do Harrison, Mestre. Cinco Pokémon em cena e a única ideia dele era cortar. Saí no intervalo.',
      green: 'Green sorriu e o adversário já estava abrindo a carteira. Se ela cobrasse ingresso por esse teatrinho, talvez a gente ao menos recebesse um recibo.',
      joseph: 'O Joseph devia agradecer ao Phillip pelo bis. Quando o mascarado pisa no palco sozinho, Mestre, até o meu alaúde desafina.',
      bsg: 'Quatro integrantes e nenhum se oferece para afinar o instrumento. Já ouvi ensaio de Psyduck com mais harmonia, Mestre.'
    }
  };
  function knownTopic(question) {
    const q = plain(question), who = persona() === PERSONAS.mark ? 'mark' : 'phillip', own = who === 'mark' ? 'mark' : 'phillip';
    const members = Object.keys(BSG_MEMBERS).filter(key => BSG_MEMBERS[key].test(q));
    if (members.length) {
      return members.map(key => {
        const slide = document.querySelector('[data-profile="' + key + '"]');
        const opinion = OPINIONS[who][key];
        if (/\b(pokemons?|time|equipe|plantel)\b/.test(q) && !/\b(pertence|entrou|filiou|faz parte)\b/.test(q)) {
          const team = [...slide.querySelectorAll('.tc-mon strong')].map(el => el.textContent);
          return opinion + '\n\nNo BSG, ' + slide.querySelector('h3').textContent + ' usa ' + team.slice(0, -1).join(', ') + ' e ' + team.at(-1) + '.';
        }
        if (/\b(acha|acham|pensa|opiniao|canta|cante|cantada)\b/.test(q)) return opinion;
        return opinion + '\n\n' + slide.querySelector('.tc-desc').textContent;
      }).join('\n\n');
    }
    if (/\b(bsg|bagre saint gyarados)\b/.test(q)) {
      const slide = document.querySelector('[data-profile="bsg"]');
      return OPINIONS[who].bsg + '\n\n' + slide.querySelector('.tc-desc').textContent + ' ' + slide.querySelector('.tc-boss small').textContent;
    }
    const hit = Object.keys(MEMBERS).find(key => MEMBERS[key].test(q));
    if (!hit) return '';
    const short = q.split(' ').length <= 3;
    if (!ABOUT.test(q) && !short) return '';
    if (hit === own) return persona().who;
    return OPINIONS[who][hit] || '';
  }
  function applyPersona() {
    const who = persona();
    const head = panel.querySelector('.extra-avatar');
    if (head.getAttribute('src') !== who.img) head.src = who.img;
    panel.querySelector('#extra-title').textContent = who.name;
    panel.querySelector('.extra-head small').textContent = who.role;
    panel.querySelector('[role=log]').setAttribute('aria-label', 'Conversa com ' + who.name);
    input.placeholder = who.placeholder;
    trigger.setAttribute('aria-label', 'Conversar com ' + (who.name === 'Phillip' ? 'o Phillip' : who.name));
    const img = trigger.querySelector('img');
    if (img.getAttribute('src') !== who.img) img.src = who.img;
    trigger.querySelector('span').textContent = who.label;
  }
  const identity = () => mode() === 'home' || typeof charData === 'undefined' ? null : charData;
  function message(text, author, sources = []) {
    const element = document.createElement('div');
    element.className = 'extra-message ' + author;
    const p = document.createElement('p');
    p.textContent = text;
    element.append(p);
    if (sources.length) {
      const refs = document.createElement('small');
      refs.textContent = sources.join(' · ');
      element.append(refs);
    }
    log.append(element);
    log.scrollTop = log.scrollHeight;
    return element;
  }
  function freshScope() {
    if (scope?.mode === mode() && scope.person === identity()) return;
    turn?.abort();
    turn = null;
    scope = {mode:mode(), person:identity()};
    previousQuestion = '';
    input.value = '';
    log.replaceChildren();
    prompts.replaceChildren();
    applyPersona();
    message(persona().hello, 'guide');
    const wild = scope.mode === 'wild' || scope.mode === 'master';
    const questions = ['Quem é você?', wild ? 'Como gerar um encontro?' : 'Como subir o nível do treinador?', 'Como usar uma Poção?', 'Como funciona a Mega Evolução?'];
    for (const question of questions) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = question;
      button.onclick = () => send(question);
      prompts.append(button);
    }
    setBusy(false);
  }
  function setBusy(value) {
    panel.querySelector('[type=submit]').disabled = value;
    prompts.querySelectorAll('button').forEach(b => b.disabled = value);
  }
  function open(from) {
    if (panel.hidden) previousFocus = from || document.activeElement;
    panel.hidden = false;
    trigger.setAttribute('aria-expanded','true');
    freshScope();
    input.focus({preventScroll:true});
  }
  function close() {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded','false');
    if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
  }
  async function send(text) {
    freshScope();
    const question = text.trim();
    if (!question || turn) return;
    input.value = '';
    message(question, 'player');
    if (asksWho(question)) { message(persona().who, 'guide'); return; }
    const topic = knownTopic(question);
    if (topic) { message(topic, 'guide'); return; }
    if (maybeRefuse(question)) return;
    const waiting = message(voiceOf().waiting, 'guide waiting');
    const current = new AbortController();
    turn = current;
    setBusy(true);
    try {
      await FieldDesk.prepareGuide();
      const followUp = /^(e (ele|ela|isso|seu|sua|para|como|quanto|quais)|quanto (custa|cura)|como (ele|ela|eu uso isso))/i.test(question);
      const query = followUp && previousQuestion ? previousQuestion + ' — ' + question : question;
      const result = await ExtraKnowledge.ask(query, {mode:scope.mode});
      if (current.signal.aborted) return;
      const generated = window.ExtraAI?.ready() && result.context ?
        await ExtraAI.answer({question:query, context:result.context, mode:scope.mode, persona:persona().name, signal:current.signal}) : null;
      if (current.signal.aborted) return;
      previousQuestion = query.slice(-600);
      waiting.remove();
      message(speak(generated || result.answer), 'guide', result.sources);
    } catch {
      if (!current.signal.aborted) {
        waiting.remove();
        message(voiceOf().error, 'guide');
      }
    } finally {
      if (turn === current) { turn = null; setBusy(false); }
    }
  }
  trigger.onclick = () => panel.hidden ? open(trigger) : close();
  panel.querySelector('[data-close]').onclick = close;
  panel.querySelector('form').onsubmit = event => { event.preventDefault(); send(input.value); };
  document.querySelectorAll('[data-extra],[data-species]').forEach(button => button.onclick = () => {
    open(button);
    if (button.dataset.species) send('Quais os tipos de ' + button.dataset.species + '?');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) { event.preventDefault(); event.stopImmediatePropagation(); close(); }
  }, true);
  const watch = new MutationObserver(() => { applyPersona(); if (!panel.hidden) freshScope(); });
  window.addEventListener('pokerpg-profile', () => { applyPersona(); if (!panel.hidden) freshScope(); });
  for (const el of [document.body,document.getElementById('start')]) watch.observe(el,{attributes:true,attributeFilter:['class']});
  applyPersona();
  /* IA generativa: só aparece quando o navegador já tem um modelo nativo em português instalado. Nada é baixado. */
  const modelBox = panel.querySelector('details');
  let checked = false;
  async function checkNative() {
    if (checked) return;
    checked = true;
    try {
      await FieldDesk.loadScript('js/guide/local-ai.js');
      support = await ExtraAI.inspect();
      modelBox.hidden = !support.available;
      notice.textContent = support.notice;
      model.textContent = 'Ativar IA do navegador';
      model.hidden = !support.available;
    } catch { modelBox.hidden = true; }
  }
  trigger.addEventListener('click', checkNative);
  document.querySelectorAll('[data-extra],[data-species]').forEach(button => button.addEventListener('click', checkNative));
  model.onclick = async () => {
    if (ExtraAI.ready()) {
      await ExtraAI.disable();
      model.textContent = 'Ativar IA do navegador';
      notice.textContent = support.notice;
      return;
    }
    installing = new AbortController();
    model.textContent = 'Cancelar';
    notice.textContent = 'Iniciando a IA do navegador…';
    try {
      await ExtraAI.enable({consent:true, signal:installing.signal});
      model.textContent = 'Desativar IA';
      notice.textContent = 'IA ativa. Suas perguntas são respondidas neste aparelho com as fontes do guia.';
    } catch (error) {
      model.textContent = 'Ativar IA do navegador';
      notice.textContent = (error.name === 'AbortError' ? 'Ativação cancelada. ' : 'Não foi possível ativar o modelo. ') + support.notice;
    } finally { installing = null; }
  };
})();
