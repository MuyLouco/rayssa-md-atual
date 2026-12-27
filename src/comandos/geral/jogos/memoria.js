import { ARCADE_BASE_CSS, createHtmlGameCommand } from "./_htmlGame.js";

export const MEMORY_HTML = `<style>
${ARCADE_BASE_CSS}
.memory-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}
.memory-card{aspect-ratio:1;border:1px solid rgba(255,255,255,.12);border-radius:12px;background:rgba(255,255,255,.07);color:#fff;font-size:30px;display:flex;align-items:center;justify-content:center;transition:transform .18s,background .18s}
.memory-card:active{transform:scale(.96)}
.memory-card.open{background:rgba(124,84,227,.28);border-color:rgba(158,133,255,.55)}
.memory-card.match{background:rgba(0,168,132,.25);border-color:rgba(0,198,155,.55)}
.memory-card .back{opacity:.35;font-size:22px}
.memory-footer{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-top:12px}
.memory-info{font:10px monospace;color:rgba(255,255,255,.48)}
</style>
<body>
<div class="wrap">
  <div class="card">
    <div class="head">
      <div>
        <div class="brand">RAYSSA ARCADE</div>
        <div class="title">MEMORY MATCH</div>
      </div>
      <div class="stats">
        <div><div class="label">JOGADAS</div><div class="value" id="moves">0</div></div>
        <div><div class="label">PARES</div><div class="value" id="pairs">0/8</div></div>
      </div>
    </div>

    <div class="main">
      <div class="memory-grid" id="game"></div>

      <div class="memory-footer">
        <div class="memory-info" id="status">ENCONTRE OS 8 PARES</div>
        <button class="button primary" id="reset">REINICIAR</button>
      </div>
    </div>
  </div>
</div>

<script>
const emojis=['🎮','🎯','🎪','🎨','🎭','🎵','🎲','🎸'];
let cards=[],flipped=[],matched=[],moves=0,lock=false;

const gameEl=document.getElementById('game');
const movesEl=document.getElementById('moves');
const pairsEl=document.getElementById('pairs');
const statusEl=document.getElementById('status');

function shuffle(a){
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}

function resetGame(){
  cards=shuffle([...emojis,...emojis]);
  flipped=[];
  matched=[];
  moves=0;
  lock=false;
  statusEl.textContent='ENCONTRE OS 8 PARES';
  render();
}

function render(){
  gameEl.innerHTML='';

  cards.forEach((emoji,i)=>{
    const open=flipped.includes(i);
    const done=matched.includes(i);

    const btn=document.createElement('button');
    btn.className='memory-card'+(open?' open':'')+(done?' match':'');
    btn.disabled=done||lock;
    btn.innerHTML=(open||done)?emoji:'<span class="back">✦</span>';

    btn.addEventListener('pointerdown',e=>{
      e.preventDefault();
      flipCard(i);
    });

    gameEl.appendChild(btn);
  });

  movesEl.textContent=moves;
  pairsEl.textContent=(matched.length/2)+'/8';
}

function flipCard(i){
  if(lock||flipped.includes(i)||matched.includes(i))return;

  flipped.push(i);
  render();

  if(flipped.length!==2)return;

  moves++;
  lock=true;

  const [a,b]=flipped;

  if(cards[a]===cards[b]){
    matched.push(a,b);
    flipped=[];
    lock=false;
    statusEl.textContent='PAR ENCONTRADO ✨';
    render();

    if(matched.length===cards.length){
      setTimeout(()=>{
        statusEl.textContent='VOCÊ VENCEU EM '+moves+' JOGADAS 🏆';
      },180);
    }
    return;
  }

  statusEl.textContent='NÃO FOI DESSA VEZ';

  setTimeout(()=>{
    flipped=[];
    lock=false;
    statusEl.textContent='CONTINUE';
    render();
  },720);
}

document.getElementById('reset').addEventListener('pointerdown',e=>{
  e.preventDefault();
  resetGame();
});

resetGame();
</script>
</body>`;

export default createHtmlGameCommand({
  name: "memoria",
  commands: ["memoria", "memory", "memorymatch"],
  description: "Memory Match jogável dentro do WhatsApp.",
  html: MEMORY_HTML,
  submessageText: "RAYSSA • MEMORY MATCH",
  displayName: "Memory Match",
});
