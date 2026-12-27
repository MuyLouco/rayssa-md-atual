import { comandoAnti } from "../../ajudantes/anti_helpers.js";


export default comandoAnti({
  nome: "antipayment", aliases: ["antipag", "antipagamento"],
  tipo: "payment", etiqueta: "ANTI-PAYMENT", emoji: "💸",
  manualLinhas: [
    "Payment invisível = ALERTA TOTAL.",
    "Sempre fecha o grupo imediatamente.",
    "ADV: 1º envio adverte; novo envio em sequência remove direto.",
    "BAN: remove imediatamente.",
    "O grupo reabre automaticamente após a contenção.",
    "Texto comum com R$, Gold ou preços não gera punição.",
  ],
});
