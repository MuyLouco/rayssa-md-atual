import test from "node:test";
import assert from "node:assert/strict";
import {resolve,podeUsarComando} from "../src/inteligencia/permissionResolver.js";
test("matriz de permissões do resolver: não confundir usuário, moderador e proprietário",()=>{
 const roles=[{ctx:{},admin:false,owner:false},{ctx:{ePremium:true},admin:false,owner:false},{ctx:{eAdminGrupo:true},admin:true,owner:false},{ctx:{eAdminBot:true},admin:true,owner:false},{ctx:{eDono:true},admin:true,owner:true}];
 for(const {ctx,admin,owner} of roles){
  assert.equal(podeUsarComando(ctx,null),false);
  assert.equal(podeUsarComando(ctx,{categoria:"geral"}),true);
  assert.equal(podeUsarComando(ctx,{categoria:"admin"}),admin);
  assert.equal(podeUsarComando(ctx,{categoria:"dono"}),owner);
  assert.equal(resolve(ctx).isStaff,admin);
 }
});
test("remoção requer grupo e bot administrador no resolver",()=>{
 for(const eGrupo of [false,true])for(const eBotAdmin of [false,true])assert.equal(resolve({eGrupo,eBotAdmin}).canRemove,eGrupo&&eBotAdmin);
});
