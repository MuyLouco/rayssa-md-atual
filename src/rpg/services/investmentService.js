import { INVESTMENT_PLANS, getInvestmentPlan } from "../config/investments.config.js";
import { saveData } from "./persistenceService.js";

function ensureInvestmentState(player){
  player.investments ||= [];
  if(!Array.isArray(player.investments)) player.investments=[];
  return player.investments;
}
function activeInvestmentFor(player,key){
  return ensureInvestmentState(player).find(i=>i.planKey===key && !i.claimed);
}
function investedPrincipal(player){
  return ensureInvestmentState(player).filter(i=>!i.claimed).reduce((s,i)=>s+Number(i.amount||0),0);
}
function maturedAmount(inv){
  return Math.floor(Number(inv.amount||0) * (1 + Number(inv.yieldPct||0)/100));
}
async function invest(player,plan,amount,{save=true}={}){
  ensureInvestmentState(player);
  if((player.progression?.level||1) < plan.level) return {ok:false,reason:"level",level:plan.level};
  if(activeInvestmentFor(player,plan.key)) return {ok:false,reason:"active"};
  const value=Math.floor(Number(amount)||0);
  if(value<plan.min || value>plan.max) return {ok:false,reason:"range",min:plan.min,max:plan.max};
  if((player.economy?.bank||0) < value) return {ok:false,reason:"bank"};
  player.economy.bank -= value;
  const now=Date.now();
  const record={
    id:`inv_${now}_${Math.random().toString(36).slice(2,8)}`,
    planKey:plan.key, planName:plan.name, amount:value, yieldPct:plan.yieldPct,
    startedAt:now, maturesAt:now + plan.hours*60*60*1000, claimed:false
  };
  player.investments.push(record);
  if(save) await saveData({critical:true});
  return {ok:true,investment:record};
}
async function claimInvestment(player,idOrIndex,{save=true}={}){
  const list=ensureInvestmentState(player);
  let inv=null;
  const raw=String(idOrIndex||"");
  if(/^\d+$/.test(raw)) inv=list.filter(i=>!i.claimed)[Number(raw)-1]||null;
  else inv=list.find(i=>i.id===raw)||null;
  if(!inv || inv.claimed) return {ok:false,reason:"notFound"};
  if(Date.now() < Number(inv.maturesAt||0)) return {ok:false,reason:"notReady",until:inv.maturesAt};
  const total=maturedAmount(inv);
  const profit=Math.max(0,total-Number(inv.amount||0));
  player.economy.bank += total;
  player.economy.totalEarned += profit;
  player.economy.netProfit += profit;
  inv.claimed=true;
  inv.claimedAt=Date.now();
  inv.returned=total;
  if(save) await saveData({critical:true});
  return {ok:true,investment:inv,total,profit};
}
export { ensureInvestmentState, activeInvestmentFor, investedPrincipal, maturedAmount, invest, claimInvestment, INVESTMENT_PLANS, getInvestmentPlan };