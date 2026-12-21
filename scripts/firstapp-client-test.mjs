import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(name, deps={}) {
  const source = readFileSync(new URL('../src/services/'+name+'.ts',import.meta.url),'utf8');
  const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exports={};
  new Function('require','exports','window',js)(key=>{assert(key in deps);return deps[key]},exports,{});
  return exports;
}
const {mergeEntryHistory}=load('mergeEntryHistory');
const a={id:'local',createdAt:'2026-01-02'};
const b={id:'older',createdAt:'2026-01-01'};
assert.deepEqual(mergeEntryHistory([a,b],[]),[a,b]);
assert.deepEqual(mergeEntryHistory([{...a,supabaseId:'remote'},b],[{...a,id:'remote'}]),[{...a,id:'remote'},b]);
const storage=new Map([['testProfileId','legacy']]);
let session=null,signIns=0,profiles=0;
const supabase={
  auth:{
    getSession:async()=>({data:{session}}),
    signInAnonymously:async()=>{signIns++; session={user:{id:'new'}};return {data:{session}}},
  },
  rpc:async name=>{assert.equal(name,'firstapp_profile');profiles++;return {data:'server-profile'}}
};
const deps={
  '@/src/lib/supabase':{supabase},
  '@react-native-async-storage/async-storage':{default:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}},
};
const service=load('sessionProfile',deps);
assert.equal(await service.loadProfileId(),null);
session={user:{id:'guest',is_anonymous:true}};
assert.equal(await service.loadProfileId(),null);
assert.equal(profiles,0);
session={user:{id:'member',is_anonymous:false}};
assert.deepEqual(await Promise.all([service.loadProfileId(),service.loadProfileId()]),['server-profile','server-profile']);
assert.equal(signIns,0);assert.equal(profiles,1);
const keys=[];
supabase.rpc=async (_,p)=>{keys.push(p.p_key);return keys.length===1?{status:0,error:true}:{status:200,data:{balance:48,transaction:{id:'txn'}}}};
const wallet=load('tokenDbService',{...deps,'./sessionProfile':service});
assert.equal((await wallet.changeWallet('scan_food','request-x')).balance,48);
assert.deepEqual(keys,['request-x','request-x']);
session=null;
assert.equal(await service.loadProfileId(),null);
assert.equal(signIns,0);
assert.equal(storage.get('testProfileId'),'legacy');
const scoped = load('accountStorage',deps);
scoped.selectAccount('member');
await scoped.default.setItem('nutritionProfile','first');
scoped.selectAccount('other');
assert.equal(await scoped.default.getItem('nutritionProfile'),undefined);
scoped.selectAccount('member');
assert.equal(await scoped.default.getItem('nutritionProfile'),'first');
scoped.selectAccount(null);
assert.throws(()=>scoped.default.getItem('nutritionProfile'));
console.log('PASS: signed-in profiles only, account isolation, session loss and wallet retry');
