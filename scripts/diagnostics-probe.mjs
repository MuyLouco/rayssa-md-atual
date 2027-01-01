import {pathToFileURL} from "node:url";
import path from "node:path";
import {syncBuiltinESMExports} from "node:module";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import tls from "node:tls";
import dgram from "node:dgram";
import child from "node:child_process";
import assert from "node:assert/strict";
const [file,rawCases]=process.argv.slice(2);
const cases=JSON.parse(rawCases||"[]");
const emit=(tag,data)=>console.log(tag+":"+JSON.stringify(data));
let blocked=0;
const deny=()=>{blocked++;throw Object.assign(new Error("External operation blocked in diagnostic"),{code:"DIAG_EXTERNAL_BLOCKED"})};
// Defense-in-depth in fresh CI subprocesses: no socket / network / child process calls.
for(const obj of [http,https])for(const key of ["request","get"])obj[key]=deny;
for(const key of ["connect","createConnection","createServer"])net[key]=deny;
net.Socket.prototype.connect=deny;
tls.connect=deny;dgram.createSocket=deny;
globalThis.fetch=deny;
for(const key of ["exec","execFile","spawn","fork","execSync","execFileSync","spawnSync"])child[key]=deny;
syncBuiltinESMExports();
const clean=e=>String(e?.code||e?.name||"ERROR").replace(/[^A-Za-z0-9_-]/g,"").slice(0,80)||"ERROR";
let commands;
const loadStart=Date.now();
try{
 const m=await import(pathToFileURL(path.resolve(file)).href);
 const raw=m.default??m;
 commands=(Array.isArray(raw)?raw:[raw]).filter(c=>c&&typeof c==="object"&&("nome" in c||"executar" in c));
 emit("RAYSSA_LOAD",{loadMs:Date.now()-loadStart,commands:commands.map(c=>({name:typeof c.nome==="string"?c.nome:"",aliases:Array.isArray(c.aliases)?c.aliases.map(a=>typeof a==="string"?a:null):[],aliasesValid:c.aliases===undefined||Array.isArray(c.aliases)&&c.aliases.every(a=>typeof a==="string"&&a.trim()),executable:typeof c.executar==="function",declaredCategory:typeof c.categoria==="string"?c.categoria:null,groupOnly:c.soGrupo===true,requiresBotAdmin:c.precisaBotAdmin===true})),blocked});
}catch(e){emit("RAYSSA_LOAD",{loadMs:Date.now()-loadStart,error:clean(e),blocked});process.exit(1)}
function fixture(c){
 const replies=[],sent=[],reactions=[],members=Array.from({length:c.members||0},(_,i)=>({id:"55000000000"+(i+1)+"@s.whatsapp.net"}));
 const from="000000000000000000@g.us";
 const ctx={args:c.args||[],prefixo:"!",eGrupo:false,eDono:false,eAdminBot:false,eAdminGrupo:false,ePremium:false,eBotAdmin:false,dispositivo:"iOS",autorNumber:"550000000001",autorJid:"550000000001@s.whatsapp.net",autorNome:"Fixture",user:{name:"Fixture"},jid:from,from,msg:{message:{}},_receivedAt:Date.now(),mentionedJids:[],...c.ctx,
  reply:async x=>{replies.push(String(x))},react:async x=>{reactions.push(x)},getAlvo:()=>c.selfTarget?{numero:"550000000001"}:null,
  conn:{groupMetadata:async()=>({subject:"Grupo fictício",participants:members}),sendMessage:async(jid,payload)=>{assert.equal(jid,from);sent.push(payload);return {key:{id:"fixture-message",remoteJid:from,fromMe:true}}}}
 };
 return {ctx,replies,sent,reactions};
}
async function run(c,cmd){
 const start=Date.now(),before=blocked;
 const f=fixture(c),{ctx,replies,sent,reactions}=f;
 let axios,original,calls=0;
 try{
  assert.equal(typeof cmd?.executar,"function");
  if(c.zone){
    axios=(await import("axios")).default;original=axios.get;
    axios.get=async(url,opts)=>{calls++;assert.match(String(url),new RegExp("/api/v2/"+c.zone.network+"$","i"));assert.equal(opts.params.url,c.args[0]);assert.equal(opts.params.apikey,"fixture-key");return c.zone.mode==="error"?{status:429,data:{}}:{status:200,data:{video_url:"https://example.test/fixture.mp4",audio_url:"https://example.test/fixture.mp3",images:["https://example.test/fixture.jpg"]}}};
  }
  if(c.lifecycle){
   ctx.groupMeta={subject:"Grupo fictício",participants:[]};
   for(const [args,expected] of [[["iniciar"],"iniciado"],[[],"ativo"],[["iniciar"],"já está ativo"],[["encerrar"],"encerrado"],[["encerrar"],"Não há"]]){
    const offset=replies.length;ctx.args=args;await cmd.executar(ctx);
    assert.ok(replies.slice(offset).some(x=>x.includes(expected)),"unexpected lifecycle response");
   }
   assert.equal(sent.filter(x=>x.text?.includes("https://example.test/"+c.lifecycle+"/")).length,1);
   assert.equal(sent.filter(x=>x.type===1&&x.pin).length,1);
   assert.equal(sent.filter(x=>x.type===2&&x.pin).length,1);
  }else await cmd.executar(ctx);
  assert.equal(blocked,before,"external access attempted");
  const message=[...replies,...sent.map(x=>x.text||x.caption||"")].join("\n");
  if(c.expect)assert.ok(message.includes(c.expect),"expected response not found");
  if(c.silent)assert.equal(replies.length+sent.length+reactions.length,0,"expected silent guard");
  if(c.poll){assert.equal(sent.length,1,"unexpected poll deliveries");assert.deepEqual(sent[0].poll,{...c.poll,selectableCount:1});}
  for(const x of c.absent||[])assert.ok(!message.includes(x),"forbidden response");
  if(c.mentions!==undefined)assert.ok(sent.some(x=>x.mentions?.length===c.mentions),"wrong mentions");
  if(c.percent)assert.ok(/\b(?:100|[0-9]{1,2})%/.test(message),"percentage missing");
  if(c.media){assert.equal(calls,1);assert.ok(sent.some(x=>x.video?.url==="https://example.test/fixture.mp4"));assert.ok(sent.some(x=>x.audio?.url==="https://example.test/fixture.mp3"));assert.ok(sent.some(x=>x.image?.url==="https://example.test/fixture.jpg"));assert.ok(reactions.includes("✅"));}
  if(c.rejectMedia){assert.equal(calls,1);assert.equal(sent.length,0);assert.ok(replies.length>0);assert.ok(reactions.includes("❌"));}
  if(c.kind==="validation")assert.equal(sent.length,0,"validation must not send media or mutate groups");
  return {status:"passed",ms:Date.now()-start,error:null};
 }catch(e){return {status:"failed",ms:Date.now()-start,error:blocked>before?"DIAG_EXTERNAL_BLOCKED":e?.code==="ERR_ASSERTION"?"UNEXPECTED_RESPONSE":clean(e)}}
 finally{if(axios&&original)axios.get=original}
}
for(const c of cases){emit("RAYSSA_START",{name:c.name,scenario:c.scenario});const result=await run(c,commands.find(x=>x.nome===c.name));emit("RAYSSA_CASE",{name:c.name,scenario:c.scenario,kind:c.kind,...result})}
process.exit(0);
