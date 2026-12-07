#!/usr/bin/env node
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root=process.cwd();
const importer=path.join(root,'scripts/import-base44-export.mjs');
const entities=['AchievementClaim','CardInfo','CardProperty','CardSet','CardUnlock','Tournament','Match','ChatMessage','Deck','DiscordLink','Friendship','GameMap','LobbyInvite','MatchResult','PlayerPresence','SiteConfig','TournamentEntry','PlayerProfile'];
const temp=await mkdtemp(path.join(os.tmpdir(),'shokd-base44-import-'));
const input=path.join(temp,'export');
await mkdir(input,{recursive:true});
async function write(name,value){await writeFile(path.join(input,name+'.json'),JSON.stringify(value,null,2));}
function run(){return spawnSync(process.execPath,[importer,'--input',input],{encoding:'utf8',env:{...process.env,SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:''}});}
try{
  for(const name of entities)await write(name,[]);
  await write('PlayerProfile',[{id:'profile-1',user_email:'PLAYER@EXAMPLE.COM',display_name:'Player',games:3,wins:2,credits:50}]);
  await write('CardSet',[{id:'set-1',key:'core',name:'Core',cards:'[{"card_id":"fluxrunner"}]'}]);
  await write('Tournament',[{id:'t-1',name:'Test Tournament'}]);
  await write('Match',[{id:'m-1',code:'ABCD',tournament_id:'t-1',game_state:'{}'}]);
  await write('TournamentEntry',[{id:'te-1',tournament_id:'t-1',user_email:'PLAYER@EXAMPLE.COM'}]);
  await write('LobbyInvite',[{id:'li-1',from_email:'player@example.com',to_email:'other@example.com',match_id:'m-1',match_code:'ABCD'}]);
  await write('ChatMessage',[{id:'cm-1',match_id:'m-1',author_email:'player@example.com',body:'hello'}]);
  let result=run();
  assert.equal(result.status,0,String(result.error||'')+'\\n'+result.stderr+'\\n'+result.stdout);
  assert.match(result.stdout,/"mode": "DRY RUN"/);
  assert.match(result.stdout,/"profiles": 1/);
  assert.match(result.stdout,/"CardSet": 1/);
  assert.match(result.stdout,/no network calls or writes/);

  await write('CardSet',[{id:'set-1',key:'core',name:'Core',cards:'{invalid'}]);
  result=run();
  assert.equal(result.status,2);
  assert.match(result.stderr,/contains invalid JSON/);

  await write('CardSet',[{id:'set-1',key:'core',name:'Core',cards:'[]'}]);
  await write('TournamentEntry',[{id:'te-1',tournament_id:'missing-tournament',user_email:'player@example.com'}]);
  result=run();
  assert.equal(result.status,2);
  assert.match(result.stderr,/references missing tournament_id/);

  const csvInput=path.join(temp,'csv-export');
  await mkdir(csvInput,{recursive:true});
  for(const name of entities){
    if(name==='Tournament'||name==='TournamentEntry')continue;
    const headers=name==='PlayerProfile'?'id,user_email,display_name':'id';
    await writeFile(path.join(csvInput,name+'_export.csv'),headers+'\\n');
  }
  await writeFile(path.join(csvInput,'PlayerProfile_export.csv'),'id,user_email,display_name\\np-csv,player@example.com,CSV Player\\n');
  await writeFile(path.join(csvInput,'Deck_export.csv'),'id,name,owner_email,cards,is_active\\nd-csv,CSV Deck,player@example.com,"{""livewire"":3,""earthwire"":2}",true\\n');
  await writeFile(path.join(csvInput,'Match_export.csv'),'id,seat_colors\\nm-csv,"{}"\\n');
  await writeFile(path.join(csvInput,'MatchResult_export.csv'),'id,player_email,won,mode,variant,scenario,difficulty,turns,units_destroyed,teammate_emails\\nr-csv,player@example.com,true,solo,classic,standard,normal,4,,\\n');
  result=spawnSync(process.execPath,[importer,'--input',csvInput],{encoding:'utf8',env:{...process.env,SUPABASE_URL:'',SUPABASE_SERVICE_ROLE_KEY:''}});
  assert.equal(result.status,0,String(result.error||'')+'\\n'+result.stderr+'\\n'+result.stdout);
  assert.match(result.stdout,/"mode": "DRY RUN"/);
  assert.match(result.stdout,/"PlayerProfile": 1/);
  assert.match(result.stdout,/"Deck": 1/);
  assert.match(result.stdout,/"Match": 1/);
  assert.match(result.stdout,/"MatchResult": 1/);
  assert.match(result.stdout,/"Tournament": 0/);
  assert.match(result.stdout,/"TournamentEntry": 0/);
  process.stdout.write('Base44 migration dry-run tests passed (JSON fixtures, CSV exports, optional empty tournament entities, malformed JSON, and missing FK).\\n');
} finally {
  await rm(temp,{recursive:true,force:true});
}
