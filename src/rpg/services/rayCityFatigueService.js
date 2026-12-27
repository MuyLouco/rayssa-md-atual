import { randInt } from "../utils/random.js";
import { saveData } from "./persistenceService.js";
import { removeGold } from "./financeService.js";
import { PROPERTIES } from "../config/gameplay.config.js";

const ENERGY_DRAIN={
  work:[5,8],profession:[5,8],fishing:[3,6],mining:[6,10],woodcutting:[6,9],explore:[5,10],robbery:[5,9]
};
const HUNGER_DRAIN={
  work:[2,4],profession:[2,4],fishing:[2,3],mining:[3,5],woodcutting:[3,5],explore:[3,6],robbery:[2,4]
};
const HEAVY=new Set(["work","profession","mining","woodcutting","explore","robbery"]);
const REST_MINUTES=5, REST_RECOVERY=40;
const HOTEL_PLANS=[
  {key:"simples",name:"Quarto Simples",price:1500,minutes:2,recovery:50},
  {key:"confortavel",name:"Quarto Confortável",price:3500,minutes:1,recovery:75,effect:{type:"energy_saver",reductionPct:15,minutes:15}},
  {key:"suite",name:"Suíte da City",price:7000,minutes:1,recovery:100,effect:{type:"energy_saver",reductionPct:30,minutes:25}},
];

const clamp=v=>Math.max(0,Math.min(100,Math.floor(Number(v)||0)));
function ensureRayCityState(player){
  player.rayCity ||= {};
  if(!Number.isFinite(player.rayCity.energyPct))player.rayCity.energyPct=100;
  if(!Number.isFinite(player.rayCity.hungerPct))player.rayCity.hungerPct=100;
  player.rayCity.energyPct=clamp(player.rayCity.energyPct);
  player.rayCity.hungerPct=clamp(player.rayCity.hungerPct);
  player.rayCity.effects ||= {};
  player.rayCity.rest ||= {until:0,recovery:0,kind:null,hotelEffect:null};
  finishRestIfReady(player);
  cleanupEffects(player);
  return player.rayCity;
}
function cleanupEffects(player){
  const s=player.rayCity;if(!s?.effects)return;
  for(const [k,e] of Object.entries(s.effects))if(!e?.until||e.until<=Date.now())delete s.effects[k];
}
function finishRestIfReady(player){
  const s=player.rayCity,r=s?.rest;if(!r?.until||r.until>Date.now())return false;
  s.energyPct=Math.min(100,clamp(s.energyPct)+Number(r.recovery||0));
  if(r.hotelEffect)applyEffectRaw(s,r.hotelEffect);
  s.rest={until:0,recovery:0,kind:null,hotelEffect:null};
  return true;
}
function getCondition(player){const s=ensureRayCityState(player);return {energyPct:s.energyPct,hungerPct:s.hungerPct};}
function activeRest(player){
  const s=ensureRayCityState(player),r=s.rest;
  return r?.until>Date.now()?{active:true,until:r.until,remainingMs:r.until-Date.now(),kind:r.kind}: {active:false};
}
function effectFor(player,type){
  const s=ensureRayCityState(player),e=s.effects?.[type];
  return e&&e.until>Date.now()?e:null;
}
function applyEffectRaw(s,e){
  const current=s.effects?.[e.type];
  // não acumula: mantém o melhor percentual e, para efeito igual/melhor, renova até o maior vencimento.
  if(current&&current.until>Date.now()){
    if(Number(current.reductionPct)>Number(e.reductionPct))return current;
  }
  s.effects[e.type]={type:e.type,reductionPct:e.reductionPct,until:Date.now()+e.minutes*60000};
  return s.effects[e.type];
}
function applyEffect(player,e){if(!e)return null;const s=ensureRayCityState(player);return applyEffectRaw(s,e);}
function activityBlocked(player,activityKey){
  const s=ensureRayCityState(player),rest=activeRest(player);
  if(rest.active)return {blocked:true,reason:"resting",until:rest.until,kind:rest.kind};
  if(s.energyPct<=15)return {blocked:true,reason:"energy"};
  if(HEAVY.has(activityKey)&&s.hungerPct<=10)return {blocked:true,reason:"hunger"};
  return {blocked:false};
}
function fatigueBlocked(player,activityKey="work"){return activityBlocked(player,activityKey);}
function drainFatigue(player,activityKey){
  const s=ensureRayCityState(player);
  const [emin,emax]=ENERGY_DRAIN[activityKey]||[5,9], [hmin,hmax]=HUNGER_DRAIN[activityKey]||[2,4];
  let energy=randInt(emin,emax),hunger=randInt(hmin,hmax);
  const eBuff=effectFor(player,"energy_saver"),hBuff=effectFor(player,"hunger_saver");
  if(eBuff)energy=Math.max(1,Math.ceil(energy*(1-eBuff.reductionPct/100)));
  if(hBuff)hunger=Math.max(1,Math.ceil(hunger*(1-hBuff.reductionPct/100)));
  // fome baixa não vira "segunda energia": ela aumenta o cansaço.
  if(s.hungerPct<=10)energy=Math.ceil(energy*1.35);
  else if(s.hungerPct<=25)energy=Math.ceil(energy*1.18);
  s.energyPct=Math.max(0,s.energyPct-energy);s.hungerPct=Math.max(0,s.hungerPct-hunger);s.lastDrainAt=Date.now();
  return {energy,hunger,energyPct:s.energyPct,hungerPct:s.hungerPct};
}
function restoreFatigue(player,item){
  const s=ensureRayCityState(player);
  const eMin=Number(item.fatigueMin??0),eMax=Number(item.fatigueMax??eMin),hMin=Number(item.hungerMin??0),hMax=Number(item.hungerMax??hMin);
  const energyAmount=eMax>0?randInt(eMin,eMax):0,hungerAmount=hMax>0?randInt(hMin,hMax):0;
  const before={energyPct:s.energyPct,hungerPct:s.hungerPct};
  s.energyPct=Math.min(100,s.energyPct+energyAmount);s.hungerPct=Math.min(100,s.hungerPct+hungerAmount);
  const effect=applyEffect(player,item.effect);s.lastFoodAt=Date.now();
  return {energy:s.energyPct-before.energyPct,hunger:s.hungerPct-before.hungerPct,before,after:{energyPct:s.energyPct,hungerPct:s.hungerPct},effect};
}
async function startFreeRest(player){
  const s=ensureRayCityState(player),r=activeRest(player);
  if(r.active)return {ok:false,reason:"already",...r};
  if(s.energyPct>=100)return {ok:false,reason:"full"};
  const prop=PROPERTIES.find(x=>x.key===player.rayCity?.property?.key);
  const recovery=Math.min(100,Math.round(REST_RECOVERY*(1+Number(prop?.restBonusPct||0)/100)));
  s.rest={until:Date.now()+REST_MINUTES*60000,recovery,kind:"descanso",hotelEffect:null};
  await saveData({critical:true});return {ok:true,minutes:REST_MINUTES,recovery,until:s.rest.until};
}
function hotelPlan(q){
  const raw=String(q||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  if(/^\d+$/.test(raw))return HOTEL_PLANS[Number(raw)-1]||null;
  return HOTEL_PLANS.find(x=>x.key===raw||x.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").includes(raw))||null;
}
async function startHotel(player,plan,{groupId}={}){
  const s=ensureRayCityState(player),r=activeRest(player);
  if(r.active)return {ok:false,reason:"already",...r};
  if(s.energyPct>=100)return {ok:false,reason:"full"};
  const paid=await removeGold(null,player,plan.price,{reason:"hotel",category:"needs",groupId,save:false});
  if(!paid.ok)return {ok:false,reason:"gold",price:plan.price};
  // Se já existe um efeito melhor ativo, a hospedagem recupera energia, mas não renova/empilha o buff.
  let hotelEffect=plan.effect||null;
  const current=effectFor(player,"energy_saver");
  if(current&&hotelEffect&&Number(current.reductionPct)>=Number(hotelEffect.reductionPct))hotelEffect=null;
  s.rest={until:Date.now()+plan.minutes*60000,recovery:plan.recovery,kind:"hotel",hotelEffect};
  await saveData({critical:true});return {ok:true,plan,until:s.rest.until};
}
export {ENERGY_DRAIN,HUNGER_DRAIN,HOTEL_PLANS,ensureRayCityState,getCondition,fatigueBlocked,activityBlocked,drainFatigue,restoreFatigue,activeRest,startFreeRest,hotelPlan,startHotel,effectFor};
