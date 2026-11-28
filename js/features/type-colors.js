// js/features/type-colors.js — Cores de tipo (como nos jogos) em degradê, usadas em todo o site
/* Fonte única das cores: gera o CSS dos selos de tipo (.t-<tipo>) e das variáveis --c1/--c2
   usadas pelos cartões de golpes, Pokémon e lista de espécies (classe .tyc + tyS()). */
const TYC={normal:'#A8A77A',fire:'#EE8130',water:'#6390F0',electric:'#F7D02C',grass:'#7AC74C',ice:'#96D9D6',fighting:'#C22E28',poison:'#A33EA1',ground:'#E2BF65',flying:'#A98FF3',psychic:'#F95587',bug:'#A6B91A',rock:'#B6A136',ghost:'#735797',dragon:'#6F35FC',dark:'#705746',steel:'#B7B7CE',fairy:'#D685AD'};
const tyMix=(h,t,a)=>{const n=parseInt(h.slice(1),16),c=[n>>16,n>>8&255,n&255].map(v=>Math.round(v+(t-v)*a));return'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('')};
function tyLum(hex) {
 const rgb = hex.slice(1).match(/../g).map(channel => {
  const v = parseInt(channel,16)/255;
  return v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4;
 });
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
function tyContrast(a,b) {
 const x=tyLum(a), y=tyLum(b);
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
function tyStop(stop,ink) {
 const toward=ink==='#ffffff' ? 0 : 255;
 while (tyContrast(stop,ink)<4.6) stop=tyMix(stop,toward,.06);
 return stop;
}
/* estilo inline com as cores do tipo principal e do secundário (ou um tom mais escuro do principal) */
const tyS=t=>{t=(Array.isArray(t)?t:[t]).filter(x=>TYC[x]);if(!t.length)t=['normal'];const a=TYC[t[0]],b=t[1]?TYC[t[1]]:tyMix(a,0,.35);return`style="--c1:${a};--c2:${b}"`};
(()=>{let css='';for(const k in TYC){const base=TYC[k];
 const ink=tyContrast(base,'#18251e')>tyContrast(base,'#ffffff')?'#18251e':'#ffffff';
 const l=tyStop(tyMix(base,255,.18),ink),d=tyStop(tyMix(base,0,.14),ink);
 css+=`.t-${k}{background:linear-gradient(180deg,${l},${d})!important;color:${ink}!important;text-shadow:none!important;box-shadow:inset 0 0 0 1px #ffffff55,0 1px 2px #0004;border:0!important}`;
  css+=`.chip.t-${k}{opacity:1}.chip.t-${k}.sel,.chip.t-${k}:hover{opacity:1;box-shadow:0 0 0 2px #fff,0 0 0 4px #304a40}`}
 const st=document.createElement('style');st.id='type-colors';st.textContent=css;document.head.appendChild(st)})();
