import rpg from "./rpg.js";

export default { ...rpg, nome: "desativarcity", aliases: [], executar: (ctx) => rpg.executar({ ...ctx, args: ["off"] }) };
