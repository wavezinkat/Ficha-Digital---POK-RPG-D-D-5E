// js/data/gen89-patch.js — Evoluções e itens evolutivos conforme os livros "Geração 8" e "Geração 9"
/* Atualiza PKEV (evoluções) e ITEMDB (itens) em memória, sem mexer nos arquivos de dados originais.
   Cada entrada substitui a evolução de mesmo par (de → para) ou cria uma nova.
   Condições aceitas em c: ['level',N] ['item','Nome'] ['anyitem',[nomes]] ['loyalty',N] ['move','id-do-golpe']
   ['natpt',[naturezas do livro]] ['txt','texto livre, conferido pelo Mestre']. */
(() => {
  if (typeof PKEV == 'undefined' || typeof ITEMDB == 'undefined') return;

  /* ---------- itens evolutivos (Gen 8 e Gen 9) ---------- */
  const item = (n, d, p) => { if (!ITEMDB.some(x => x.n == n)) ITEMDB.push({ c: 'evo', n, u: 'Item evolutivo', d, p: p == null ? 4000 : p, pn: '' }) };
  const SWEETS = ['Strawberry Sweet', 'Berry Sweet', 'Love Sweet', 'Star Sweet', 'Clover Sweet', 'Flower Sweet', 'Ribbon Sweet'];
  SWEETS.forEach(n => item(n, 'Doce especial usado na evolução de Milcery para Alcremie (livro da Geração 8). Normalmente vendido em cafeterias.', 200));
  item('Chipped Pot', 'Faz com que Antique Form Sinistea evolua para Antique Form Polteageist ao ser usado.');
  item('Cracked Pot', 'Faz com que Phony Form Sinistea evolua para Phony Form Polteageist ao ser usado.');
  item('Galarica Twig', 'Galho de uma árvore de Galar. Necessário para fazer o Galarica Cuff (8 galhos) e o Galarica Wreath (15 galhos).');
  item('Galarica Cuff', 'Faz com que Slowpoke de Galar evolua para Slowbro de Galar ao ser usado.');
  item('Galarica Wreath', 'Faz com que Slowpoke de Galar evolua para Slowking de Galar ao ser usado.');
  item('Sweet Apple', 'Faz com que Applin evolua para Appletun ao ser usado.');
  item('Tart Apple', 'Faz com que Applin evolua para Flapple ao ser usado.');
  item('Syrupy Apple', 'Faz com que Applin evolua para Dipplin ao ser usado.');
  item('Auspicious Armor', 'Evolui Charcadet para Armarouge.');
  item('Malicious Armor', 'Evolui Charcadet para Ceruledge.');
  item('Unremarkable Teacup', 'Evolui Poltchageist Forma Falsificada para Sinistcha Forma Comum.');
  item('Masterpiece Teacup', 'Evolui Poltchageist Forma Artesanal para Sinistcha Forma Obra-Prima.');
  item('Metal Alloy', 'Evolui Duraludon para Archaludon.');

  /* ---------- evoluções ---------- */
  const AMPED = ['Arrogante', 'Impulsivo', 'Corajoso', 'Determinado', 'Apressado', 'Energético', 'Teimoso', 'Travesso', 'Alegre', 'Sociável'];
  const LOWKEY = ['Sério', 'Curioso', 'Sereno', 'Apático', 'Preguiçoso', 'Prudente', 'Sábio', 'Ingênuo', 'Tímido', 'Astuto'];
  const ev = (f, t, c, sp, a) => {
    const old = PKEV.find(e => e.f == f && e.t == t), n = { f, t, c, a: a != null ? a : (old ? old.a : 10) };
    if (sp) n.sp = sp; else if (old && old.sp) n.sp = old.sp;
    if (old && old.nc) n.nc = old.nc;
    if (old) PKEV[PKEV.indexOf(old)] = n; else PKEV.push(n);
  };

  /* Geração 8 */
  ev('milcery', 'alcremie', [['level', 6], ['anyitem', SWEETS]],
    'Entregue o doce ao Milcery e recolha-o à Pokébola. Escolha o momento do dia (manhã, tarde ou noite) e role Acrobacia (Destreza) ou Atuação (Carisma), CD base 10: sucesso evolui e a CD/horário definem a forma (tabela do livro da Geração 8). Falha: só tenta de novo após um descanso longo. Alcremie brilhante: teste de Atletismo ou Atuação CD 10, em qualquer horário. As formas são só visuais.');
  ev('galarian-yamask', 'runerigus', [['level', 12], ['txt', 'perder pelo menos 49 PV em uma única batalha, sem desmaiar'], ['txt', 'atravessar uma estrutura de passagem espiritual (ponte antiga, arco de pedra natural, ruínas místicas...)']]);
  ev('galarian-farfetchd', 'sirfetchd', [['level', 10], ['txt', 'realizar 3 acertos críticos em uma única batalha']], 'Dica: equipar o item Stick aumenta muito as chances de crítico.');
  ev('toxel', 'toxtricity-amped', [['level', 8], ['move', 'confide'], ['natpt', AMPED]], 'Forma Agitada: natureza ofensiva ou extrovertida (' + AMPED.join(', ') + ').');
  ev('toxel', 'toxtricity-low-key', [['level', 8], ['move', 'confide'], ['natpt', LOWKEY]], 'Forma Melancólica: natureza defensiva ou calma (' + LOWKEY.join(', ') + ').');
  ev('clobbopus', 'grapploct', [['level', 8], ['move', 'taunt']]);
  ev('snom', 'frosmoth', [['level', 8], ['loyalty', 2], ['txt', 'a evolução só pode ocorrer durante a noite']]);
  ev('sinistea', 'polteageist', [['level', 4], ['anyitem', ['Chipped Pot', 'Cracked Pot']]], 'Chipped Pot evolui a Forma Antique; Cracked Pot evolui a Forma Phony.');
  ev('galarian-slowpoke', 'galarian-slowbro', [['level', 10], ['item', 'Galarica Cuff']]);
  ev('galarian-slowpoke', 'galarian-slowking', [['level', 10], ['item', 'Galarica Wreath']]);
  ev('applin', 'appletun', [['level', 5], ['item', 'Sweet Apple']]);
  ev('applin', 'flapple', [['level', 5], ['item', 'Tart Apple']]);

  /* Geração 9 */
  ev('applin', 'dipplin', [['level', 5], ['item', 'Syrupy Apple']]);
  ev('charcadet', 'armarouge', [['level', 8], ['item', 'Auspicious Armor']]);
  ev('charcadet', 'ceruledge', [['level', 8], ['item', 'Malicious Armor']]);
  ev('poltchageist', 'sinistcha', [['level', 4], ['anyitem', ['Unremarkable Teacup', 'Masterpiece Teacup']]], 'Unremarkable Teacup: Forma Falsificada → Sinistcha Forma Comum. Masterpiece Teacup: Forma Artesanal → Sinistcha Forma Obra-Prima.');
  ev('duraludon', 'archaludon', [['level', 14], ['item', 'Metal Alloy']], 'Um Duraludon com Fator Gigantamax não pode evoluir: remova o fator com uma Max Soup antes.');
})();
