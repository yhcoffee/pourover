import {z} from "zod";
import {seed, type Coffee} from "./recipes";
export const STORAGE_KEY="yihui-pourover-local-v1";
const str=(n:number)=>z.string().max(n);
const amount=z.string().max(8).refine(v=>v===""||(/^\d{0,4}(\.\d{0,2})?$/.test(v)));
const brew=z.object({dripper:str(44),grind:str(16),temp:amount,unit:z.enum(["F","C"]),dose:amount,ice:amount,target:str(16),notes:str(160),steps:z.array(z.object({time:str(20),action:str(50),add:amount})).max(10)});
const coffee=z.object({id:str(80).min(1),name:str(70),roaster:str(50),origin:str(50),process:str(50),flavors:str(100),hot:brew,iced:brew,updated:str(40),deprecated:z.boolean().default(false)});
const coffeeList=z.array(coffee).max(150).refine(a=>new Set(a.map(c=>c.id)).size===a.length);
const state=z.object({coffees:coffeeList,revision:z.number().int().nonnegative()});
export function validateCoffees(v:unknown):Coffee[]{
 const parsed=coffeeList.safeParse(v);
 if(!parsed.success)throw Error("Check recipe fields: use non-negative gram and temperature values, no more than 10 steps, and valid field lengths.");
 return parsed.data;
}
export function readLocal(){
 let raw=localStorage.getItem(STORAGE_KEY);
 if(raw===null){
  const data={coffees:structuredClone(seed),revision:0};
  localStorage.setItem(STORAGE_KEY,JSON.stringify(data));
  return data;
 }
 const result=state.safeParse(JSON.parse(raw));
 if(!result.success)throw Error("The saved local recipe data could not be read. Restore a valid backup.");
 return result.data;
}
export function writeLocal(coffees:Coffee[],revision:number){
 const next=validateCoffees(coffees);
 const current=readLocal();
 if(current.revision!==revision)throw Error("Recipes changed in another tab. Reload before saving.");
 const data={coffees:next,revision:revision+1};
 localStorage.setItem(STORAGE_KEY,JSON.stringify(data));
 return data;
}
export function restoreLocal(coffees:Coffee[],revision:number){
 const data={coffees:validateCoffees(coffees),revision:revision+1};
 localStorage.setItem(STORAGE_KEY,JSON.stringify(data));return data;
}
export function exportFile(coffees:Coffee[]){
 const blob=new Blob([JSON.stringify({format:"yihui-pour-over",version:1,exportedAt:new Date().toISOString(),coffees},null,2)],{type:"application/json"});
 const u=URL.createObjectURL(blob);
 const a=document.createElement("a");a.href=u;a.download="Yihui_Pour_Over_Recipes_Backup_"+new Date().toISOString().slice(0,10)+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
export function readBackup(raw:string):Coffee[]{
 const value=JSON.parse(raw);
 if(value?.format!=="yihui-pour-over"||value?.version!==1)throw Error("Choose a valid Yihui pour-over backup JSON file.");
 return validateCoffees(value.coffees);
}
export function uuid(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2)}
