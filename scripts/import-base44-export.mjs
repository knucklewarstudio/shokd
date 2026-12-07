#!/usr/bin/env node
/**
 * Base44 -> Supabase migration utility.
 * Dry-run is the default and never contacts Supabase. Writes require --apply,
 * SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY. Never commit the service key.
 * Input: one JSON or CSV file per game-data entity, named <Entity>.json or <Entity>_export.csv.
 * Base44 built-in auth accounts are intentionally handled separately from game data.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ENTITY_TABLES = {
  AchievementClaim:'achievement_claims', CardInfo:'card_info', CardProperty:'card_properties',
  CardSet:'card_sets', CardUnlock:'card_unlocks', Tournament:'tournaments', Match:'matches',
  ChatMessage:'chat_messages', Deck:'decks', DiscordLink:'discord_links', Friendship:'friendships',
  GameMap:'game_maps', LobbyInvite:'lobby_invites', MatchResult:'match_results',
  PlayerPresence:'player_presence', SiteConfig:'site_config', TournamentEntry:'tournament_entries',
};
const TABLE_FIELDS = {
  achievement_claims:['user_email','achievement_id','card_set','crate_opened','card_id'],
  card_info:['card_id','name','type','cost','amp','cap','bonus','props','text','set','effect','amount','short'],
  card_properties:['name','text','behaviour','trigger','effect','amount','target','is_active'],
  card_sets:['key','name','blurb','crate_cost','crate_pulls','is_active','in_collector_pool','cards'],
  card_unlocks:['user_email','card_id'],
  tournaments:['name','mode','format','group_count','advance_per_group','points_per_kill','placement_points','status','starts_at','seats','prize_credits','notes'],
  matches:['code','status','mode','variant','players','scenario','map','seat_colors','host_email','host_ready','host_name','host_deck','guest_email','guest_ready','guest_name','guest_deck','ally_email','ally_ready','ally_name','ally_deck','foe_email','foe_ready','foe_name','foe_deck','p5_email','p5_ready','p5_name','p5_deck','p6_email','p6_ready','p6_name','p6_deck','spectators','winner_email','turn_number','game_state','tournament_id','tournament_result_recorded'],
  chat_messages:['match_id','author_email','author_name','body'],
  decks:['name','owner_email','cards','is_active'],
  discord_links:['user_email','code','discord_id','discord_name','linked'],
  friendships:['user_email','friend_email','friend_name'],
  game_maps:['key','name','blurb','size','rows','cols','spawns','nodes','is_active'],
  lobby_invites:['from_email','from_name','to_email','match_id','match_code','status'],
  match_results:['player_email','player_name','opponent_email','opponent_name','teammate_emails','won','mode','variant','scenario','difficulty','turns','units_destroyed'],
  player_presence:['user_email','display_name','last_seen'],
  site_config:['key','value'],
  tournament_entries:['tournament_id','tournament_name','user_email','display_name','discord_id','discord_name','group_id','group_name','kills','placement','points','processed_matches'],
};
const JSON_FIELDS = {
  card_sets:{cards:'array'}, tournaments:{placement_points:'object'},
  matches:{seat_colors:'any',host_deck:'any',guest_deck:'any',ally_deck:'any',foe_deck:'any',p5_deck:'any',p6_deck:'any',spectators:'array',game_state:'object'},
  decks:{cards:'any'}, game_maps:{spawns:'array',nodes:'array'},
  match_results:{teammate_emails:'array'}, tournament_entries:{processed_matches:'array'},
};
const EMAIL_FIELDS = new Set(['user_email','owner_email','friend_email','from_email','to_email','author_email','player_email','opponent_email','host_email','guest_email','ally_email','foe_email','p5_email','p6_email','winner_email']);
const ORDER = ['card_info','card_properties','card_sets','game_maps','site_config','tournaments','matches','achievement_claims','card_unlocks','decks','discord_links','friendships','player_presence','match_results','tournament_entries','lobby_invites','chat_messages'];

function parseArgs(argv) {
  const out={input:null,apply:false,help:false};
  for(let i=0;i<argv.length;i++){if(argv[i]==='--input')out.input=argv[++i];else if(argv[i]==='--apply')out.apply=true;else if(argv[i]==='--help'||argv[i]==='-h')out.help=true;else throw new Error('Unknown argument: '+argv[i]);}
  return out;
}
function rowsFrom(value,file){
  const rows=Array.isArray(value)?value:value&&Array.isArray(value.data)?value.data:value&&Array.isArray(value.items)?value.items:value&&Array.isArray(value.results)?value.results:null;
  if(!rows)throw new Error(file+' must contain an array or {data/items/results: []}');
  return rows;
}
function parseJson(value,expected,label){
  if(value===undefined||value===null||value==='')return null;
  let parsed=value;
  if(typeof value==='string'){try{parsed=JSON.parse(value);}catch{throw new Error(label+' contains invalid JSON');}}
  if(expected==='array'&&!Array.isArray(parsed))throw new Error(label+' must be a JSON array');
  if(expected==='object'&&(Array.isArray(parsed)||typeof parsed!=='object'))throw new Error(label+' must be a JSON object');
  return parsed;
}
const email = value => typeof value==='string'?value.trim().toLowerCase():value;
function normalize(entity,row,errors){
  const table=ENTITY_TABLES[entity];if(!table||!row||typeof row!=='object'||Array.isArray(row))return null;
  if(!row.id)errors.push(entity+' record has no legacy id');
  const out={legacy_id:row.id==null?null:String(row.id)};
  for(const field of TABLE_FIELDS[table]){
    if(row[field]===undefined)continue;
    let value=row[field];
    if(value==='')continue;
    if(EMAIL_FIELDS.has(field))value=email(value);
    if(JSON_FIELDS[table]?.[field]){
      try{
        value=parseJson(value,JSON_FIELDS[table][field],entity+'.'+field+' ('+row.id+')');
        if(table==='decks'&&field==='cards'&&value&&!Array.isArray(value)&&typeof value==='object')value=Object.entries(value);
        if(table==='decks'&&field==='cards'&&!Array.isArray(value))throw new Error(entity+'.cards ('+row.id+') must be a JSON object or array');
      }catch(e){errors.push(e.message);continue;}
    }
    if(table==='card_info'&&field==='props'&&typeof value==='string'){try{value=JSON.parse(value);}catch{value=value.split(',').map(x=>x.trim()).filter(Boolean);}}
    if(table==='site_config'&&field==='value'&&typeof value!=='string')value=JSON.stringify(value);
    out[field]=value;
  }
  const created=row.created_at??row.created_date,updated=row.updated_at??row.updated_date;
  if(created)out.created_at=created;if(updated)out.updated_at=updated;
  return out;
}
function parseCsv(text,file){
  const source=text.replace(/^\uFEFF/,'');
  if(!source.trim())return[];
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    if(quoted){
      if(ch==='"'&&source[i+1]==='"'){field+='"';i++;}
      else if(ch==='"')quoted=false;
      else field+=ch;
    }else if(ch==='"'){quoted=true;}
    else if(ch===','){row.push(field);field='';}
    else if(ch==='\n'||ch==='\r'){
      if(ch==='\r'&&source[i+1]==='\n')i++;
      row.push(field);field='';
      if(row.some(value=>value!==''))rows.push(row);
      row=[];
    }else field+=ch;
  }
  if(quoted)throw new Error(file+' contains an unterminated quoted CSV field');
  if(field!==''||row.length){row.push(field);if(row.some(value=>value!==''))rows.push(row);}
  if(!rows.length)return[];
  const headers=rows.shift().map(value=>value.trim());
  if(headers.some(value=>!value))throw new Error(file+' contains an empty column name');
  return rows.map((values,index)=>{
    if(values.length!==headers.length)throw new Error(file+' row '+(index+2)+' has '+values.length+' fields; expected '+headers.length);
    return Object.fromEntries(headers.map((header,i)=>[header,values[i]]));
  });
}
async function readEntity(dir,name,errors){
  for(const file of [name+'.json',name+'_export.csv',name+'.csv']){
    try{
      const content=await fs.readFile(path.join(dir,file),'utf8');
      return file.endsWith('.json')?rowsFrom(JSON.parse(content),file):parseCsv(content,file);
    }catch(e){
      if(e.code==='ENOENT')continue;
      errors.push(e.message);return[];
    }
  }
  if(name==='Tournament'||name==='TournamentEntry')return[];
  errors.push('Missing required export file: '+name+'.json or '+name+'_export.csv');
  return[];
}
async function load(dir){
  const loaded={},errors=[];
  for(const entity of Object.keys(ENTITY_TABLES)){const raw=await readEntity(dir,entity,errors);loaded[entity]=raw.map(r=>normalize(entity,r,errors)).filter(Boolean);}
  loaded.PlayerProfile=await readEntity(dir,'PlayerProfile',errors);
  return{loaded,errors};
}
function buildProfiles(playerProfiles,users,errors){
  const usersByEmail=new Map();
  for(const u of users){const e=email(u.email);if(e)usersByEmail.set(e,u);}
  const byEmail=new Map();
  for(const p of playerProfiles){
    const e=email(p.user_email||p.email);if(!e){errors.push('PlayerProfile '+(p.id??'(no id)')+' has no email');continue;}
    if(byEmail.has(e))errors.push('Duplicate PlayerProfile email: '+e);
    const u=usersByEmail.get(e),legacy=p.id??u?.id;
    if(!legacy)errors.push('PlayerProfile '+e+' has no legacy id');
    byEmail.set(e,{legacy_id:String(legacy??''),email:e,role:u?.role==='admin'?'admin':'user',display_name:p.display_name??u?.full_name??u?.name??null,games:p.games??0,wins:p.wins??0,losses:p.losses??0,streak:p.streak??0,best_streak:p.best_streak??0,credits:p.credits??0,default_mode:p.default_mode??'solo',default_difficulty:p.default_difficulty??'normal',created_at:p.created_at??p.created_date,updated_at:p.updated_at??p.updated_date});
  }
  for(const[e,u]of usersByEmail)if(!byEmail.has(e)){if(!u.id)errors.push('User '+e+' has no legacy id');byEmail.set(e,{legacy_id:String(u.id??''),email:e,role:u.role==='admin'?'admin':'user',display_name:u.full_name??u.name??null});}
  return[...byEmail.values()];
}
function validateRelations(loaded,errors){
  const ids=name=>new Set((loaded[name]||[]).map(r=>r.legacy_id).filter(Boolean));
  const tournaments=ids('Tournament'),matches=ids('Match');
  for(const[entity,field,target]of[['Match','tournament_id',tournaments],['TournamentEntry','tournament_id',tournaments],['LobbyInvite','match_id',matches],['ChatMessage','match_id',matches]]){
    for(const r of loaded[entity]||[])if(r[field]!=null&&!target.has(String(r[field])))errors.push(entity+' '+r.legacy_id+' references missing '+field+' legacy id '+r[field]);
  }
}
async function authUsers(client){
  const out=[];for(let page=1;page<=100;page++){const{data,error}=await client.auth.admin.listUsers({page,perPage:1000});if(error)throw error;out.push(...data.users);if(data.users.length<1000)return out;}
  throw new Error('Auth user pagination exceeded 100,000; aborting');
}
async function upsert(client,table,rows,onConflict='legacy_id'){
  if(!rows.length)return;
  const{error}=await client.from(table).upsert(rows,{onConflict,ignoreDuplicates:false});
  if(error)throw new Error('Import into '+table+' failed: '+error.message);
}
async function legacyMap(client,table){
  const map=new Map();for(let from=0;;from+=1000){const{data,error}=await client.from(table).select('id,legacy_id').range(from,from+999);if(error)throw new Error('Could not read '+table+' legacy IDs: '+error.message);for(const r of data)if(r.legacy_id)map.set(String(r.legacy_id),r.id);if(data.length<1000)break;}return map;
}
async function apply(loaded,profiles){
  const { createClient } = await import('@supabase/supabase-js');
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)throw new Error('--apply requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const users=await authUsers(client),byEmail=new Map(users.filter(u=>u.email&&u.email_confirmed_at).map(u=>[email(u.email),u]));
  const mapped=[];
  for(const p of profiles){const u=byEmail.get(p.email);if(!u)throw new Error('No verified Supabase Auth user for '+p.email+'; complete the account claim and email verification before importing player data');mapped.push({...p,id:u.id});}
  await upsert(client,'profiles',mapped,'id');
  const idMaps={};
  for(const table of ORDER){
    const entity=Object.keys(ENTITY_TABLES).find(k=>ENTITY_TABLES[k]===table),rows=(loaded[entity]||[]).map(r=>({...r}));
    for(const r of rows){
      if(table==='matches'&&r.tournament_id!=null)r.tournament_id=idMaps.tournaments?.get(String(r.tournament_id));
      if(table==='tournament_entries')r.tournament_id=idMaps.tournaments?.get(String(r.tournament_id));
      if(table==='lobby_invites'&&r.match_id!=null)r.match_id=idMaps.matches?.get(String(r.match_id));
      if(table==='chat_messages')r.match_id=idMaps.matches?.get(String(r.match_id));
    }
    const unresolved=rows.some(r=>(table==='tournament_entries'&&!r.tournament_id)||(table==='matches'&&r.legacy_id&&loaded.Match.find(x=>x.legacy_id===r.legacy_id)?.tournament_id!=null&&!r.tournament_id)||(table==='lobby_invites'&&loaded.LobbyInvite.find(x=>x.legacy_id===r.legacy_id)?.match_id!=null&&!r.match_id)||(table==='chat_messages'&&!r.match_id));
    if(unresolved)throw new Error('Foreign-key resolution failed for '+table+'; dependent writes stopped');
    await upsert(client,table,rows);idMaps[table]=await legacyMap(client,table);
  }
  return{profiles:mapped.length,applicationTables:ORDER.length};
}
async function main(){
  const a=parseArgs(process.argv.slice(2));
  if(a.help||!a.input){process.stdout.write('Usage: node scripts/import-base44-export.mjs --input <export-directory> [--apply]\nDry-run is default; --apply requires service-role credentials.\n');if(!a.input)process.exitCode=1;return;}
  const{loaded,errors}=await load(a.input),profiles=buildProfiles(loaded.PlayerProfile,[],errors);validateRelations(loaded,errors);
  const summary={};for(const[k,v]of Object.entries(loaded))summary[k]=v.length;summary.profiles=profiles.length;
  const report={mode:a.apply?'APPLY':'DRY RUN',summary,totalRows:Object.values(loaded).reduce((total,rows)=>total+rows.length,0),errors};
  if(errors.length){process.stderr.write(JSON.stringify(report,null,2)+'\n');process.exitCode=2;return;}
  if(a.apply){report.result=await apply(loaded,profiles);report.note='Only existing Auth users are matched. Passwords are not migrated and no Auth users are created.';}
  else{report.authAccountCheck='Skipped; dry-run makes no network calls or writes';report.nextStep='Resolve all validation issues, review counts, back up the database, and obtain explicit approval before --apply.';}
  process.stdout.write(JSON.stringify(report,null,2)+'\n');
}
main().catch(e=>{process.stderr.write('Migration aborted: '+e.message+'\n');process.exitCode=1;});
