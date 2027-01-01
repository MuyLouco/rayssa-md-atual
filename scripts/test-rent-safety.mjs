import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
// Nunca usar o banco de dados, sessão do WhatsApp ou credenciais reais.
const root=fs.mkdtempSync(path.join(os.tmpdir(),"rayssa-rent-safe-"));
process.env.RAYSSA_DATA_DIR=root;process.env.HOME=root;process.env.NODE_ENV="test";process.chdir(root);
let db;
try {
 const mod=await import("../src/banco/db.js");db=mod.db;
 const S=await import("../src/sistemas/saldo.js"),A=await import("../src/sistemas/aluguel.js");
 const RPG=await import("../src/rpg/services/groupService.js"),{checkDailyBonus}=await import("../src/rpg/services/dailyBonusService.js");
 const {setSocket}=await import("../src/nucleo/conexao/estado.js"),{createControlRegistry}=await import("../src/nucleo/painel/control_registry.js");
 const phone="5511999990000",jid=phone+"@s.whatsapp.net",botJid="5511999990001@s.whatsapp.net";
 const ids={first:"120363000000001@g.us",second:"120363000000002@g.us",third:"120363000000003@g.us",other:"120363000000004@g.us"};
 let invited=0,lookups=0,sent=0,leaves=0,hold=null,started=null,failWrite=false;
 const members=new Set();
 const metadata=id=>({id,subject:"Grupo de teste",participants:members.has(id)?[{id:botJid}]:[{id:jid}]});
 const conn={user:{id:botJid},
  async groupGetInviteInfo(code){lookups++;if(!ids[code])throw Error("invalid");if(hold&&code==="third"){started?.();await hold}return metadata(ids[code])},
  async groupFetchAllParticipating(){return Object.fromEntries([...members].map(x=>[x,metadata(x)]))},
  async groupMetadata(id){return metadata(id)},
  async groupAcceptInvite(code){invited++;members.add(ids[code]);if(failWrite){db.exec("CREATE TRIGGER fail_rent_insert BEFORE INSERT ON aluguel BEGIN SELECT RAISE(ABORT,'fixture write error'); END;")}return ids[code]},
  async groupLeave(id){leaves++;members.delete(id)},
  async sendMessage(){sent++}
 };
 setSocket(conn);const registry=createControlRegistry({apiKey:"fixture-only"});let seq=0;
 const order=()=>("wallet_fixture-"+String(++seq).padStart(12,"0"));
 const buy=(planId,code,orderId=order())=>registry.invoke("member.store.buy_balance",{phone,planId,inviteLink:"https://chat.whatsapp.com/"+code,orderId});
 const money=(n)=>Math.round(n*100)/100;
 S.setSaldo(jid,48);
 const high=A.getPlanosAluguel().at(-1);assert(high.precoRC>48);
 await assert.rejects(buy(high.id,"first"),/Saldo insuficiente/i);assert.equal(lookups,0);assert.equal(invited,0);assert.equal(sent,0);assert.equal(S.getSaldo(jid),48);assert.equal(A.getAluguel(ids.first),null);
 console.log("OK saldo insuficiente: zero consultas, entradas, mensagens ou débitos");
 const amount=A.getPlanosAluguel()[0].precoRC;
 const before=S.getInfoSaldo(jid).gasto_total,invalidId=order();
 await assert.rejects(buy(1,"invalid",invalidId),/convite/);assert.equal(S.getSaldo(jid),48);assert.equal(S.getInfoSaldo(jid).gasto_total,before);assert.equal(invited,0);
 await assert.rejects(buy(1,"first",invalidId),/já foi processada/);assert.equal(invited,0);
 console.log("OK convite inválido: estorno único e sem fidelidade");
 const successfulId=order(),result=await buy(1,"first",successfulId);
 assert(result.ok);assert.equal(invited,1);assert.equal(sent,1);assert(A.getAluguel(ids.first));assert.equal(A.getAluguel(ids.first).nome_grupo,"Grupo de teste");assert.equal(money(S.getSaldo(jid)),money(48-amount+result.cashback));
 await assert.rejects(buy(1,"first",successfulId),/já foi processada/);assert.equal(invited,1);assert.equal(sent,1);
 assert.equal(await RPG.isRpgEnabled(ids.first),false);assert.equal(await RPG.isRpgEnabled(ids.second),false);
 assert.equal(await checkDailyBonus({eGrupo:true,jid:ids.first,autorJid:jid,autorNome:"Teste",autorNumber:phone}),null);
 await RPG.setRpgEnabled(ids.first,true);assert.equal(await RPG.isRpgEnabled(ids.first),true);
 const renewed=await buy(1,"first");assert(renewed.renewed);assert.equal(invited,1);assert.equal(await RPG.isRpgEnabled(ids.first),true);
 RPG.disableRpgOnJoin(ids.first);assert.equal(await RPG.isRpgEnabled(ids.first),false);
 console.log("OK compra, renovação, idempotência e Ray City somente com ativação explícita");
 S.setSaldo(jid,amount);
 let release,ready;hold=new Promise(r=>release=r);const isStarted=new Promise(r=>ready=r);started=ready;
 const pending=buy(1,"third");await isStarted;assert.equal(money(S.getSaldo(jid)),0);
 let count=invited;await assert.rejects(buy(1,"second"),/Saldo insuficiente/i);assert.equal(invited,count);
 release();await pending;hold=null;console.log("OK saldo reservado bloqueia corrida entre duas compras");
 S.setSaldo(jid,48);const balanceBefore=S.getSaldo(jid),gastoBefore=S.getInfoSaldo(jid).gasto_total;
 failWrite=true;await assert.rejects(buy(1,"second"),/fixture write error/);db.exec("DROP TRIGGER fail_rent_insert");failWrite=false;
 assert.equal(S.getSaldo(jid),balanceBefore);assert.equal(S.getInfoSaldo(jid).gasto_total,gastoBefore);assert.equal(A.getAluguel(ids.second),null);assert(!members.has(ids.second));assert.equal(leaves,1);
 console.log("OK falha de gravação após entrada: estorno, sem aluguel e saída do grupo recém-entrado");
 const interrupted=order();S.reservarAluguel(jid,amount,"Aluguel teste",interrupted);assert.equal(S.recuperarReservasAluguel(),1);assert.equal(S.recuperarReservasAluguel(),0);assert.equal(money(S.getSaldo(jid)),money(balanceBefore));
 assert.equal(S.estornarReservaAluguel(jid,successfulId),false);
 console.log("OK recuperação de reserva interrompida, sem estorno de compra concluída");
 setSocket(null);db.close();db=null;fs.rmSync(root,{recursive:true,force:true});process.exit(0);
} catch(e) { console.error(e?.stack||e);try{db?.close()}catch{}try{fs.rmSync(root,{recursive:true,force:true})}catch{}process.exit(1);}
