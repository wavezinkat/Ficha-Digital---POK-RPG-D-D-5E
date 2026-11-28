// Espécie do livro → forma visual. Os blocos de estatísticas continuam sendo os do RPG.
const spriteRevision = 'c0542f7c51215d9672439012838c99f520596cbd';
const SPR = 'https://raw.githubusercontent.com/PokeAPI/sprites/' + spriteRevision + '/sprites/pokemon/';
const spriteSpeciesNames = new Map(Object.values(SPX).map(s => [norm(s.n), s]));
const spriteSpecies = p => SPX[p.sp] || spriteSpeciesNames.get(norm(String(p.manName || p.name || '')));
const sdk = s => s.sd || s.i.replace(/[^a-z0-9]/g, '');
const spriteId = (s, megaKey) => megaKey ? POKE_FORM_IDS[megaKey] : s && (POKE_FORM_IDS[s.i] || s.no);

// Exceções verificadas no repositório da PokéAPI: alguns arquivos de costas são
// cópias da frente de outra variante. Usar uma vista distinta da forma correta.
const frontForBack = new Set([964, 10063]);
const frontForShinyBack = new Set([936, 937, 964, 1017, 10063, 10278]);
const artworkSprites = new Set([10301, 10326]); // Mega Zygarde, Mega Meowstic ♀

function spritePath(id, shiny, back, female) {
  const color = shiny ? 'shiny/' : '';
  if (artworkSprites.has(id)) return 'other/official-artwork/' + color + id + '.png';
  // A carapaça de Minior tem os mesmos pixels no sprite frontal normal e shiny.
  if (id === 774 && shiny && !back) return 'other/official-artwork/shiny/774.png';
  const femaleViews = female ? POKE_FEMALE.get(id) || 0 : 0;
  const face = shiny ? 2 : 1;
  if (back && (femaleViews & (face << 2))) return 'back/' + color + 'female/' + id + '.png';
  if (femaleViews & face) return color + 'female/' + id + '.png';
  const frontOnly = shiny ? frontForShinyBack : frontForBack;
  return (back && !frontOnly.has(id) ? 'back/' : '') + color + id + '.png';
}

function spriteAttributes(s, { shiny, back, sex, custom, megaKey } = {}) {
  const id = spriteId(s, megaKey);
  const local = !megaKey && s?.u && !s.no ? 'img/homebrew/' + s.i + (shiny ? '-shiny' : '') + '.png' : '';
  const path = id ? spritePath(id, shiny, back, sex === 'F') : '';
  const preferred = custom && !megaKey ? custom : '';
  const source = preferred || local || (path && SPR + path);
  if (!source) return 'hidden';
  const fallback = local || path;
  return 'src="' + esc(source) + '" data-sprite-path="' + esc(fallback) + '" onerror="pkErr(this)"';
}

// Uma CDN alternativa serve exatamente o mesmo arquivo se o host primário falhar.
function pkErr(el) {
  const path = el.dataset.spritePath;
  if (path) {
    delete el.dataset.spritePath;
    const url = path.startsWith('img/') ? path : 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@' + spriteRevision + '/sprites/pokemon/' + path;
    if (el.getAttribute('src') !== url) {
      el.src = url;
      return;
    }
  }
  el.onerror = null;
  el.alt = 'Imagem indisponível';
  el.title = 'Imagem indisponível';
}

function pa(s, shiny) { return spriteAttributes(s, { shiny }); }

function spriteVariant(p) {
  return (spriteSpecies(p)?.i || '') + (p.shiny ? ':shiny' : ':normal');
}

function pokemonSprite(p, back = false) {
  const species = spriteSpecies(p);
  const useCustom = !species || !p.imgVariant || p.imgVariant === spriteVariant(p);
  return spriteAttributes(species, {
    shiny: p.shiny, sex: p.sex, custom: useCustom && p.img, megaKey: p.mg?.key, back
  });
}

function catalogSpriteRefresh() {
  PKC.sh = $('pk-sh').checked;
  PKC.sex = $('pk-sx').value;
  const preview = $('pk-preview');
  preview.outerHTML = '<img id="pk-preview" class="ps sm" ' +
    spriteAttributes(SPX[PKC.sel], { shiny: PKC.sh, sex: PKC.sex }) + ' alt="">';
}

// A Pokédex grande usa o índice local. Consulta o registro completo somente
// quando alguém pede medidas ou áudio, reutilizando a consulta para ambos.
const pokemonRecords = new Map();
async function fetchPokemonRecord(id) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch('https://pokeapi.co/api/v2/pokemon/' + id + '/', {
      headers: { Accept: 'application/json' }, signal: controller.signal
    });
    if (!response.ok) throw new Error();
    const { cries, height, weight } = await response.json();
    return { cry: cries?.latest || cries?.legacy || '', height, weight };
  } finally {
    clearTimeout(timer);
  }
}
function pokemonRecord(id) {
  if (!pokemonRecords.has(id)) {
    pokemonRecords.set(id, fetchPokemonRecord(id).catch(error => {
      pokemonRecords.delete(id);
      throw error;
    }));
  }
  return pokemonRecords.get(id);
}
async function showPokemonMeasures(id, button) {
  const output = button.nextElementSibling;
  button.disabled = true;
  output.textContent = 'Consultando…';
  try {
    const record = await pokemonRecord(id);
    const measure = n => (n / 10).toLocaleString('pt-BR');
    output.textContent = 'Altura: ' + measure(record.height) + ' m · Peso: ' + measure(record.weight) + ' kg';
    button.hidden = true;
  } catch {
    output.textContent = 'Sem conexão com a PokéAPI.';
  } finally {
    button.disabled = false;
  }
}
let playingCry;
async function playPokemonCry(id, button) {
  if (!AU.s || !AU.sv) return toast('Ative os efeitos sonoros em Configurar para ouvir o Pokémon.');
  button.disabled = true;
  try {
    const { cry: url } = await pokemonRecord(id);
    if (!url) return toast('A PokéAPI ainda não tem um grito para essa forma.');
    if (!button.isConnected) return;
    playingCry?.pause();
    playingCry = new Audio(url);
    playingCry.volume = AU.sv;
    await playingCry.play();
  } catch {
    toast('Não foi possível ouvir o grito. Confira a conexão e tente novamente.');
  } finally {
    button.disabled = false;
  }
}
