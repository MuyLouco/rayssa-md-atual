import {test} from "node:test";
import assert from "node:assert/strict";
import {setCallMusic,getCallPlayerSnapshot,listCallPlayerSnapshots,controlCallPlayer,stopGroupCallMusic,clearCallMusic} from "../src/sistemas/call_music.js";
import player from "../src/comandos/dono/playercall.js";
import {registerCallPlayerActions} from "../src/nucleo/painel/call_player_actions.js";
import {createHash} from "node:crypto";
const fixture=(group="test-group",call="call-a")=>{
 const pcm=Buffer.alloc(40*32000); // silence fixture; no actual WhatsApp, media file or external service
 let track=pcm,cursor=8*32000,stops=0,resumes=0,ended=0,failEnd=false;
 const audio={playPcm(){},getRtpState(){return{}},getTrackState(){return{track,cursor,streamEnded:true}},stopTrack(){stops++;track=null;cursor=0},resumeTrack(b,c){resumes++;track=b;cursor=c}};
 const conn={calls:{[call]:{audio}},async stopCallMedia(){audio.stopTrack()},async endCall(){if(failEnd)throw Error("not ended");ended++}};
 setCallMusic(group,{callId:call,pcmBuffer:pcm,titulo:"Fixture",groupName:"Grupo teste",status:"playing",audioStarted:true,createdAt:Date.now(),resumeAt:Date.now(),resumeCursor:0});
 return {conn,group,call,read:()=>({track,cursor,stops,resumes,ended}),fail:v=>{failEnd=v},advance:n=>{cursor+=n*32000}};
};
test("snapshot measures the real PCM cursor, pauses and resumes at the same byte",()=>{
 const f=fixture();
 try{
  assert.equal(getCallPlayerSnapshot(f.conn,f.group).positionMs,8000);
  assert.equal(listCallPlayerSnapshots(f.conn).length,1);
  let s=controlCallPlayer(f.conn,f.group,f.call,"pause");
  assert.equal(s.status,"paused");assert.equal(s.positionMs,8000);assert.equal(f.read().track,null);
  s=controlCallPlayer(f.conn,f.group,f.call,"skip",10);assert.equal(s.positionMs,18000);assert.equal(f.read().track,null);
  s=controlCallPlayer(f.conn,f.group,f.call,"resume");assert.equal(s.status,"playing");assert.equal(f.read().cursor,18*32000);
  f.advance(2);assert.equal(getCallPlayerSnapshot(f.conn,f.group).positionMs,20000);
  s=controlCallPlayer(f.conn,f.group,f.call,"skip",-10);assert.equal(s.positionMs,10000);
  assert.throws(()=>controlCallPlayer(f.conn,f.group,"old","pause"),/mudou/);
  assert.throws(()=>controlCallPlayer(f.conn,f.group,f.call,"skip",100),/60 segundos/);
 }finally{clearCallMusic(f.group)}
});
test("waiting peer and incomplete transport reject playback actions, stop uses confirmed end",async()=>{
 const f=fixture("waiting","call-b");
 try{
  setCallMusic(f.group,{callId:f.call,titulo:"Fixture",pcmBuffer:Buffer.alloc(32000),status:"waiting_peer",audioStarted:false});
  assert.equal(getCallPlayerSnapshot(f.conn,f.group).canPause,false);
  assert.throws(()=>controlCallPlayer(f.conn,f.group,f.call,"pause"),/Aguarde/);
  assert.equal(await stopGroupCallMusic(f.conn,f.group,"stale"),false);
  assert.equal(await stopGroupCallMusic(f.conn,f.group,f.call),true);
  assert.equal(f.read().ended,1);assert.equal(getCallPlayerSnapshot(f.conn,f.group),null);
 }finally{clearCallMusic(f.group)}
});
test("failed termination remains visible and can be retried",async()=>{
 const f=fixture("retry","call-c");
 try{
  f.fail(true);
  await assert.rejects(stopGroupCallMusic(f.conn,f.group,f.call),/confirmar/);
  assert.equal(getCallPlayerSnapshot(f.conn,f.group).status,"error");
  f.fail(false);assert.equal(await stopGroupCallMusic(f.conn,f.group,f.call),true);
  assert.equal(getCallPlayerSnapshot(f.conn,f.group),null);
 }finally{clearCallMusic(f.group)}
});
test("WhatsApp owner controls the same state, ordinary members cannot",async()=>{
 const f=fixture("wa","call-d"),messages=[];
 try{
  const ctx={conn:f.conn,jid:f.group,prefixo:"#",args:["pausar"],reply:async m=>messages.push(m),eDono:false};
  await player.executar(ctx);assert.equal(getCallPlayerSnapshot(f.conn,f.group).status,"playing");
  await player.executar({...ctx,eDono:true});assert.equal(getCallPlayerSnapshot(f.conn,f.group).status,"paused");
  await player.executar({...ctx,eDono:true,args:["retomar"]});assert.equal(getCallPlayerSnapshot(f.conn,f.group).status,"playing");
  assert.equal(messages.length,3);
 }finally{clearCallMusic(f.group)}
});

test("owner API and WhatsApp share state; public requests and expired call tokens are rejected",async()=>{
 const f=fixture("api","call-e"),actions=new Map();
 try{
  registerCallPlayerActions({register:(name,config)=>actions.set(name,config.handler),getConn:()=>f.conn,tokenFor:v=>createHash("sha256").update(v).digest("hex").slice(0,32)});
  const list=actions.get("call.player.list"),control=actions.get("call.player.control");
  await assert.rejects(list({}, {source:"public-site"}),/exclusivo/);
  const owner={source:"owner-panel"},snap=(await list({},owner)).calls[0];
  assert.equal(snap.positionMs,8000);assert.equal(snap.groupJid,undefined);assert.equal(snap.callId,undefined);
  await assert.rejects(control({token:snap.token,action:"pause"},{source:"public-site"}),/exclusivo/);
  let result=await control({token:snap.token,action:"pause"},owner);assert.equal(result.call.status,"paused");
  await player.executar({conn:f.conn,jid:f.group,eDono:true,prefixo:"#",args:["retomar"],reply:async()=>{}});
  assert.equal((await list({},owner)).calls[0].status,"playing");
  await assert.rejects(control({token:"f".repeat(32),action:"stop"},owner),/alterada/);
  assert.equal((await control({token:snap.token,action:"stop"},owner)).stopped,true);
  assert.equal((await list({},owner)).calls.length,0);
 }finally{clearCallMusic(f.group)}
});
