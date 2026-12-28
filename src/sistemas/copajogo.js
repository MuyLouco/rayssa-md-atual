// Alertas externos pausados até adoção de uma fonte compatível.
import { delGroupConfig } from "../banco/db.js";
function iniciar() {}
function ativarGrupo() { return false; }
function desativarGrupo(jid) { delGroupConfig(jid, "copajogo_ativo"); }
function grupoAtivo() { return false; }
function carregarGruposAtivos() { return []; }
async function _tick() {}
export { iniciar, ativarGrupo, desativarGrupo, grupoAtivo, carregarGruposAtivos, _tick };
