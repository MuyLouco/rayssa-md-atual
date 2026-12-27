export const INVESTMENT_PLANS = [
  { key:"reserva", name:"Reserva City", level:5, hours:6, yieldPct:2, min:2_000, max:25_000 },
  { key:"renda", name:"Renda City", level:10, hours:12, yieldPct:4, min:10_000, max:75_000 },
  { key:"fundo", name:"Fundo Metropolitano", level:20, hours:24, yieldPct:7, min:25_000, max:150_000 },
];
export function getInvestmentPlan(q){
  const raw=String(q||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
  if(/^\d+$/.test(raw)) return INVESTMENT_PLANS[Number(raw)-1]||null;
  return INVESTMENT_PLANS.find(p=>p.key===raw||p.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").includes(raw))||null;
}
export default { INVESTMENT_PLANS, getInvestmentPlan };