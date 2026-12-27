// RAY CITY — XP acumulativo. O XP total nunca zera ao subir de nível.
export const xpConfig = {
  migrationMaxLevel: 25,

  // XP TOTAL necessário para alcançar um nível.
  totalXpForLevel(level) {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    if (lv <= 1) return 0;
    // Curva amigável no começo e progressivamente mais exigente.
    // XP é acumulativo: chegar ao nível 6, por exemplo, exige 600 XP TOTAL.
    const early = [0, 0, 60, 150, 270, 420, 600];
    if (lv <= 6) return early[lv];
    // A partir do 7, cada nível pede um pouco mais que o anterior.
    const n = lv - 6;
    return Math.floor(600 + 210 * n + 28 * n * n);
  },

  levelFromTotalXp(totalXp) {
    const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
    let level = 1;
    while (level < 1000 && xp >= this.totalXpForLevel(level + 1)) level += 1;
    return level;
  },
};
export default xpConfig;
