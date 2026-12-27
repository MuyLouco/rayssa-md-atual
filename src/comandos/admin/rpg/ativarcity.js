import rpg from "./rpg.js";

export default { ...rpg, nome: "ativarcity", aliases: [], executar: (ctx) => rpg.executar({ ...ctx, args: ["on"] }) };
