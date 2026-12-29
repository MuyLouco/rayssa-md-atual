import { zoneConfig } from "../../lib/zone.js";
import { zoneConfigSummary } from "../../lib/zone_diagnostics.js";

export default {
  nome: "zonecheck",
  aliases: ["zonestatus"],
  soDono: true,
  desc: "Verifica a configuração local da Zone sem mostrar a chave.",
  async executar(ctx) {
    if (!ctx.eDono) return;
    const info = zoneConfigSummary(zoneConfig());
    return ctx.reply([
      "🔑 *Diagnóstico Zone — configuração local*",
      "Host: " + info.host,
      "Chave: " + (info.configured ? "configurada" : "AUSENTE"),
      "Origem: " + (info.keySource || "nenhuma"),
      "Este teste não envia requisições nem valida a chave no serviço.",
    ].join("\n"));
  }
};
