import { getDonos, addDonoDB, removeDonoDB, getAdmins, addAdminDB, removeAdminDB, isBanned, isPremium, setConfig, getDonoPrincipal, isDonoPrincipal } from "../banco/db.js";
import { extractNumber, isGroupAdmin as _isGA } from "./utils.js";
import { isGroupAdmin } from "./utils.js";

// ════════════════════════════════════════════════════════ \\
//         RAYSSA MD v3.5 — utils/permissoes.js          \\
// ════════════════════════════════════════════════════════ \\




function isDono(n) {
  const num = extractNumber(String(n));
  if (!num) return false;
  const lista = getDonos();
  // includes em array pequeno é O(n) mas n é tipicamente 1-3; sem ganho real em Set.
  return lista.includes(num);
}
function ehDonoPrincipal(n) {
  const num = extractNumber(String(n));
  return num === getDonoPrincipal();
}
function addDono(n) {
  const num = extractNumber(String(n));
  if (isDono(num)) return false;
  addDonoDB(num); return true;
}
function removeDono(n) {
  const num   = extractNumber(String(n));
  const lista = getDonos();
  if (!lista.includes(num)) return false;
  if (ehDonoPrincipal(num)) return "principal"; // não pode remover o principal
  if (lista.length <= 1)    return null;
  removeDonoDB(num); return true;
}

function isAdmin(n) {
  const num = extractNumber(String(n));
  if (!num) return false;
  if (getDonos().includes(num)) return true;
  return getAdmins().includes(num);
}
function addAdmin(n) {
  const num = extractNumber(String(n));
  if (getAdmins().includes(num)) return false;
  addAdminDB(num); return true;
}
function removeAdmin(n) {
  const num = extractNumber(String(n));
  if (!getAdmins().includes(num)) return false;
  removeAdminDB(num); return true;
}

// Reexporta isGroupAdmin do utils (usa extractNumber internamente)


function isPremiumUser(n) {
  const num = extractNumber(String(n));
  if (!num) return false;
  if (getDonos().includes(num))  return true;
  if (getAdmins().includes(num)) return true;
  return isPremium(num);
}
function isBannedUser(n) {
  const num = extractNumber(String(n));
  if (!num) return false;
  if (getDonos().includes(num))  return false;
  if (getAdmins().includes(num)) return false;
  return isBanned(num);
}

function nivelUsuario(n, groupMeta) {
  const num = extractNumber(String(n));
  if (isDono(num))                                  return "🌟 Dono";
  if (isAdmin(num))                                 return "⚡ Admin Bot";
  if (groupMeta && isGroupAdmin(groupMeta, num))    return "🛡️ Admin Grupo";
  if (isPremium(num))                               return "💎 Premium";
  return "👤 Usuário";
}

function setPrefix(p) { setConfig("prefix", p || "!"); }

export { isDono, ehDonoPrincipal, addDono, removeDono, isAdmin, addAdmin, removeAdmin, isGroupAdmin, isPremiumUser, isBannedUser, nivelUsuario, setPrefix };
