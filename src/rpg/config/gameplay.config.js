// RAY CITY v9 — progressão, recursos, patrimônio e endgame.

export const TOOL_QUALITIES = [
  { key:"comum", name:"Comum", weight:62, wearMult:1.00, restoreMult:1.00 },
  { key:"boa", name:"Boa", weight:25, wearMult:0.90, restoreMult:0.96 },
  { key:"excelente", name:"Excelente", weight:10, wearMult:0.79, restoreMult:0.91 },
  { key:"perfeita", name:"Perfeita", weight:3, wearMult:0.68, restoreMult:0.86 },
];

export const TOOL_PERMANENT_WEAR = {
  repairsPerStep: 4,
  maxConditionLossPerStep: 2,
  minMaxCondition: 70,
  maintenanceUses: 16,
  maintenanceWearReductionPct: 35,
};

export const RAYCITY_RESOURCES = {
  // mineração
  carvao:{name:"Carvão",activity:"mining",category:"common",requiredRank:1,weightKg:0.7,baseValue:180},
  cobre:{name:"Cobre",activity:"mining",category:"common",requiredRank:2,weightKg:0.8,baseValue:260},
  ferro:{name:"Ferro",activity:"mining",category:"good",requiredRank:3,weightKg:0.9,baseValue:520},
  prata:{name:"Prata",activity:"mining",category:"good",requiredRank:5,weightKg:0.8,baseValue:820},
  ouro:{name:"Ouro",activity:"mining",category:"rare",requiredRank:7,weightKg:0.8,baseValue:1600},
  esmeralda:{name:"Esmeralda",activity:"mining",category:"rare",requiredRank:8,weightKg:0.3,baseValue:2200},
  rubi:{name:"Rubi",activity:"mining",category:"rare",requiredRank:9,weightKg:0.3,baseValue:2800},
  diamante:{name:"Diamante",activity:"mining",category:"legendary",requiredRank:10,weightKg:0.25,baseValue:5200},
  diamante_azul:{name:"Diamante Azul",activity:"mining",category:"legendary",requiredRank:13,weightKg:0.25,baseValue:7600},

  // pesca
  lambari:{name:"Lambari",activity:"fishing",category:"common",requiredRank:1,weightKg:0.25,baseValue:140},
  tilapia:{name:"Tilápia",activity:"fishing",category:"common",requiredRank:1,weightKg:0.7,baseValue:220},
  bagre:{name:"Bagre",activity:"fishing",category:"common",requiredRank:2,weightKg:0.9,baseValue:320},
  pacu:{name:"Pacu",activity:"fishing",category:"good",requiredRank:3,weightKg:1.0,baseValue:620},
  tucuna:{name:"Tucunaré",activity:"fishing",category:"good",requiredRank:5,weightKg:1.2,baseValue:900},
  dourado:{name:"Dourado",activity:"fishing",category:"rare",requiredRank:7,weightKg:1.5,baseValue:1800},
  pirarucu:{name:"Pirarucu",activity:"fishing",category:"rare",requiredRank:9,weightKg:2.0,baseValue:2600},
  peixe_dourado:{name:"Peixe Dourado",activity:"fishing",category:"legendary",requiredRank:12,weightKg:0.8,baseValue:6200},

  // lenha
  pinho:{name:"Pinho",activity:"woodcutting",category:"common",requiredRank:1,weightKg:1.0,baseValue:160},
  eucalipto:{name:"Eucalipto",activity:"woodcutting",category:"common",requiredRank:2,weightKg:1.0,baseValue:240},
  cedro:{name:"Cedro",activity:"woodcutting",category:"good",requiredRank:3,weightKg:1.1,baseValue:520},
  mogno:{name:"Mogno",activity:"woodcutting",category:"good",requiredRank:5,weightKg:1.1,baseValue:760},
  ipe:{name:"Ipê",activity:"woodcutting",category:"rare",requiredRank:7,weightKg:1.2,baseValue:1500},
  jacaranda:{name:"Jacarandá",activity:"woodcutting",category:"rare",requiredRank:9,weightKg:1.2,baseValue:2300},
  pau_brasil:{name:"Pau-Brasil",activity:"woodcutting",category:"legendary",requiredRank:12,weightKg:1.2,baseValue:5200},
};


export const RAYCITY_RESIDUES = {
  pedra:{name:"Pedra",activity:"mining",weightKg:0.8,recyclePoints:1},
  cascalho:{name:"Cascalho",activity:"mining",weightKg:0.6,recyclePoints:1},
  argila:{name:"Argila",activity:"mining",weightKg:0.7,recyclePoints:1},
  lata_velha:{name:"Lata Velha",activity:"fishing",weightKg:0.35,recyclePoints:1},
  plastico:{name:"Plástico",activity:"fishing",weightKg:0.20,recyclePoints:1},
  alga:{name:"Alga",activity:"fishing",weightKg:0.30,recyclePoints:1},
  graveto:{name:"Graveto",activity:"woodcutting",weightKg:0.45,recyclePoints:1},
  casca_arvore:{name:"Casca de Árvore",activity:"woodcutting",weightKg:0.55,recyclePoints:1},
  serragem:{name:"Serragem",activity:"woodcutting",weightKg:0.35,recyclePoints:1},
};
export const RESIDUE_CHANCE_PCT = {mining:42,fishing:38,woodcutting:42};

export const RESOURCE_POOLS = {
  mining:{
    common:["carvao","cobre"], good:["ferro","prata"], rare:["ouro","esmeralda","rubi"], legendary:["diamante","diamante_azul"]
  },
  fishing:{
    common:["lambari","tilapia","bagre"], good:["pacu","tucuna"], rare:["dourado","pirarucu"], legendary:["peixe_dourado"]
  },
  woodcutting:{
    common:["pinho","eucalipto"], good:["cedro","mogno"], rare:["ipe","jacaranda"], legendary:["pau_brasil"]
  },
};

export const ACTIVITY_RARE_EVENTS = {
  mining:[
    {key:"veio_exposto",name:"Veio exposto",chance:2.5,goldMult:1.22,wearMult:1.15,text:"Uma nova camada do veio ficou exposta durante a extração."},
    {key:"rocha_compacta",name:"Rocha compacta",chance:1.5,goldMult:1.08,wearMult:1.45,text:"A camada estava mais compacta e exigiu mais da ferramenta."},
  ],
  fishing:[
    {key:"cardume",name:"Cardume ativo",chance:2.5,goldMult:1.20,wearMult:1.05,text:"Um cardume passou pelo ponto de pesca."},
    {key:"corrente_forte",name:"Corrente forte",chance:1.5,goldMult:1.08,wearMult:1.35,text:"A correnteza ficou mais forte durante a puxada."},
  ],
  woodcutting:[
    {key:"madeira_seca",name:"Madeira seca",chance:2.5,goldMult:1.18,wearMult:0.95,text:"Você encontrou uma área com madeira em ótimo ponto de corte."},
    {key:"tronco_duro",name:"Tronco denso",chance:1.5,goldMult:1.08,wearMult:1.40,text:"O tronco era mais denso e exigiu cortes mais pesados."},
  ],
};

export const PROPERTIES = [
  {key:"kitnet",name:"Kitnet",level:5,price:55_000,storageKg:30,restBonusPct:5},
  {key:"apartamento",name:"Apartamento",level:10,price:150_000,storageKg:70,restBonusPct:8},
  {key:"sobrado",name:"Sobrado",level:18,price:340_000,storageKg:140,restBonusPct:12},
  {key:"alto_padrao",name:"Casa de Alto Padrão",level:28,price:700_000,storageKg:250,restBonusPct:16},
  {key:"villa",name:"Villa",level:40,price:1_250_000,storageKg:430,restBonusPct:20},
  {key:"mansao",name:"Mansão",level:55,price:2_300_000,storageKg:700,restBonusPct:25},
];

export const MARKET_FEE_PCT = 5;
export const MARKET_MIN_PRICE_MULT = 0.50;
export const MARKET_MAX_PRICE_MULT = 2.50;
export const MARKET_LISTING_TTL_MS = 24*60*60*1000;

export const ACHIEVEMENTS = [
  {key:"primeiros_passos",name:"Primeiros Passos",title:"Morador da City",desc:"Complete 25 atividades.",test:p=>productiveUses(p)>=25},
  {key:"trabalhador",name:"Rotina de Trabalho",title:"Trabalhador da City",desc:"Complete 100 atividades.",test:p=>productiveUses(p)>=100},
  {key:"minerador",name:"Coleção Mineral",title:"Minerador Experiente",desc:"Descubra 6 minérios.",test:p=>collectionCount(p,"mining")>=6},
  {key:"pescador",name:"Coleção de Pesca",title:"Pescador Experiente",desc:"Descubra 6 peixes.",test:p=>collectionCount(p,"fishing")>=6},
  {key:"lenhador",name:"Coleção Florestal",title:"Lenhador Experiente",desc:"Descubra 5 madeiras.",test:p=>collectionCount(p,"woodcutting")>=5},
  {key:"proprietario",name:"Primeiro Patrimônio",title:"Proprietário",desc:"Compre seu primeiro imóvel.",test:p=>Boolean(p?.rayCity?.property?.key)},
  {key:"colecionador",name:"Catálogo da City",title:"Colecionador",desc:"Descubra 15 recursos diferentes.",test:p=>Object.keys(p?.rayCity?.collection||{}).length>=15},
  {key:"magnata",name:"Patrimônio de Elite",title:"Magnata da City",desc:"Conquiste Villa ou Mansão.",test:p=>["villa","mansao"].includes(p?.rayCity?.property?.key)},
];

function productiveUses(p){
  return ["work","mining","fishing","woodcutting","explore"].reduce((s,k)=>s+Number(p?.activities?.[k]?.totalUses||0),0);
}
function collectionCount(p,activity){
  return Object.keys(p?.rayCity?.collection||{}).filter(k=>RAYCITY_RESOURCES[k]?.activity===activity).length;
}
