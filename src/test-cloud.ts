import assert from 'node:assert/strict';
import {CloudLibrary,encode,decode,ConflictError} from './lib/cloud';
import {seed} from './lib/recipes';
const flush=()=>new Promise<void>(res=>setTimeout(res,0));
function mock(initial:unknown){
 let remote=initial,reads=0,writes=0;const cb=new Map<string,any>();
 const sdk:any={ref:(_:any,path:string)=>path,onValue:(path:string,listener:any)=>{cb.set(path,listener);return()=>cb.delete(path)},get:async()=>{reads++;return {val:()=>remote}},runTransaction:async(_:any,update:any)=>{const next=update(remote);if(next===undefined)return {committed:false,snapshot:{val:()=>remote}};writes++;remote=next;return {committed:true,snapshot:{val:()=>remote}}}};
 const notes:string[]=[],received:any[]=[];const cloud=new CloudLibrary(sdk,{},d=>received.push(d),e=>notes.push(e));
 return {cloud,cb,notes,received,reads:()=>reads,writes:()=>writes,setRemote:(v:any)=>{remote=v},remote:()=>remote};
}
{
 const m=mock(encode({revision:4,coffees:seed}));let confirmed=false;
 const p=m.cloud.start().then(d=>{confirmed=true;return d});await flush();
 assert.equal(confirmed,false);assert.equal(m.reads(),0);
 await m.cb.get('.info/connected')({val:()=>true});const current=await p;assert.equal(current.revision,4);assert.equal(m.writes(),0);
 const next=await m.cloud.save([...current.coffees].reverse(),current);assert.equal(next.revision,5);assert.equal(m.writes(),1);
 await assert.rejects(()=>m.cloud.save(current.coffees,current),ConflictError);assert.equal(m.writes(),1);
 m.cb.get('pourover/library')({val:()=>encode({revision:6,coffees:seed})});assert.equal(m.received.at(-1).revision,6);
 await m.cb.get('.info/connected')({val:()=>false});await assert.rejects(()=>m.cloud.save(next.coffees,next),/Not connected/);m.cloud.close();
 console.log('PASS confirmed read, revision-checked autosave and stale conflict, remote update, offline protection');
}
{
 const m=mock(null);const p=m.cloud.start();await m.cb.get('.info/connected')({val:()=>true});const d=await p;assert.equal(d.revision,1);assert.equal(d.coffees.length,3);assert.equal(m.writes(),1);m.cloud.close();
 console.log('PASS initial seed only after confirmed empty read');
}
{
 const m=mock({unexpected:true});const p=m.cloud.start();p.catch(()=>{});await m.cb.get('.info/connected')({val:()=>true});await assert.rejects(p,/unexpected format/);assert.equal(m.writes(),0);console.log('PASS malformed cloud data never overwritten');
}
{
 const d=decode(encode({revision:1,coffees:[]}));assert.deepEqual(d.coffees,[]);console.log('PASS empty library and blank recipe arrays remain intact');
}
