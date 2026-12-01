# Mark Kvothe — Automação do Modo Mestre

## O que foi adicionado
**Pastas de treinadores** (aba Treinadores do mestre)
- **Nova pasta**, **renomear** (lápis) e **apagar** (lixeira). Os botões (entregar selvagens, renomear, apagar) só aparecem com a pasta **aberta**; fechada, mostra só o nome.
- **Apagar pasta apaga também os perfis dentro dela.** Antes, aparece um aviso listando o que será apagado. O mesmo aviso vale para a lixeira de cada perfil.
- **Desfazer:** depois de apagar (pasta ou perfil), aparece um botão **Desfazer** na tela por **15 segundos** (com barra de contagem). Ele restaura a pasta, os perfis e a posição deles.
- **Organizar:** arraste o cartão do treinador para uma pasta (ou para "Sem pasta"). No celular, use o botão 📂 do cartão.
- **Selvagens:** no cartão de cada selvagem, "Dar a…" lista pastas e treinadores (e "sortear um da pasta"). Há também **"Entregar todos a uma pasta/treinador"** na janela de Selvagens (pasta = rodízio entre os treinadores dela).

**Perfil Selvagem com seção Pokémon**
- A aba **Pokémons** voltou no perfil Selvagem: o mestre adiciona qualquer Pokémon (catálogo ou manual) e ele entra na **mesma lista** da janela Selvagens.

**Arrastar Pokémon entre perfis**
- Arraste o cartão de qualquer Pokémon (aba Pokémons de qualquer perfil, ou janela Selvagens) até um **treinador** da gaveta da esquerda para transferi-lo; solte no **perfil Selvagem** para devolvê-lo aos selvagens. A gaveta abre sozinha ao começar a arrastar, e pastas fechadas se abrem quando você passa por cima.
- Party cheia → vai para o PC. Item segurado acompanha o Pokémon (ao voltar para selvagem, o item volta à mochila de quem o tinha). No celular, use o botão ✈ "Enviar a…" do cartão.

**Mark Kvothe como assistente de ações** (só no modo Mestre; o Mark de perguntas sobre regras continua igual)
Escreva ordens no chat. Exemplos:
- `crie 5 treinadores genéricos nível 3 na pasta Rota 1`
- `crie 2 treinadores chamados Brock e Misty nível 8 com 2 pokémon de pedra e 5 pokébolas`
- `gere 4 selvagens de fogo nível 3 a 5` · `gere 3 selvagens na floresta sr até 1 e entregue para a pasta Rota 1`
- `entregue os selvagens para a pasta Rota 1`
- `dê 3 poções para o Ash` · `coloque um Charmander shiny nível 5 no time do Ash`
- `crie o item Espada Flamejante: causa 1d6 de fogo para o Ash` · `crie o talento Chama Eterna: … para o Misty`
- `crie a pasta Ginásio` · `mova o treinador Ash para a pasta Ginásio` · `renomeie a pasta X para Y` · `exclua a pasta X` (apaga também os perfis; pede confirmação)
- `cure todos os pokémons` · `suba 2 níveis dos pokémons do Ash` · `desfazer`
- Com a **IA conectada**: pedidos livres e longos, Pokémon novos completos (atributos, golpes e habilidade inventados), vários passos de uma vez.

Segurança embutida: toda ação é validada (nomes procurados nos catálogos do site, números limitados), **excluir pede confirmação**,
**"Desfazer"** reverte a última ordem (até 8), e nada sai do site. A IA não recebe nem aceita imagens (só texto).

## Funciona na Vercel? Sim — de 3 formas
O site é estático e os dados do mestre ficam no navegador (como já era). As **ações** rodam no navegador, então funcionam em qualquer lugar.
O que muda é o "cérebro" que entende a frase:

| Cérebro | Vercel | Local (abrindo index.html) | Custo |
|---|---|---|---|
| **Local** (interpretador em português, já incluso) | ✔ | ✔ | grátis |
| **IA via servidor** (`api/mark.js`, chave guardada na Vercel) | ✔ | ✘ (não há `/api`) | paga por uso |
| **IA com chave própria** (digitada no painel) | ✔ | ✔ | paga por uso |

### Ativar a IA na Vercel
1. Vercel → seu projeto → Settings → Environment Variables:
   - `ANTHROPIC_API_KEY` = sua chave da API da Anthropic
   - `MARK_PASSWORD` = uma senha só sua (sem ela, ninguém usa sua chave)
   - `MARK_MODEL` (opcional) = modelo; padrão `claude-sonnet-5-5`
2. Faça o redeploy. No modo Mestre, abra o Mark → **Automação do Mark** → digite a senha → **Testar a IA**.

Sem configurar nada, o Mark já executa as ordens mais comuns pelo cérebro local.

## Arquivos
Novos: `js/master/folders.js`, `pk-transfer.js`, `mark-actions.js`, `mark-parser.js`, `mark-ui.js`, `css/folders.css`, `css/mark.css`, `api/mark.js`.
Alterados (só acréscimos): `index.html` (+2 links CSS, +4 scripts) e `sw.js` (lista de cache + versão `v3`, para o app instalado receber os novos arquivos).
As pastas ficam guardadas dentro do perfil "Selvagem" (campo `mf`), então entram sozinhas no salvamento/`.json` do mestre; fichas antigas abrem normalmente.


## Atualização — Livros da Geração 8 e 9, golpes e selvagens

**Evoluções (conforme os livros)** — `js/data/gen89-patch.js`
- Milcery → Alcremie (nv 6 + um dos 7 doces; passo a passo do teste de Acrobacia/Atuação na ficha), Yamask de Galar → Runerigus (nv 12, perder 49 PV numa batalha, passagem espiritual), Farfetch'd de Galar → Sirfetch'd (nv 10, 3 críticos), Toxel → Toxtricity (nv 8, conhecer Confide, forma pela natureza), Clobbopus → Grapploct (nv 8, conhecer Taunt), Snom → Frosmoth (nv 8, lealdade 2, à noite), Sinistea → Polteageist (Chipped/Cracked Pot), Slowpoke de Galar (Galarica Cuff/Wreath), Applin (Sweet/Tart/Syrupy Apple) e os itens da Geração 9 (Armors, Teacups, Metal Alloy).
- Itens novos no catálogo (categoria "evolução"). O item de evolução é **consumido** ao evoluir. A ficha confere nível, item, lealdade, golpe conhecido e natureza; o que depende da história (ex.: "à noite") aparece como • para o Mestre conferir.
- A Geração 9 só traz evoluções por item; o livro não define outras.

**Golpes**
- A aba "Por nível" agora mostra todas as faixas liberadas até o nível do Pokémon (Inicial, 2, 6, 10, 14, 18), destacando a mais recente. Antes só aparecia o nível exato, então nos níveis 3–5, 7–9 etc. ficava vazia.
- Novas abas **TMs** (com marca STAB) e **Egg Moves**. Ao subir de nível numa faixa, o aviso lista os Moves novos.

**Selvagens**
- Golpes: priorizam os que a espécie aprende por nível, com preferência por ofensivos e STAB (~71% só com golpes por nível); ~28% trazem 1 TM (de preferência STAB, limitado pelo preço do TM em relação ao nível); ~10% trazem 1 Egg Move (nas espécies que têm).
- 33% de chance de Habilidade Oculta (quando a espécie tem).
- Filtro novo **"Com item segurado (aleatório)"** (itens seguráveis e berries). Chansey: 5% de Lucky Egg (e só ela: nenhuma outra espécie sorteia Lucky Egg). O item é guardado ao salvar e acompanha o Pokémon ao ser entregue.
- O Mark entende "com item segurado" e usa as mesmas regras.
