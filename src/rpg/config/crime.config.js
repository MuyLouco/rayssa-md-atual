export const crimeConfig = {
  beginnerMaxLevel: 5,
  robbery: {
    baseSuccessChance: 50,
    minChance: 20,
    maxChance: 80,
    cooldownMinutes: 5,
    victimAttemptShieldMinutes: 2,
    victimSuccessShieldMinutes: 5,
    stealPercent: { min: 3, max: 12 },
  },
  tempProtectionCooldownMinutes: 30,
};
export default crimeConfig;
