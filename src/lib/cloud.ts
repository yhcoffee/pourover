import {type Coffee,seed} from "./recipes";
import {validateCoffees} from "./storage";

export type Library={coffees:Coffee[];revision:number};
type Stored={revision:number;payload:string};
type FirebaseConfig={apiKey:string;authDomain:string;databaseURL:string;projectId:string;storageBucket:string;messagingSenderId:string;appId:string};
type FirebaseSdk={getDatabase:(app:unknown)=>unknown;ref:(database:unknown,path:string)=>unknown;get:(ref:unknown)=>Promise<{val:()=>unknown}>;onValue:(ref:unknown,fn:(snapshot:{val:()=>unknown})=>void,error?:(e:Error)=>void)=>()=>void;runTransaction:(ref:unknown,fn:(current:unknown)=>Stored|undefined,options:{applyLocally:boolean})=>Promise<{committed:boolean;snapshot:{val:()=>unknown}}>};
declare global {interface Window { YIHUI_POUROVER_FIREBASE_CONFIG?:FirebaseConfig; }}
export const LIBRARY_PATH="pourover/library";
export function decode(value:unknown):Library{
 if(!value||typeof value!=="object")throw Error("The cloud recipe library has an unexpected format.");
 const data=value as Stored;
 if(!Number.isSafeInteger(data.revision)||data.revision<1||typeof data.payload!=="string")throw Error("The cloud recipe library has an unexpected format.");
 return {revision:data.revision,coffees:validateCoffees(JSON.parse(data.payload))};
}
export function encode(data:Library):Stored{return {revision:data.revision,payload:JSON.stringify(validateCoffees(data.coffees))}}
const sorted=(v:Coffee[])=>[...v.filter(c=>!c.deprecated),...v.filter(c=>c.deprecated)];
export class ConflictError extends Error{constructor(){super("Another device changed the recipe library. Your changes have not been published. Reload the latest recipes before editing again.");this.name="ConflictError"}}
export class CloudLibrary{
 private connected=false;private closed=false;private connectionUnsub?:()=>void;private valueUnsub?:()=>void;private timer?:ReturnType<typeof setTimeout>;private resolveRead?: (data:Library)=>void;private rejectRead?: (e:Error)=>void;private ready=false;
 private latest?:Library;
 constructor(private sdk:FirebaseSdk,private db:unknown,private onData:(data:Library)=>void,private onIssue:(message:string)=>void){}
 async start():Promise<Library>{
  const api=this.sdk,storage=api.ref(this.db,LIBRARY_PATH);
  return new Promise((resolve,reject)=>{
   this.resolveRead=resolve;this.rejectRead=reject;
   const fail=(e:Error)=>{if(this.closed)return;const message=e.message||String(e);if(!this.ready){clearTimeout(this.timer);this.rejectRead?.(e);this.close()}else this.onIssue(message)};
   this.timer=setTimeout(()=>fail(Error("Still connecting to Firebase. Check your internet connection and database rules, then retry.")),15000);
   let reading=false;
   this.connectionUnsub=api.onValue(api.ref(this.db,".info/connected"),async snapshot=>{
    if(this.closed)return;
    this.connected=snapshot.val()===true;
    if(!this.connected){if(this.ready)this.onIssue("Connection lost. Edits are paused until Firebase reconnects.");return;}
    if(reading)return;
    reading=true;
    try{
     let result=await api.get(storage);
     if(this.closed||!this.connected)return;
     if(result.val()===null){
      if(this.ready)throw Error("The shared library was removed. Reload or restore a backup; no starter records were written.");
      // A transaction only seeds a confirmed empty location; competing initializers cannot overwrite it.
      const init=await api.runTransaction(storage,current=>current===null?encode({revision:1,coffees:sorted(seed)}):undefined,{applyLocally:false});
      if(this.closed||!this.connected)return;
      result=init.committed?init.snapshot:await api.get(storage);
     }
     if(this.closed||!this.connected)return;
     const first=decode(result.val());
     this.latest=first;this.onIssue("");
     if(!this.ready){this.ready=true;clearTimeout(this.timer);this.resolveRead?.(first)}else this.onData(first);
     this.valueUnsub?.();
     const initialRaw=result.val() as Stored;let firstEvent=true;
     this.valueUnsub=api.onValue(storage,s=>{
      if(this.closed||!this.connected)return;
      try{
       const raw=s.val();
       if(firstEvent){firstEvent=false;const current=raw as Stored|null;if(current&&current.revision===initialRaw.revision&&current.payload===initialRaw.payload)return;}
       const next=decode(raw);
       // Never reveal a lower revision from stale cache or overwrite it.
       if(this.latest&&next.revision<this.latest.revision){this.onIssue("Cloud revision changed unexpectedly. Reload before making edits.");return}
       this.latest=next;this.onData(next);
      }catch(e){fail(e as Error)}
     },fail);
    }catch(e){fail(e as Error)}finally{reading=false}
   },fail);
  });
 }
 async save(coffees:Coffee[],expected:Library):Promise<Library>{
  if(this.closed||!this.ready||!this.connected)throw Error("Not connected to Firebase. Your changes have not been published.");
  const next={revision:expected.revision+1,coffees:validateCoffees(sorted(coffees))};
  const before=encode(expected),after=encode(next);
  // The SDK first invokes a transaction with its local cache; an absent local value is safe
  // to propose only with a server-side compare. Abort on any differing server revision or payload.
  const result=await this.sdk.runTransaction(this.sdk.ref(this.db,LIBRARY_PATH),current=>{
   if(current===null)return undefined;
   if(typeof current!=="object")return undefined;
   const stored=current as Stored;
   return stored.revision===before.revision&&stored.payload===before.payload?after:undefined;
  },{applyLocally:false});
  if(!result.committed)throw new ConflictError();
  const saved=decode(result.snapshot.val());this.latest=saved;
  return saved;
 }
 close(){this.closed=true;clearTimeout(this.timer);this.connectionUnsub?.();this.valueUnsub?.();}
}

export async function openCloud(onData:(data:Library)=>void,onIssue:(message:string)=>void){
 const config=window.YIHUI_POUROVER_FIREBASE_CONFIG;
 if(!config?.databaseURL)throw Error("Firebase Realtime Database configuration is missing.");
 const appUrl="https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
 const dbUrl="https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";
 const [app,sdk]=await Promise.all([import(appUrl),import(dbUrl)]);
 const existing=app.getApps().find((x:{name:string})=>x.name==="yihui-pourover");
 const instance=existing||app.initializeApp(config,"yihui-pourover");
 return new CloudLibrary(sdk, sdk.getDatabase(instance),onData,onIssue);
}
