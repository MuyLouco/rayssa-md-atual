import { getOrCreateGroup } from "./groupService.js";
import { saveData } from "./persistenceService.js";

const PLAYER_MIN_GAP_MS=3*60*1000;
const GROUP_MIN_GAP_MS=4*60*1000;
const PLAYER_ACTION_GAP=3;
const GROUP_ACTION_MIN=7;
const GROUP_ACTION_MAX=12;

const GENERAL_TIPS=[
  {id:"shop_mining",contexts:["mining","general"],text:p=>`Quer uma picareta melhor? Use ${p}loja mineracao para ver as ferramentas de mineração.`},
  {id:"shop_fishing",contexts:["fishing","general"],text:p=>`Quer melhorar seu equipamento de pesca? Confira ${p}loja pesca.`},
  {id:"shop_wood",contexts:["woodcutting","general"],text:p=>`Quer um machado melhor? Use ${p}loja lenha para ver as opções.`},
  {id:"collection_mining",contexts:["mining"],text:p=>`Quer acompanhar os minérios que já encontrou? Use ${p}colecao mineracao.`},
  {id:"collection_fishing",contexts:["fishing"],text:p=>`Seus peixes descobertos ficam registrados em ${p}colecao pesca.`},
  {id:"collection_wood",contexts:["woodcutting"],text:p=>`Quer ver as madeiras que já descobriu? Use ${p}colecao lenha.`},
  {id:"workshop",contexts:["mining","fishing","woodcutting","general"],text:p=>`Ferramentas podem ser reparadas, melhoradas e receber manutenção. Confira ${p}oficina.`},
  {id:"maintenance",contexts:["mining","fishing","woodcutting"],text:p=>`Não precisa esperar a ferramenta quebrar. Use ${p}manutencao para cuidar dela antes.`},
  {id:"foods",contexts:["work","mining","fishing","woodcutting","general"],text:p=>`Precisando recuperar a fome ou energia? Veja os alimentos em ${p}loja alimentos e use com ${p}usar <alimento>.`},
  {id:"properties",contexts:["work","mining","fishing","woodcutting","general"],text:p=>`Quer ter patrimônio e espaço de depósito na City? Confira ${p}imoveis.`},
  {id:"storage",contexts:["mining","fishing","woodcutting"],text:p=>`Já possui um imóvel? Use ${p}deposito para guardar recursos e equipamentos.`},
  {id:"sell_resources",contexts:["mining","fishing","woodcutting"],text:p=>`Acumulou recursos na mochila? Use ${p}venderrecursos para vender à City. Quanto maior a carga, melhor o valor da venda.`},
  {id:"recycle",contexts:["mining","fishing","woodcutting"],text:p=>`Pedra, serragem e outros resíduos não são vendidos. Junte alguns e leve à Central com ${p}reciclar.`},
  {id:"orders",contexts:["mining","fishing","woodcutting"],text:p=>`Antes de vender tudo, confira ${p}pedidoscity. A City pode estar pagando melhor por algum recurso específico.`},
  {id:"achievements",contexts:["work","mining","fishing","woodcutting","general"],text:p=>`Você desbloqueia objetivos enquanto joga. Use ${p}conquistas para acompanhar.`},
  {id:"titles",contexts:["general"],text:p=>`Conquistas podem liberar títulos para o perfil. Veja os seus em ${p}titulos.`},
];

function ensurePlayerTips(player){
  player.rayCity ||= {};
  player.rayCity.tips ||= {enabled:true,actionCount:0,lastTipAt:0,lastTipAction:0,seen:{},cycles:{hunger:0,energy:0}};
  const s=player.rayCity.tips;
  if(typeof s.enabled!=="boolean")s.enabled=true;
  s.actionCount=Number(s.actionCount||0);s.lastTipAt=Number(s.lastTipAt||0);s.lastTipAction=Number(s.lastTipAction||0);
  s.seen ||= {};s.cycles ||= {hunger:0,energy:0};
  return s;
}
function ensureGroupTips(group){
  group.rayCity ||= {};
  group.rayCity.tips ||= {actionCount:0,lastTipAt:0,nextAt:GROUP_ACTION_MIN,seen:{}};
  const s=group.rayCity.tips;
  s.actionCount=Number(s.actionCount||0);s.lastTipAt=Number(s.lastTipAt||0);s.nextAt=Number(s.nextAt||GROUP_ACTION_MIN);s.seen ||= {};
  return s;
}
function weightedPick(list,seen){
  if(!list.length)return null;
  const pool=[];
  for(const x of list){
    const n=Number(seen[x.id]||0);
    const weight=n===0?5:n===1?3:1;
    for(let i=0;i<weight;i++)pool.push(x);
  }
  return pool[Math.floor(Math.random()*pool.length)]||list[0];
}
function contextualCandidates(context){
  return GENERAL_TIPS.filter(x=>x.contexts.includes(context)||x.contexts.includes("general"));
}
async function afterRpgAction(ctx,player,{context="general",forceTip=null,allowCollective=true}={}){
  const now=Date.now(),ps=ensurePlayerTips(player);
  if(!ps.enabled)return {individual:null,collective:null};
  ps.actionCount++;

  let individual=null;
  const enoughActions=ps.actionCount-ps.lastTipAction>=PLAYER_ACTION_GAP;
  const enoughTime=now-ps.lastTipAt>=PLAYER_MIN_GAP_MS;
  if(forceTip && enoughTime){
    individual=forceTip;
  }else if(enoughActions&&enoughTime&&Math.random()<0.34){
    const tip=weightedPick(contextualCandidates(context),ps.seen);
    if(tip){individual=tip.text(ctx.prefixo);ps.seen[tip.id]=Number(ps.seen[tip.id]||0)+1;}
  }
  if(individual){ps.lastTipAt=now;ps.lastTipAction=ps.actionCount;}

  let collective=null;
  if(allowCollective){
    const group=await getOrCreateGroup(ctx.jid),gs=ensureGroupTips(group);
    gs.actionCount++;
    if(gs.actionCount>=gs.nextAt && now-gs.lastTipAt>=GROUP_MIN_GAP_MS){
      const tip=weightedPick(GENERAL_TIPS,gs.seen);
      if(tip){
        collective=`💡 *DICA DA CITY*\n\n${tip.text(ctx.prefixo)}`;
        gs.seen[tip.id]=Number(gs.seen[tip.id]||0)+1;
        gs.lastTipAt=now;gs.actionCount=0;
        gs.nextAt=GROUP_ACTION_MIN+Math.floor(Math.random()*(GROUP_ACTION_MAX-GROUP_ACTION_MIN+1));
      }
    }
  }
  await saveData({critical:false});
  return {individual,collective};
}
async function noteRecovery(player,type){
  const s=ensurePlayerTips(player);
  if(type==="hunger"||type==="energy")s.cycles[type]=Number(s.cycles[type]||0)+1;
  await saveData({critical:false});
}
async function setTipsEnabled(player,enabled){
  ensurePlayerTips(player).enabled=Boolean(enabled);
  await saveData({critical:true});
}
export {ensurePlayerTips,ensureGroupTips,afterRpgAction,noteRecovery,setTipsEnabled};
