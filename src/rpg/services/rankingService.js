// ════════════════════════════════════════════════════════
//   RPG — services/rankingService.js
//   Rankings locais (por grupo): Gold, nível e ladrões.
// ════════════════════════════════════════════════════════

function buildRanking(group, type = "gold", limit = 10) {
  const players = Object.values(group.players || {});
  let sorted;
  switch (type) {
    case "level":
      sorted = players.sort((a, b) => b.progression.level - a.progression.level || b.progression.totalXp - a.progression.totalXp);
      break;
    case "thief":
      sorted = players.sort((a, b) => b.crime.totalStolen - a.crime.totalStolen);
      break;
    case "bank":
      sorted = players.sort((a, b) => b.economy.bank - a.economy.bank);
      break;
    case "gold":
    default:
      sorted = players.sort((a, b) => (b.economy.wallet + b.economy.bank) - (a.economy.wallet + a.economy.bank));
      break;
  }
  return sorted.slice(0, limit);
}

function buildActivityRanking(group, activityKey, limit = 10) {
  const players = Object.values(group.players || {}).filter((p) => p.activities[activityKey]);
  return players
    .sort((a, b) => b.activities[activityKey].totalGold - a.activities[activityKey].totalGold)
    .slice(0, limit);
}

export { buildRanking, buildActivityRanking };
