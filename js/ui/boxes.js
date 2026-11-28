// js/ui/boxes.js — Caixas móveis, redimensionáveis e minimizáveis
/* caixas: móveis, redimensionáveis, minimizáveis */
const MOBL=()=>document.documentElement.classList.contains('mob');/* celular: não grava tamanho/posição das caixas */
const boxIcons = new Set(['poke-ball','great-ball','ultra-ball','premier-ball','master-ball','rare-candy','potion']);
function boxIcon(name) {
 const icon = typeof name === 'string' && /^[a-z0-9-]+$/.test(name) ? name : 'poke-ball';
 return (boxIcons.has(icon) ? 'img/field/' : IMG+'items/') + icon + '.png';
}
// A largura da mesa já desconta as duas barras laterais e a gaveta do Mestre.
const boxLayouts = new WeakMap();
function fitBoard(board) {
 const width = board.clientWidth;
 if (!width) return;
 const boxes = [...board.children].filter(el => boxLayouts.has(el));
 const needsFlow = boxes.some(el => {
  const layout = boxLayouts.get(el);
  return layout.x + layout.w > width;
 });
 board.classList.toggle('flow', needsFlow);
}
const boardSize = new ResizeObserver(entries => entries.forEach(({target}) => fitBoard(target)));
function observeBoard(board) {
 boardSize.observe(board);
 new MutationObserver(() => fitBoard(board)).observe(board, {childList:true});
}
function reorderBox(board, source, x, y) {
 const target = document.elementFromPoint(x, y)?.closest('.box');
 if (!target || source === target || target.parentElement !== board) return;
 const boxes = [...board.children].filter(el => boxLayouts.has(el))
   .sort((a,b) => (boxLayouts.get(a).order || 0) - (boxLayouts.get(b).order || 0));
 const index = boxes.indexOf(target);
 boxes.splice(boxes.indexOf(source), 1);
 boxes.splice(index, 0, source);
 boxes.forEach((el, i) => {
  boxLayouts.get(el).order = i + 1;
  el.style.setProperty('--flow-order', i + 1);
 });
 saveBoxes();
}
function mkBox(d,custom){const s=custom?d:(LAY[d.id]=LAY[d.id]||{x:d.x,y:d.y,w:d.w,h:d.h,min:0}),el=document.createElement('div');
 el.id=d.id;el.className='box'+(d.cls?' '+d.cls:'')+(custom?' custom':'');
 el.innerHTML=`<div class="bx"><img class="bi" src="${boxIcon(d.ic)}" alt="" onerror="this.remove()"><b></b><button class="mn" title="Minimizar"><i class="fas fa-minus"></i></button>${custom?'<button class="dl" title="Apagar caixa"><i class="fas fa-trash"></i></button>':''}</div><div class="by"></div>`;
 const bx=el.firstChild,t=bx.querySelector('b'),by=el.lastChild;t.textContent=d.t;
 if(custom){by.innerHTML='<textarea placeholder="Escreva aqui..."></textarea>';const ta=by.firstChild;ta.value=d.txt||'';ta.oninput=()=>d.txt=ta.value;
  t.title='Dois cliques para renomear';t.ondblclick=()=>{t.contentEditable=true;t.focus()};t.onblur=()=>{t.contentEditable=false;d.t=t.textContent.trim()||'Caixa'};t.onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();t.blur()}};
  bx.querySelector('.dl').onclick=()=>{if(confirm('Apagar esta caixa?')){const a=charData.boxes[d.tab];a.splice(a.indexOf(d),1);el.remove();sfx('del')}}}
 else d.nodes.forEach(n=>n&&by.appendChild(n));
 boxLayouts.set(el,s);
 if (s.w >= 680) el.classList.add('wide-box');
 const ap=()=>{
  el.style.left=s.x+'px'; el.style.top=s.y+'px';
  el.style.setProperty('--box-width',s.w+'px');
  el.style.setProperty('--box-height',s.h+'px');
  el.style.setProperty('--flow-height',s.flowH ? s.flowH+'px' : 'auto');
  el.style.setProperty('--flow-order',s.order || 0);
  el.classList.toggle('min',!!s.min);
 };ap();
 bx.querySelector('.mn').onclick=()=>{s.min=s.min?0:1;ap();sfx('min');saveBoxes()};
 bx.addEventListener('pointerdown',e=>{
  if(MOBL() || e.button!==0 || e.target.closest('button') || t.isContentEditable || (el.parentElement && el.parentElement.parentElement && el.parentElement.parentElement.id==='tab-main' && !el.classList.contains('custom')))return;
  const board=el.parentElement, flow=board.classList.contains('flow');
  const startX=e.clientX, startY=e.clientY, left=el.offsetLeft, top=el.offsetTop;
  el.style.zIndex=++BZ; el.classList.add('dragging'); bx.setPointerCapture(e.pointerId);
  function move(ev){
   if(flow)return;
   s.x=Math.max(0,Math.min(board.clientWidth-el.offsetWidth, left+ev.clientX-startX));
   s.y=Math.max(0,top+ev.clientY-startY);
   el.style.left=s.x+'px'; el.style.top=s.y+'px';
  }
  function end(ev){
   bx.removeEventListener('pointermove',move); bx.removeEventListener('lostpointercapture',end);
   el.classList.remove('dragging');
   if(flow && ev.type==='pointerup')reorderBox(board,el,ev.clientX,ev.clientY);
   bx.removeEventListener('pointerup',end);
   if(!flow)saveBoxes();
  }
  bx.addEventListener('pointermove',move); bx.addEventListener('pointerup',end);
  bx.addEventListener('lostpointercapture',end); e.preventDefault(); sfx('box');
 });
 // Só o redimensionamento manual escreve width/height diretamente no elemento.
 new MutationObserver(()=>{
  if(!el.style.width && !el.style.height)return;
  const board=el.parentElement;
  if(!board || MOBL() || s.min)return;
  if(board.classList.contains('flow')){
   if(el.style.height)s.flowH=el.offsetHeight;
  }else{
   if(el.style.width)s.w=Math.min(el.offsetWidth,board.clientWidth-s.x);
   if(el.style.height)s.h=el.offsetHeight;
  }
  el.style.removeProperty('width'); el.style.removeProperty('height'); ap();
  clearTimeout(BT); BT=setTimeout(saveBoxes,400);
 }).observe(el,{attributes:true,attributeFilter:['style']});
 return el}
function addBox(tab){charData.boxes=charData.boxes||{};const a=charData.boxes[tab]=charData.boxes[tab]||[],d={id:'c'+Date.now(),tab,t:'Nova caixa',txt:'',ic:pick(['poke-ball','great-ball','ultra-ball','premier-ball']),x:60+a.length*28,y:60+a.length*28,w:340,h:260,min:0};a.push(d);$(tab).querySelector('.board').appendChild(mkBox(d,true));sfx('ok')}
function renderCustom(){document.querySelectorAll('.box.custom').forEach(e=>e.remove());charData.boxes=charData.boxes||{};WINS.forEach(([id])=>(charData.boxes[id]||[]).forEach(d=>{d.tab=id;$(id).querySelector('.board').appendChild(mkBox(d,true))}))}
function resetBoxes(){if(!cur||!DEFS[cur])return;const wb=$(cur).querySelector('.board');DEFS[cur].forEach(d=>delete LAY[d.id]);wb.querySelectorAll('.box:not(.custom)').forEach(b=>b.remove());[...DEFS[cur]].reverse().forEach(d=>wb.prepend(mkBox(d)));saveBoxes();sfx('ok')}
function minAll(tab,btn){const bs=[...$(tab).querySelectorAll('.board .box')],allMin=bs.length&&bs.every(b=>b.classList.contains('min'));bs.forEach(b=>{if(b.classList.contains('min')==allMin)b.querySelector('.mn').click()});if(btn)btn.innerHTML=allMin?'<i class="fas fa-compress"></i> Minimizar tudo':'<i class="fas fa-expand"></i> Expandir tudo'}
function initBoxes(){const C={},cl=(s,c)=>document.querySelector(s).closest(c),B=(id,t,ic,x,y,w,h,nodes,cls)=>({id,t,ic,x,y,w,h,nodes,cls});
 WINS.forEach(([id])=>{const w=$(id),wb=w.querySelector('.wb');C[id]=[...wb.children];
  w.querySelector('.bar button').insertAdjacentHTML('beforebegin',`<img class="deco" src="img/field/${DECO[id]}.png" alt="" onerror="this.remove()"><button class="add" onclick="addBox('${id}')"><i class="fas fa-plus"></i> Nova caixa</button><button class="add sm" onclick="resetBoxes()" title="Reorganizar as caixas para o modo padrão"><i class="fas fa-table-cells-large"></i> Padrão</button><button class="add sm" onclick="minAll('${id}',this)" title="Minimizar ou expandir todas as caixas"><i class="fas fa-compress"></i> Minimizar tudo</button>`);
  if([25,143,94].includes(DECO[id])){
   const icon=w.querySelector('.bar .deco');
   icon.dataset.animatedSrc='img/field/'+DECO[id]+'.webp';
   FieldDesk.animateOnIntent(w.querySelector('.bar'),icon);
  }
 });
 const au=document.createElement('div');au.className='card';
 au.innerHTML=`<label><input type="checkbox" id="au-m" ${AU.m?'checked':''}> Música de fundo</label><input type="range" id="au-mv" min="0" max="1" step=".05" value="${AU.mv}"><label><input type="checkbox" id="au-s" ${AU.s?'checked':''}> Efeitos sonoros</label><input type="range" id="au-sv" min="0" max="1" step=".05" value="${AU.sv}"><div id="au-pl"></div>`;
 au.querySelector('#au-m').onchange=e=>{AU.m=+e.target.checked;saveAu();applyAu()};au.querySelector('#au-s').onchange=e=>{AU.s=+e.target.checked;saveAu()};
 au.querySelector('#au-mv').oninput=e=>{AU.mv=+e.target.value;bgm.volume=AU.mv;saveAu()};au.querySelector('#au-sv').oninput=e=>{AU.sv=+e.target.value;saveAu();sfx('click')};
 const t=C['tab-trainer'],p=C['tab-pokemon'],i=C['tab-inventory'],tr=C['tab-traits'],sv=C['tab-save'][0].children;
 DEFS={'tab-combat':[],'tab-main':[B('b-me2','Treinador','poke-ball',16,16,340,430,[$('char-avatar-preview'),imgUpNode(cl('#char-img','.input-group')),cl('#char-name','.input-group'),cl('#char-path','.grid-2')]),B('b-sp2','Especializações','great-ball',372,16,350,430,[cl('#specs-container','.card')]),B('b-at2','Atributos e Resistências','rare-candy',738,16,540,210,[$('saves'),$('attributes-container')]),B('b-sk2','Perícias','master-ball',738,242,540,330,[cl('#skills-container','.card')],'two')],
 'tab-trainer':[B('b-ft','Habilidades do Treinador','premier-ball',16,16,720,520,[t[0],t[1]]),B('b-tl','Talentos e Extras','rare-candy',752,16,440,520,t.slice(3)),B('b-us','Usos e descansos','potion',16,552,720,260,[usosNode()])],
 'tab-pokemon':[B('b-party','Party','poke-ball',16,16,1060,300,[pkPartyNode(p[2])]),B('b-box','PC / Box','great-ball',16,332,1060,400,[pkBoxNode()])],
 'tab-inventory':[B('b-il','Mochila','poke-ball',16,16,1000,620,[invNode(i[1])])],
 'tab-traits':[B('b-hi2','História','premier-ball',16,16,430,200,[traitNode('hist',tr[0],'Escreva um trecho da história e aperte Enter para adicionar...')],'auto'),B('b-pe2','Personalidade','great-ball',462,16,430,200,[traitNode('pers',tr[1],'Escreva um traço (ideais, laços, defeitos...) e aperte Enter para adicionar...')],'auto'),B('b-ac2','Conquistas','master-ball',908,16,470,200,[achNode()],'auto')],
 'tab-save':[B('b-vi','Personalização Visual','ultra-ball',16,16,380,210,[sv[0]]),B('b-bl','Computador do Bill','master-ball',412,16,380,430,[sv[1]]),B('b-au','Áudio','rare-candy',808,16,370,270,[au])]};
 statsInit();
 WINS.forEach(([id])=>{const wb=$(id).querySelector('.wb');wb.innerHTML='';wb.classList.add('board');observeBoard(wb);DEFS[id].forEach(d=>wb.appendChild(mkBox(d)))})}

