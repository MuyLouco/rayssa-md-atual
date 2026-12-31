import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {execFile} from "node:child_process";
import {fileURLToPath} from "node:url";
import cases from "./diagnostics-cases.mjs";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const probe=path.join(root,"scripts/diagnostics-probe.mjs");
const envFor=dir=>({PATH:process.env.PATH,HOME:dir,TMPDIR:dir,CI:"true",NODE_ENV:"test",RAYSSA_DATA_DIR:dir,PUBLIC_SITE_URL:"https://example.test",ZONE_API_KEY:"fixture-key",ZONE_API_URL:"https://example.test"});
const launch=(args,dir,timeout)=>new Promise(resolve=>execFile(process.execPath,args,{cwd:root,env:envFor(dir),timeout,maxBuffer:1024*1024,killSignal:"SIGKILL"},(error,stdout)=>resolve({error,stdout:stdout||""})));
const parse=(stdout,tag)=>stdout.split("\n").filter(s=>s.startsWith(tag+":")).flatMap(s=>{try{return [JSON.parse(s.slice(tag.length+1))]}catch{return []}});
const scan=async dir=>{const entries=await fs.readdir(path.join(root,dir),{withFileTypes:true});const nested=await Promise.all(entries.map(e=>e.isDirectory()?scan(dir+"/"+e.name):e.isFile()&&e.name.endsWith(".js")?[dir+"/"+e.name]:[]));return nested.flat().sort()};
const files=(await Promise.all(["geral","vip","admin","dono"].map(c=>scan("src/comandos/"+c)))).flat();
const work=await fs.mkdtemp(path.join(os.tmpdir(),"rayssa-diag-"));
const byFile=new Map();for(const c of cases){if(!byFile.has(c.file))byFile.set(c.file,[]);byFile.get(c.file).push(c)}
const rows=[],smoke=[];
async function audit(file){
 const planned=byFile.get(file)||[],dir=await fs.mkdtemp(path.join(work,"module-")),start=Date.now();
 try{
  const p=await launch([probe,file,JSON.stringify(planned)],dir,planned.length?Math.max(20000,planned.length*3500):8000);
  const manifest=parse(p.stdout,"RAYSSA_LOAD").at(-1),results=parse(p.stdout,"RAYSSA_CASE"),started=parse(p.stdout,"RAYSSA_START");
  const commands=Array.isArray(manifest?.commands)?manifest.commands:[];
  const status=!manifest||manifest.error?(p.error?.killed?"timeout":"import_error"):manifest.blocked?"unsafe_import":commands.some(c=>!c.name.trim()||!c.executable||!c.aliasesValid)?"invalid_command":commands.length?"loaded":"helper";
  const row={file,status,ms:Date.now()-start,commands,error:manifest?.error||(status==="unsafe_import"?"DIAG_EXTERNAL_BLOCKED":status==="timeout"?"TIMEOUT":status==="import_error"?"NO_MANIFEST":null)};
  // Load duration is measured separately in the probe, not total execution duration.
  row.ms=manifest?.loadMs??(planned.length?null:row.ms);
  for(const c of planned){
   const r=results.find(x=>x.name===c.name&&x.scenario===c.scenario);
   const attempted=started.some(x=>x.name===c.name&&x.scenario===c.scenario);
   const outcome=r||{status:attempted?"failed":"not_run",ms:null,error:attempted?"TIMEOUT_OR_CRASH":status!=="loaded"?"IMPORT_NOT_AVAILABLE":"SCENARIO_NOT_REACHED"};
   smoke.push({name:c.name,file,scenario:c.scenario,kind:c.kind,status:outcome.status,ms:outcome.ms,error:outcome.error});
  }
  rows.push(row);
 }finally{await fs.rm(dir,{recursive:true,force:true})}
}
const suiteSpecs=[["zone-config","Configuração e falhas Zone","tests/zone-diagnostics.test.js"],["zone-media","Contrato de mídia Zone","tests/zone-media.test.js"],["call-attachment","Anexos de áudio em chamadas","tests/call-attachment.test.js"],["call-player","Player de chamadas sincronizado","tests/call-player.test.js"],["permissions","Matriz de permissões (resolver)","tests/diagnostics-permissions.test.js"]];
async function suite([id,label,file]){
 const dir=await fs.mkdtemp(path.join(work,"suite-")),start=Date.now();
 try{const p=await launch(["--test",file],dir,35000);const count=key=>Number(p.stdout.match(new RegExp("^# "+key+" (\\d+)$","m"))?.[1]||0);
 return {id,label,file,status:p.error||count("fail")||!count("tests")?"failed":"passed",tests:count("tests"),passed:count("pass"),failed:count("fail"),ms:Date.now()-start,error:p.error?.killed?"TIMEOUT":p.error?"TEST_FAILED":!count("tests")?"NO_TEST_RESULT":null};
 }finally{await fs.rm(dir,{recursive:true,force:true})}
}
try{
 let index=0;await Promise.all(Array.from({length:5},async()=>{while(index<files.length){const file=files[index++];await audit(file)}}));
 for(const c of cases.filter(c=>!files.includes(c.file)))smoke.push({name:c.name,file:c.file,scenario:c.scenario,kind:c.kind,status:"not_run",ms:null,error:"FILE_NOT_FOUND"});
 const suites=await Promise.all(suiteSpecs.map(suite));
 rows.sort((a,b)=>a.file.localeCompare(b.file));
 smoke.sort((a,b)=>a.file.localeCompare(b.file)||a.name.localeCompare(b.name)||a.scenario.localeCompare(b.scenario));
 const names=new Map();
 for(const row of rows)for(const c of row.commands)for(const alias of new Set([c.name,...c.aliases].filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim().toLowerCase()))){
  if(!names.has(alias))names.set(alias,[]);names.get(alias).push({name:c.name,file:row.file});
 }
 const collisionGroups=Array.from(names,([name,candidates])=>({name,candidates})).filter(x=>x.candidates.length>1);
 const collisions=collisionGroups.flatMap(({name,candidates})=>candidates.slice(1).map((c,i)=>({name,previous:candidates[i].file,current:c.file,previousCommand:candidates[i].name,currentCommand:c.name})));
 const collisionKeys=new Set(collisionGroups.flatMap(x=>x.candidates.map(c=>c.file+"#"+c.name)));
 const commands=rows.flatMap(row=>row.commands.map(c=>{
  const tests=smoke.filter(s=>s.file===row.file&&s.name===c.name);
  const executed=tests.filter(s=>["passed","failed"].includes(s.status));
  const behavior=executed.filter(s=>s.kind==="behavior"),validation=executed.filter(s=>s.kind==="validation");
  const status=group=>group.some(x=>x.status==="failed")?"failed":group.some(x=>x.status==="passed")?"passed":"not_tested";
  const issues=[];
  if(row.status!=="loaded")issues.push("load");
  if(collisionKeys.has(row.file+"#"+c.name))issues.push("collision");
  if(!c.aliasesValid||new Set(c.aliases.map(a=>String(a).trim().toLowerCase())).size!==c.aliases.length)issues.push("metadata");
  if(executed.some(t=>t.status==="failed"))issues.push("execution");
  return {name:c.name||"(nome inválido)",aliases:c.aliases.filter(a=>typeof a==="string"),category:row.file.split("/")[2],subcategory:row.file.split("/").length>4?row.file.split("/")[3]:"principal",file:row.file,loadStatus:row.status,loadMs:row.ms,executionStatus:status(executed),behaviorStatus:status(behavior),validationStatus:status(validation),executionMs:executed.length?executed.reduce((sum,t)=>sum+(t.ms??0),0):null,scenarios:tests,error:executed.find(t=>t.status==="failed")?.error||row.error||null,issues,groupOnly:c.groupOnly,requiresBotAdmin:c.requiresBotAdmin};
 }));
 const failures=rows.filter(r=>!["loaded","helper"].includes(r.status));
 const count=(list,key,value)=>list.filter(x=>x[key]===value).length;
 const totals={commands:commands.length,passed:count(commands,"executionStatus","passed"),failed:count(commands,"executionStatus","failed"),notTested:count(commands,"executionStatus","not_tested"),loadFailures:failures.length,collisions:collisions.length,collisionNames:collisionGroups.length,files:files.length,loadedFiles:count(rows,"status","loaded"),helpers:count(rows,"status","helper"),behaviorTested:commands.length-count(commands,"behaviorStatus","not_tested"),behaviorPassed:count(commands,"behaviorStatus","passed"),scenariosPlanned:smoke.length,scenariosPassed:count(smoke,"status","passed"),scenariosFailed:count(smoke,"status","failed"),scenariosNotRun:count(smoke,"status","not_run"),metadataIssues:count(commands.map(x=>({issue:x.issues.includes("metadata")})),"issue",true),suitesPassed:count(suites,"status","passed"),suitesFailed:count(suites,"status","failed")};
 const percent=(n,d)=>d?Math.round(n/d*10000)/100:0;
 const categories=Object.entries(Object.groupBy(commands,c=>c.category)).map(([category,list])=>({category,total:list.length,loaded:count(list,"loadStatus","loaded"),passed:count(list,"executionStatus","passed"),failed:count(list,"executionStatus","failed"),notTested:count(list,"executionStatus","not_tested"),behaviorTested:list.length-count(list,"behaviorStatus","not_tested")}));
 const checks=commands.map(c=>({name:c.name,file:c.file,category:c.category,validName:c.name!=="(nome inválido)",validAliases:!c.issues.includes("metadata"),duplicateAliases:new Set(c.aliases.map(a=>a.trim().toLowerCase())).size!==c.aliases.length}));
 const notRun=smoke.filter(x=>x.status==="not_run");
 const report={schemaVersion:1,diagnosticsVersion:2,mode:"isolated-simulation",generatedAt:new Date().toISOString(),commit:process.env.GITHUB_SHA,runId:process.env.GITHUB_RUN_ID,totals,categories,checks,coverage:{execution:percent(totals.passed+totals.failed,totals.commands),behavior:percent(totals.behaviorTested,totals.commands),structural:percent(count(commands,"loadStatus","loaded"),totals.commands)},commands,failures,collisions,collisionGroups,suites,notRun};
 for(const [name,data] of [["command-diagnostics.json",{generatedAt:report.generatedAt,counts:Object.fromEntries(["loaded","helper","import_error","timeout","invalid_command","unsafe_import"].map(s=>[s,count(rows,"status",s)])),rows,collisions}],["command-smoke.json",smoke],["diagnostics-dashboard.json",report]])await fs.writeFile(path.join(root,name),JSON.stringify(data,null,2));
 const safe=x=>String(x).replace(/[<>\r\n|]/g," ");
 const summary=["## Rayssa – Central de qualidade","","**Execução isolada; não prova entrega no WhatsApp real.**","",...Object.entries(totals).map(([k,v])=>"- "+k+": "+v),"","### Cenários não aprovados",...smoke.filter(x=>x.status!=="passed").map(x=>"- "+safe(x.name)+" / "+safe(x.scenario)+": "+safe(x.status)+" ("+safe(x.error)+")"),"","### Suítes",...suites.map(x=>"- "+x.label+": "+x.status+" ("+x.passed+"/"+x.tests+")")].join("\n");
 console.log(JSON.stringify({totals,coverage:report.coverage,suites}));
 if(process.env.GITHUB_STEP_SUMMARY)await fs.appendFile(process.env.GITHUB_STEP_SUMMARY,summary+"\n");
}finally{await fs.rm(work,{recursive:true,force:true})}
