// Casos explícitos revisados. Nunca execute comandos desconhecidos só para aumentar cobertura.
const cases=[];
const add=(file,name,scenario,kind,expect,options={})=>cases.push({file:"src/comandos/"+file+".js",name,scenario,kind,expect,...options});
const usage=(file,name,expect="!"+name,options={})=>add(file,name,"sem_argumento","validation",expect,options);
add("geral/info/horadata","hora","data_formatada","behavior",String(new Date().getFullYear()));
add("geral/info/ping","ping","latencia_formatada","behavior","ms");
add("geral/info/ping","ping","timestamp_invalido","behavior","ms",{ctx:{timestamp:99999999999}});
add("geral/info/prefixo","prefixo","prefixo_personalizado","behavior","#menu",{ctx:{prefixo:"#"}});
usage("geral/info/info","info","informe o nome");
add("geral/info/info","info","comando_desconhecido","validation","não encontrei info",{args:["comando_inexistente_fixture_123"]});
add("geral/info/novidades","novidades","historico_de_versao","behavior","versão atual");
add("geral/info/infobv","infobv","guia_boas_vindas","behavior","!bemvindo");
add("geral/site","site","link_site","behavior","https://rayssamd.shop");
add("geral/canal","canal","link_canal","behavior","https://whatsapp.com/channel/");
add("geral/listamenus","listamenus","menu_comum","behavior","!menugeral",{absent:["!menudono","!menuadm"]});
add("geral/listamenus","listamenus","menu_admin","behavior","!menuadm",{ctx:{eAdminGrupo:true},absent:["!menudono"]});
add("geral/listamenus","listamenus","menu_dono","behavior","!menudono",{ctx:{eDono:true}});
for(const [n,expected] of [["menugeral","!prefixo"],["menubrincadeiras","!wordle"],["menudownloads","!tomp3"]])add("geral/"+n,n,"menu_textual","behavior",expected);
add("geral/jogos/listajogos","jogos","catalogo_arcade","behavior","RAYSSA ARCADE");
for(const n of ["tiktok","tiktok2","tiktok3","tiktok4","tiktok5","tiktok6","playvid","facebook","instagram","p","p2","p3","p4","play","play2","play3","play4"])usage("geral/midia/"+n,n);
for(const n of ["facebook","instagram","tiktok"])add("geral/midia/"+n,n,"link_invalido","validation","link válido",{args:["invalid-input"]});
for(const [n,expect] of [["pinterest","PINTEREST"],["ttk2","link do TikTok"],["sticker","Envie ou cite"],["toimg","figurinha"],["togif","Cite uma figurinha"],["tomp3","vídeo ou áudio"],["take","Cite uma figurinha"],["rename","Cite uma figurinha"],["totext","envie ou cite"],["rgtake","RGTAKE"]])usage("geral/midia/"+n,n,expect);
add("geral/midia/sticker","sticker","figurinha_ja_pronta","validation","!toimg",{ctx:{temCitacao:true,quotedMsg:{stickerMessage:{}}}});
for(const n of ["tiktok","tiktok2","tiktok3","tiktok4","tiktok5","tiktok6","facebook","instagram"]){
 const network=n==="facebook"?"facebook":n==="instagram"?"instagram":"tiktok";
 const link=network==="facebook"?"https://www.facebook.com/test/videos/123":network==="instagram"?"https://www.instagram.com/p/fixture/":"https://www.tiktok.com/@fixture/video/123";
 add("geral/midia/"+n,n,"entrega_midia_simulada","behavior","",{args:[link],zone:{network,mode:"success"},media:true});
 add("geral/midia/"+n,n,"api_recusa_requisicao","behavior","",{args:[link],zone:{network,mode:"error"},rejectMedia:true});
}
for(const n of ["beijo","tapa","abraço","mano","matar","socar","chutar","amor","ódio","gozar","boquete"])add("geral/brincadeiras/interacoes",n,"sem_mencao","validation","Marca alguém");
for(const n of ["beijo","abraço","mano","amor"])add("geral/brincadeiras/interacoes",n,"alvo_simulado","behavior","@550000000002",{ctx:{args:["550000000002"]},mentions:2});
for(const n of ["rankgay","ranklesbica","rankhetero","rankpocoto","rankfeio","rankrico","rankpobre","rankputa","rankcorno","rankgado","rankvesgo","rankcalvo","ranknoia","ranksigma","rankbeta","ranknazista","rankpau","rankxrc"])add("geral/brincadeiras/ranks",n,"grupo_vazio","validation","Grupo muito vazio",{ctx:{eGrupo:true}});
for(const n of ["rankrico","rankcalvo","ranksigma","rankbeta"])add("geral/brincadeiras/ranks",n,"ranking_grupo_ficticio","behavior","RANKING",{ctx:{eGrupo:true},members:3,mentions:3});
for(const n of ["pobre","gado","vesgo","calvo","sigma","beta","lindo","linda","feio"])add("geral/brincadeiras/medidores",n,"medidor_ficticio","behavior","Medidor de",{mentions:1,percent:true});
add("geral/brincadeiras/especiais","casal","grupo_vazio","validation","pelo menos 2",{ctx:{eGrupo:true}});
add("geral/brincadeiras/especiais","casal","grupo_ficticio","behavior","DUPLA",{ctx:{eGrupo:true},members:3,mentions:2});
add("geral/brincadeiras/especiais","shipo","sem_mencao","validation","Marca alguém");
add("geral/brincadeiras/especiais","chance","sem_frase","validation","!chance");
add("geral/brincadeiras/especiais","chance","resultado_ficticio","behavior","teste automatizado",{args:["teste","automatizado"],percent:true});
for(const n of ["ngl","ppp"]){
 add("admin/"+n,n,"usuario_sem_permissao","validation","administradores",{args:["iniciar"],ctx:{eGrupo:true}});
 add("admin/"+n,n,"ciclo_local_criar_consultar_encerrar","behavior","",{ctx:{eGrupo:true,eAdminGrupo:true},lifecycle:n});
}
add("admin/ban","ban","sem_alvo","validation","Cite ou mencione",{ctx:{eGrupo:true,eAdminGrupo:true}});
add("admin/ban","ban","impede_auto_remocao","validation","não pode se remover",{ctx:{eGrupo:true,eAdminGrupo:true},selfTarget:true});
add("admin/menuadm","menuadm","usuario_sem_permissao","validation","exclusivo para administradores");
add("admin/menuadm","menuadm","menu_administrador","behavior","!ban",{ctx:{eGrupo:true,eAdminGrupo:true}});
add("dono/menudono","menudono","usuario_sem_permissao","validation","exclusivo do meu dono");
add("vip/menuvip","menuvip","usuario_sem_vip","validation","lojaray");
export default cases;
