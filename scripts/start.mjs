/**
 * DevPilot local launcher.
 * Start with npm run dev after npm install, .env setup, and MongoDB startup.
 * Builds remotes before previewing them because remoteEntry.js is a build output.
 */
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {existsSync} from 'node:fs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const apiOnly=process.argv.includes('--api-only');
const children=[];
const npm=process.platform==='win32'?'npm.cmd':'npm';
let exiting=false;
function child(command,args,label){
  const isNode = command === process.execPath;
  const proc=spawn(command,args,{cwd:root,env:process.env,stdio:'inherit',shell:process.platform==='win32' && !isNode});
  proc.on('exit',(code)=>{if(!exiting&&code!==0){console.error(`[${label}] exited (${code}). Stopping all services.`);cleanup(1);}});
  children.push(proc);return proc;
}
function cleanup(code=0){if(exiting)return;exiting=true;for(const p of children){try{p.kill('SIGTERM');}catch{}}setTimeout(()=>process.exit(code),300).unref();}
process.on('SIGINT',()=>cleanup());process.on('SIGTERM',()=>cleanup());
async function waitFor(url,label,limit=30_000){
  const deadline=Date.now()+limit;
  while(Date.now()<deadline){
    try{const response=await fetch(url,{signal:AbortSignal.timeout(1300)});if(response.ok){console.log(`[ready] ${label}`);return;}}catch{}
    await new Promise(done=>setTimeout(done,650));
  }
  throw Error(`${label} did not become healthy (${url}). Check MongoDB, .env and logs.`);
}
function runNpm(args){return new Promise((resolve,reject)=>{
  const p=spawn(npm,args,{cwd:root,env:process.env,stdio:'inherit',shell:process.platform==='win32'});
  p.on('exit',code=>code===0?resolve():reject(Error(`npm ${args.join(' ')} exited ${code}`)));
});}
async function main(){
  if(!existsSync(resolve(root,'.env')))throw Error('Missing .env. Copy .env.example to .env, then set SESSION_SECRET.');
  child(process.execPath,['auth-service/src/server.js'],'auth');
  child(process.execPath,['projects-service/src/server.js'],'projects');
  child(process.execPath,['review-service/src/server.js'],'reviews');
  await Promise.all([
    waitFor('http://127.0.0.1:4001/health','Auth subgraph'),
    waitFor('http://127.0.0.1:4002/health','Projects subgraph'),
    waitFor('http://127.0.0.1:4003/health','Review subgraph')
  ]);
  child(process.execPath,['gateway/src/server.js'],'gateway');
  await waitFor('http://127.0.0.1:4000/health','Apollo Gateway');
  if(!apiOnly){
    console.log('Building Module Federation remotes…');
    await runNpm(['run','build:remotes']);
    child(npm,['run','preview','-w','@devpilot/projects-app'],'Projects remote');
    child(npm,['run','preview','-w','@devpilot/ai-review-app'],'AI Review remote');
    await Promise.all([
      waitFor('http://127.0.0.1:3001/remoteEntry.js','Projects remote'),
      waitFor('http://127.0.0.1:3002/remoteEntry.js','AI Review remote')
    ]);
    child(npm,['run','dev','-w','@devpilot/shell'],'Shell');
    await waitFor('http://127.0.0.1:3000/','Shell');
    console.log('\nDevPilot is ready: http://localhost:3000/#/projects');
    console.log('Gateway: http://localhost:4000/graphql');
    console.log('Press Ctrl+C to stop all services.\n');
  }else console.log('Backend is ready: http://localhost:4000/graphql');
}
main().catch(e=>{console.error('\nStartup failed:',e.message);cleanup(1);});
