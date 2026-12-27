// RAY CITY — equipamentos de roubo e proteção.

export const WEAPON_ITEMS = {
  bastao: { key:"bastao", name:"Bastão", price:7_500, weightKg:1.2, rank:1 },
  faca: { key:"faca", name:"Faca", price:20_000, weightKg:0.6, rank:2 },
  facao: { key:"facao", name:"Facão", price:55_000, weightKg:1.1, rank:3 },
  espada: { key:"espada", name:"Espada", price:140_000, weightKg:2.4, rank:4 },
  katana: { key:"katana", name:"Katana", price:350_000, weightKg:2.0, rank:5 },
};

export const DEFENSE_ITEMS = {
  bolsa_discreta: { key:"bolsa_discreta", name:"Bolsa Discreta", price:6_000, weightKg:0.5, rank:1 },
  mochila_antifurto: { key:"mochila_antifurto", name:"Mochila Antifurto", price:17_500, weightKg:1.5, rank:2 },
  colete_reforcado: { key:"colete_reforcado", name:"Colete Reforçado", price:50_000, weightKg:3.0, rank:3 },
  escudo: { key:"escudo", name:"Escudo", price:125_000, weightKg:5.0, rank:4 },
  escudo_pesado: { key:"escudo_pesado", name:"Escudo Pesado", price:320_000, weightKg:7.0, rank:5 },
};

export const TEMP_PROTECTIONS = [
  { key:"15m", minutes:15, price:20_000 },
  { key:"30m", minutes:30, price:45_000 },
  { key:"1h", minutes:60, price:100_000 },
  { key:"3h", minutes:180, price:280_000 },
];

export default { WEAPON_ITEMS, DEFENSE_ITEMS, TEMP_PROTECTIONS };
