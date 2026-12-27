// Missões diárias: três são escolhidas de forma estável para cada jogador/dia.

export const DAILY_MISSION_POOL = [
  { id: "active_3", title: "Dia produtivo", emoji: "⚡", event: "activity", goal: 3, rewardGold: 350, rewardXp: 35 },
  { id: "active_5", title: "Sem descanso", emoji: "🔥", event: "activity", goal: 5, rewardGold: 600, rewardXp: 55 },
  { id: "earn_700", title: "Fazendo dinheiro", emoji: "💰", event: "gold_earned", goal: 700, rewardGold: 400, rewardXp: 40 },
  { id: "earn_1400", title: "Caixa cheio", emoji: "🏦", event: "gold_earned", goal: 1_400, rewardGold: 750, rewardXp: 65 },
  { id: "work_2", title: "Mão na massa", emoji: "💼", event: "work", goal: 2, rewardGold: 320, rewardXp: 35 },
  { id: "explore_2", title: "Olho no mapa", emoji: "🧭", event: "explore", goal: 2, rewardGold: 320, rewardXp: 35 },
  { id: "profession_2", title: "Turno completo", emoji: "🧑‍💼", event: "profession", goal: 2, rewardGold: 500, rewardXp: 50 },
];

export const DAILY_MISSION_COUNT = 3;

export const ACHIEVEMENTS = [
  { id: "first_money", title: "Primeiro salário", emoji: "🪙", description: "Ganhe 500 Gold no total", rewardGold: 250, check: (p) => p.economy.totalEarned >= 500 },
  { id: "busy", title: "Sem preguiça", emoji: "💼", description: "Trabalhe 10 vezes", rewardGold: 700, check: (p) => (p.activities.work?.totalUses || 0) >= 10 },
  { id: "explorer", title: "Pé na estrada", emoji: "🧭", description: "Explore 10 vezes", rewardGold: 700, check: (p) => (p.activities.explore?.totalUses || 0) >= 10 },
  { id: "professional", title: "Profissional dedicado", emoji: "🏅", description: "Complete 10 expedientes", rewardGold: 1_200, check: (p) => (p.profession?.totalShifts || 0) >= 10 },
  { id: "rich", title: "Patrimônio respeitável", emoji: "💎", description: "Junte 10.000 Gold", rewardGold: 1_500, check: (p) => (p.economy.wallet + p.economy.bank) >= 10_000 },
  { id: "mission_master", title: "Caçador de missões", emoji: "🎯", description: "Resgate 10 missões", rewardGold: 2_500, check: (p) => (p.missions?.totalClaimed || 0) >= 10 },
];
