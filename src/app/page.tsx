"use client";
import {useEffect,useMemo,useState,useRef,memo} from "react";
import {Coffee as CoffeeIcon, Snowflake, Plus, Search, Pencil, Printer, Copy, Archive, ArchiveRestore, Trash2, X, ChevronUp, ChevronDown, Check, ChevronLeft, AlertCircle, Settings, Download, Upload} from "lucide-react";
import {exportFile,readBackup,uuid,validateCoffees} from "../lib/storage";
import {openCloud,CloudLibrary,ConflictError,type Library} from "../lib/cloud";
import {type Coffee,type Brew,type Step,blankCoffee,blankBrew,cumulative,total,fmt,isSet} from "../lib/recipes";

type Kind="hot"|"iced";
const cap=(k:Kind)=>k==="hot"?"Hot":"Iced";
const clone=<T,>(v:T):T=>JSON.parse(JSON.stringify(v));
const today=()=>new Date().toLocaleDateString("en-CA");
const displayName=(c:Coffee)=>c.name.trim()||"Untitled coffee";
const activeFirst=(items:Coffee[])=>[...items.filter(c=>!c.deprecated),...items.filter(c=>c.deprecated)];
const validAmount=(value:string)=>/^\d{0,4}(\.\d{0,2})?$/.test(value);
const icon=(k:Kind)=>k==="hot"?<CoffeeIcon size={16}/>:<Snowflake size={16}/>;
const g=(v:string|number)=>v!==""?v+"g":"—";
function Stats({b,k}:{b:Brew;k:Kind}){
 return <div className={"stats "+(k==="iced"?"five":"")}>{[
 ["GRIND",b.grind||"—"],["TEMP",b.temp?b.temp+"°"+b.unit:"—"],["COFFEE",g(b.dose)],...(k==="iced"?[["ICE",g(b.ice)]]:[]),["WATER",total(b)>0?g(fmt(total(b))):"—"]
 ].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>;
}
function BrewCard({c,k,print=false}:{c:Coffee;k:Kind;print?:boolean}){
 const b=c[k];const set=isSet(b);const dense=b.steps.length>7||b.steps.reduce((n,s)=>n+s.action.length,0)>220;
 return <article className={"brew-card "+(print?"paper-card print-brew-section":"")+(print&&dense?" dense":"")}>
   {print?<div className="print-brew-heading"><span className={"type-tag "+k}>{icon(k)} {cap(k).toUpperCase()}</span></div>:<div className="brew-heading"><h3>{icon(k)} {cap(k)} recipe</h3><span className={set?"status ready":"status"}>{set?"Recipe entered":"Not set"}</span></div>}
   {set?<><div className="dripper">{b.dripper||"Dripper not specified"}</div>
   <Stats b={b} k={k}/>
   <table className="pour-table"><thead><tr><th>TIME</th><th>ACTION</th><th>ADD</th><th>SCALE</th></tr></thead><tbody>{cumulative(b).map((s,i)=><tr key={i}><td>{s.time||"—"}</td><td>{s.action||"—"}</td><td>{s.add!==""?"+"+g(s.add):"—"}</td><td>{g(fmt(s.scale))}</td></tr>)}</tbody></table>
   {b.steps.length===0&&<div className="empty-steps">No pour steps entered</div>}
   <div className="drawdown"><span>DRAWDOWN COMPLETE</span><strong>{b.target||"—"}</strong></div>
   {b.notes&&<p className="brew-notes">{b.notes}</p>}
   {!print&&Number(b.dose)>0&&total(b)>0&&<div className="ratio">Brew ratio · 1:{fmt(total(b)/Number(b.dose))}{k==="iced"&&Number(b.ice)>0?"  ·  Total water + ice: "+fmt(total(b)+Number(b.ice))+"g":""}</div>}
   </>:<div className="missing-brew"><span>{cap(k)} recipe not set</span>{!print&&<p>Enter the recipe before using this card for service.</p>}</div>}
 </article>;
}
function PrintPair({c}:{c:Coffee}){
 return <article className="pair-card">
   <header className="pair-header">
     <h3 className="pair-name">{displayName(c)}</h3>
     <dl className="coffee-meta print-meta">{[["Roaster",c.roaster],["Origin",c.origin],["Process",c.process]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||"—"}</dd></div>)}</dl>
     {c.flavors&&<p className="print-flavors">{c.flavors}</p>}
   </header>
   <BrewCard c={c} k="hot" print/>
   <BrewCard c={c} k="iced" print/>
 </article>;
}
function PrintSheet({pair}:{pair:Coffee[]}){
 return <div className="sheet">{[0,1].map(j=>pair[j]?<PrintPair key={pair[j].id} c={pair[j]}/>:<div className="pair-card empty-pair" key={j}/>)}</div>;
}
function Field({label,value,onChange,placeholder,max=70,type="text",required=false}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;max?:number;type?:string;required?:boolean}){
 return <label className="field"><span>{label}</span><input required={required} value={value} maxLength={max} inputMode={type==="number"?"decimal":undefined}  onChange={e=>{if(type!=="number"||validAmount(e.target.value))onChange(e.target.value)}} placeholder={placeholder}/></label>;
}
function BrewEditor({b,k,change,other}:{b:Brew;k:Kind;change:(b:Brew)=>void;other:Brew}){
 const set=(field:keyof Brew,value:any)=>change({...b,[field]:value});
 const stepChange=(i:number,key:keyof Step,value:string)=>change({...b,steps:b.steps.map((s,j)=>i===j?{...s,[key]:value}:s)});
 const move=(i:number,offset:number)=>{let a=[...b.steps];[a[i],a[i+offset]]=[a[i+offset],a[i]];set("steps",a)};
 return <div className="brew-editor">
   <div className="editor-section-head"><h3>{cap(k)} recipe</h3><div className="inline-actions">{isSet(other)&&!isSet(b)&&<button type="button" className="button small" onClick={()=>change({...clone(other),ice:""})}><Copy size={14}/> Copy {cap(k==="hot"?"iced":"hot")} as starting point</button>}{isSet(b)&&<button type="button" className="button small text-button" onClick={()=>{if(window.confirm("Clear this recipe?"))change(blankBrew())}}>Clear recipe</button>}</div></div>
   <div className="field-grid brew-fields">
   <Field label="Dripper" value={b.dripper} max={44} onChange={v=>set("dripper",v)} placeholder="V60 Switch"/>
   <Field label="Grind setting" value={b.grind} max={16} onChange={v=>set("grind",v)} placeholder="10.5"/>
   <div className="temperature-field"><Field label="Water temperature" value={b.temp} type="number" onChange={v=>set("temp",v)} placeholder="190"/><label className="field unit"><span>Unit</span><select value={b.unit} onChange={e=>set("unit",e.target.value)}><option value="F">°F</option><option value="C">°C</option></select></label></div>
   <Field label="Coffee dose (g)" value={b.dose} type="number" onChange={v=>set("dose",v)} placeholder="16"/>
   {k==="iced"&&<Field label="Ice in server (g)" value={b.ice} type="number" onChange={v=>set("ice",v)} placeholder="80"/>}
   <Field label="Drawdown target" value={b.target} max={16} onChange={v=>set("target",v)} placeholder="2:30"/>
   </div>
   <div className="editor-section-head steps-head"><h3>Pour sequence</h3><span className="muted">Total water <b>{fmt(total(b))}g</b></span></div>
   <div className="step-editor-scroll"><table className="step-editor-table"><thead><tr><th>Time</th><th>Action</th><th>Add (g)</th><th>Scale</th><th aria-label="Move or remove step"/></tr></thead><tbody>{cumulative(b).map((s,i)=><tr key={i}>
     <td><input aria-label={"Step "+(i+1)+" time"} maxLength={20} value={s.time} onChange={e=>stepChange(i,"time",e.target.value)} placeholder="0:00"/></td>
     <td><input aria-label={"Step "+(i+1)+" action"} maxLength={50} value={s.action} onChange={e=>stepChange(i,"action",e.target.value)} placeholder="Bloom"/></td>
     <td><input aria-label={"Step "+(i+1)+" water addition"} maxLength={8} inputMode="decimal" value={s.add} onChange={e=>{if(validAmount(e.target.value))stepChange(i,"add",e.target.value)}} placeholder="0"/></td>
     <td className="scale">{fmt(s.scale)}g</td><td><div className="step-actions"><button type="button" className="icon-button" title="Move step up" disabled={i===0} onClick={()=>move(i,-1)}><ChevronUp size={15}/></button><button type="button" className="icon-button" title="Move step down" disabled={i===b.steps.length-1} onClick={()=>move(i,1)}><ChevronDown size={15}/></button><button type="button" className="icon-button" title="Remove step" onClick={()=>set("steps",b.steps.filter((_,j)=>j!==i))}><X size={15}/></button></div></td>
   </tr>)}</tbody></table></div>
   <button type="button" className="button dashed" disabled={b.steps.length>=10} onClick={()=>set("steps",[...b.steps,{time:"",action:"",add:""}])}><Plus size={16}/> Add pour step {b.steps.length>=10?"(10 max)":""}</button>
   <label className="field notes-field"><span>Service notes</span><textarea value={b.notes} maxLength={160} onChange={e=>set("notes",e.target.value)} placeholder="Optional · filter, agitation, switch position, ice instructions" rows={2}/><small>{b.notes.length}/160</small></label>
 </div>;
}
const MemoPrintSheet=memo(PrintSheet);
export default function App(){
 const [coffees,setCoffees]=useState<Coffee[]>([]),[revision,setRevision]=useState(0),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[selected,setSelected]=useState(""),[query,setQuery]=useState(""),[draft,setDraft]=useState<Coffee|null>(null),[tab,setTab]=useState<Kind>("hot"),[view,setView]=useState<"recipes"|"print"|"backup">("recipes"),[chosen,setChosen]=useState<string[]>([]),[notice,setNotice]=useState("");
 const [menuOpen,setMenuOpen]=useState(false);
 const menuTriggerRef=useRef<HTMLButtonElement>(null),menuCloseRef=useRef<HTMLButtonElement>(null);
 const [filter,setFilter]=useState<"all"|"active"|"deprecated">("all");
 const [slot,setSlot]=useState<{id:string;index:number;height:number}|null>(null);
 const listRef=useRef<HTMLDivElement>(null);
 const dragRef=useRef<{id:string;pointerId:number;x:number;y:number;row:HTMLElement;ghost:HTMLElement|null;index:number;initialIndex:number;height:number;grabX:number;grabY:number;started:boolean;visible:string[];deprecated:boolean;scrollFrame?:number}|null>(null);
 const dataRef=useRef<{coffees:Coffee[];revision:number}>({coffees:[],revision:0});
 const draftRef=useRef<Coffee|null>(null);
 const [editError,setEditError]=useState("");
 const editErrorRef=useRef("");
 const active=coffees.find(c=>c.id===selected);
 const activeCoffees=useMemo(()=>coffees.filter(c=>!c.deprecated),[coffees]);
 const filtered=useMemo(()=>coffees.filter(c=>(filter==="all"||(filter==="active"&&!c.deprecated)||(filter==="deprecated"&&c.deprecated))&&[c.name,c.roaster,c.origin,c.process,c.flavors].join(" ").toLowerCase().includes(query.toLowerCase())),[coffees,query,filter]);
 const printCoffees=useMemo(()=>{const byId=new Map(activeCoffees.map(c=>[c.id,c]));return chosen.map(id=>byId.get(id)).filter((c):c is Coffee=>!!c)},[activeCoffees,chosen]);
 const pages=useMemo(()=>Array.from({length:Math.ceil(printCoffees.length/2)},(_,i)=>printCoffees.slice(i*2,i*2+2)),[printCoffees]);
 const backupRef=useRef<HTMLInputElement>(null);
 const cloudRef=useRef<CloudLibrary|null>(null);
 const latestRef=useRef<Library|null>(null);
 const readyRef=useRef(false),busyRef=useRef(false),loadGeneration=useRef(0);
 const writingDraft=useRef(false),pendingDraft=useRef<Coffee|null>(null),closeRequested=useRef(false);
 const timerRef=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [saving,setSaving]=useState(false),[loaded,setLoaded]=useState(false),[connectionIssue,setConnectionIssue]=useState("");
 const [conflicted,setConflicted]=useState(false);
 function rememberData(data:Library){
  const next={...data,coffees:activeFirst(data.coffees)};
  dataRef.current=next;setCoffees(next.coffees);setRevision(next.revision);return next;
 }
 function applyData(data:Library,initial=false){
  const next=rememberData(data);
  setSelected(prev=>next.coffees.some(c=>c.id===prev)?prev:next.coffees[0]?.id||"");
  if(initial)setChosen(next.coffees.filter(c=>!c.deprecated).map(c=>c.id));
  else setChosen(old=>old.filter(id=>next.coffees.some(c=>c.id===id&&!c.deprecated)));
 }
 function acceptLatest(){
  const remote=latestRef.current;
  if(remote&&remote.revision>dataRef.current.revision&&!draftRef.current&&!busyRef.current)applyData(remote);
 }
 async function load(){
  const generation=++loadGeneration.current;
  cloudRef.current?.close();cloudRef.current=null;readyRef.current=false;latestRef.current=null;
  setLoaded(false);setMenuOpen(false);setLoading(true);setError("");setConnectionIssue("");
  try{
   const session=await openCloud(remote=>{
    if(generation!==loadGeneration.current)return;
    if(!latestRef.current||remote.revision>=latestRef.current.revision)latestRef.current=remote;
    if(readyRef.current)acceptLatest();
   },message=>{if(generation===loadGeneration.current)setConnectionIssue(message)});
   if(generation!==loadGeneration.current){session.close();return;}
   cloudRef.current=session;
   const data=await session.start();
   if(generation!==loadGeneration.current){session.close();return;}
   const observed=latestRef.current as Library|null;
   const newest=observed&&observed.revision>data.revision?observed:data;
   latestRef.current=newest;applyData(newest,true);readyRef.current=true;setLoaded(true);setConnectionIssue("");
  }catch(e){if(generation===loadGeneration.current)setError((e as Error).message||"Could not load shared recipes.");}
  finally{if(generation===loadGeneration.current)setLoading(false);}
 }
 useEffect(()=>{load();return()=>{++loadGeneration.current;cloudRef.current?.close();if(timerRef.current)clearTimeout(timerRef.current)}},[]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(""),3500);return()=>clearTimeout(t)},[notice]);
 // One write at a time, with a server-side revision check to prevent stale overwrites.
 async function persist(next:Coffee[]){
   if(busyRef.current||!readyRef.current||!cloudRef.current)return false;
   busyRef.current=true;setBusy(true);setError("");
   try{
    const data=await cloudRef.current.save(activeFirst(next),dataRef.current);
    rememberData(data);return true;
   }catch(e){setError((e as Error).message||"Cloud save failed.");return false;}
   finally{busyRef.current=false;setBusy(false);acceptLatest();}
 }
 async function importFile(file:File){try{
  const incoming=readBackup(await file.text());
  if(!window.confirm("Replace the shared library for EVERYONE with "+incoming.length+" coffees from this backup? Export a backup of the current library first."))return;
  if(await persist(incoming)){setSelected(incoming[0]?.id||"");setNotice("Backup restored");setError("");}
 }catch(e){setError((e as Error).message||"Could not restore the backup.");}finally{if(backupRef.current)backupRef.current.value="";}}
 function openEditor(c?:Coffee,k:Kind="hot"){
  if(busyRef.current||!readyRef.current)return;
  const value=c?clone(c):blankCoffee();draftRef.current=value;setDraft(value);setTab(k);setError("");editErrorRef.current="";setEditError("");setConflicted(false);closeRequested.current=false;
 }
 function finishEditor(){draftRef.current=null;setDraft(null);closeRequested.current=false;setSaving(false);acceptLatest();}
 async function flushDraft(){
  if(timerRef.current){clearTimeout(timerRef.current);timerRef.current=null}
  if(writingDraft.current||!pendingDraft.current)return;
  if(!cloudRef.current||!readyRef.current){editErrorRef.current="Not connected to Firebase.";setEditError(editErrorRef.current);setSaving(false);return}
  writingDraft.current=true;busyRef.current=true;setBusy(true);setSaving(true);
  try{
   while(pendingDraft.current){
    const c=pendingDraft.current;pendingDraft.current=null;
    const items=dataRef.current.coffees,exists=items.some(x=>x.id===c.id);
    try{
     const saved=await cloudRef.current.save(activeFirst(exists?items.map(item=>item.id===c.id?c:item):[c,...items]),dataRef.current);
     rememberData(saved);setSelected(c.id);editErrorRef.current="";setEditError("");setConflicted(false);
    }catch(e){
     if(!pendingDraft.current)pendingDraft.current=c;
     const message=(e as Error).message||"Cloud save failed.";editErrorRef.current=message;setEditError(message);setConflicted(e instanceof ConflictError);closeRequested.current=false;break;
    }
   }
  }finally{
   writingDraft.current=false;busyRef.current=false;setBusy(false);setSaving(false);
   if(closeRequested.current&&!pendingDraft.current&&!editErrorRef.current)finishEditor();
  }
 }
 function updateDraft(next:Coffee){
  const c={...next,updated:today()};draftRef.current=c;setDraft(c);pendingDraft.current=c;
  if(conflicted)return;
  setSaving(true);if(timerRef.current)clearTimeout(timerRef.current);
  timerRef.current=setTimeout(()=>{timerRef.current=null;void flushDraft()},180);
 }
 function retryDraft(){if(!conflicted){editErrorRef.current="";setEditError("");void flushDraft()}}
 function discardDraft(){
  if(writingDraft.current)return;
  if(!window.confirm("Discard unpublished changes and reload the shared recipe library?"))return;
  if(timerRef.current)clearTimeout(timerRef.current);timerRef.current=null;pendingDraft.current=null;editErrorRef.current="";setEditError("");setConflicted(false);finishEditor();void load();
 }
 function exportDraft(){
  const c=draftRef.current;if(!c)return;const items=dataRef.current.coffees;
  try{exportFile(validateCoffees(items.some(x=>x.id===c.id)?items.map(x=>x.id===c.id?c:x):[c,...items]));}catch(e){setError((e as Error).message)}
 }
 function closeEditor(){
  if(editErrorRef.current)return;
  if(writingDraft.current||pendingDraft.current){closeRequested.current=true;void flushDraft();return}
  finishEditor();
 }
 useEffect(()=>{if(!draft)return;const handle=(e:KeyboardEvent)=>{if(e.key==="Escape")closeEditor()};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle)},[!!draft]);
 async function duplicate(c:Coffee){const copy={...clone(c),id:uuid(),name:(displayName(c).slice(0,62)+" (copy)"),deprecated:false,updated:today()};if(await persist([copy,...dataRef.current.coffees])){setSelected(copy.id);setNotice("Coffee duplicated");}}
 async function changeStatus(c:Coffee){
   const deprecated=!c.deprecated;
   const next=[...dataRef.current.coffees.filter(x=>x.id!==c.id),{...c,deprecated,updated:today()}];
   if(await persist(next)){
    if(deprecated)setChosen(prev=>prev.filter(id=>id!==c.id));
    setNotice(deprecated?"Coffee deprecated":"Coffee revived");
   }
 }
 async function removeCoffee(c:Coffee){
   if(!window.confirm("Permanently delete "+displayName(c)+"? This removes its hot and iced recipes from the shared library for everyone. This cannot be undone."))return;
   const next=dataRef.current.coffees.filter(x=>x.id!==c.id);
   if(await persist(next)){setSelected(prev=>prev===c.id?next[0]?.id||"":prev);setChosen(prev=>prev.filter(id=>id!==c.id));setNotice("Coffee deleted");}
 }
 function closeMenu(){setMenuOpen(false);if(menuOpen&&window.matchMedia("(max-width:760px)").matches)menuTriggerRef.current?.focus({preventScroll:true})}
 function openPrint(id?:string){setChosen(id?[id]:dataRef.current.coffees.filter(c=>!c.deprecated).map(c=>c.id));setView("print");closeMenu();}
 function navigate(next:"recipes"|"backup"){setView(next);closeMenu();}
 useEffect(()=>{
  if(!menuOpen)return;
  menuCloseRef.current?.focus({preventScroll:true});
  const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape"){setMenuOpen(false);menuTriggerRef.current?.focus({preventScroll:true})}};
  const media=window.matchMedia("(min-width:761px)"),onResize=()=>{if(media.matches)setMenuOpen(false)};
  window.addEventListener("keydown",onKey);media.addEventListener("change",onResize);
  return()=>{window.removeEventListener("keydown",onKey);media.removeEventListener("change",onResize)};
 },[menuOpen]);
 async function reorderCoffee(id:string,targetId:string,after:boolean){
   if(id===targetId||busy||connectionIssue)return;
   const items=dataRef.current.coffees;
   const item=items.find(c=>c.id===id),dest=items.find(c=>c.id===targetId);if(!item||!dest||!!item.deprecated!==!!dest.deprecated)return;
   const next=items.filter(c=>c.id!==id);
   const target=next.findIndex(c=>c.id===targetId);if(target<0)return;
   next.splice(target+(after?1:0),0,item);
   if(next.every((c,i)=>c.id===items[i].id))return;
   if(await persist(next))setNotice("Coffee order saved");
 }
 function startDrag(e:React.PointerEvent<HTMLButtonElement>,id:string){
  const root=listRef.current,row=e.currentTarget.closest<HTMLElement>("[data-coffee-row]");
  if(e.button!==0||busy||connectionIssue||!root||!row||dragRef.current)return;
  const item=dataRef.current.coffees.find(c=>c.id===id);if(!item)return;
  const rect=row.getBoundingClientRect();
  root.setPointerCapture(e.pointerId);
  dragRef.current={id,pointerId:e.pointerId,x:e.clientX,y:e.clientY,row,ghost:null,index:filtered.findIndex(c=>c.id===id),initialIndex:filtered.findIndex(c=>c.id===id),height:rect.height,grabX:e.clientX-rect.left,grabY:e.clientY-rect.top,started:false,visible:filtered.filter(c=>c.id!==id).map(c=>c.id),deprecated:!!item.deprecated};
  e.preventDefault();
 }
 function updateDrag(d:NonNullable<typeof dragRef.current>){
  const root=listRef.current;if(!root||!d.ghost)return;
  d.ghost.style.left=(d.x-d.grabX)+"px";d.ghost.style.top=(d.y-d.grabY)+"px";
  const rows=Array.from(root.querySelectorAll<HTMLElement>("[data-coffee-row]")).filter(row=>row.dataset.coffeeRow!==d.id);
  const group=rows.filter(row=>!!dataRef.current.coffees.find(c=>c.id===row.dataset.coffeeRow)?.deprecated===d.deprecated);
  if(!group.length)return;
  const center=d.y-d.grabY+d.height/2;
  let before=group.find(row=>center<row.getBoundingClientRect().top+row.getBoundingClientRect().height/2);
  const index=before?d.visible.indexOf(before.dataset.coffeeRow!):d.visible.indexOf(group[group.length-1].dataset.coffeeRow!)+1;
  if(index!==d.index){d.index=index;setSlot({id:d.id,index,height:d.height});}
 }
 function scrollDrag(){
  const d=dragRef.current,root=listRef.current;if(!d?.started||!root)return;
  const bounds=root.getBoundingClientRect(),edge=30;
  if(d.y<bounds.top+edge&&root.scrollTop>0)root.scrollTop-=Math.min(12,Math.max(2,(bounds.top+edge-d.y)/3));
  else if(d.y>bounds.bottom-edge&&root.scrollTop+root.clientHeight<root.scrollHeight)root.scrollTop+=Math.min(12,Math.max(2,(d.y-bounds.bottom+edge)/3));
  updateDrag(d);
  d.scrollFrame=requestAnimationFrame(scrollDrag);
 }
 function moveDrag(e:React.PointerEvent<HTMLDivElement>){
  const d=dragRef.current;if(!d||e.pointerId!==d.pointerId)return;
  if(!d.started&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return;
  if(!d.started){
   const rect=d.row.getBoundingClientRect(),ghost=d.row.cloneNode(true) as HTMLElement;
   ghost.classList.add("sort-ghost");ghost.setAttribute("aria-hidden","true");ghost.inert=true;ghost.style.width=rect.width+"px";ghost.style.height=rect.height+"px";ghost.style.left=rect.left+"px";ghost.style.top=rect.top+"px";document.body.appendChild(ghost);
   d.ghost=ghost;d.started=true;setSlot({id:d.id,index:d.index,height:d.height});d.scrollFrame=requestAnimationFrame(scrollDrag);
  }
  d.x=e.clientX;d.y=e.clientY;updateDrag(d);
 }
 function endDrag(e:React.PointerEvent<HTMLDivElement>,cancel=false){
  const d=dragRef.current;if(!d||e.pointerId!==d.pointerId)return;
  dragRef.current=null;d.ghost?.remove();if(d.scrollFrame)cancelAnimationFrame(d.scrollFrame);setSlot(null);
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
  if(cancel||!d.started||d.index===d.initialIndex)return;
  const items=dataRef.current.coffees;
  const next=d.visible[d.index],prev=d.visible[d.index-1];
  const same=(id:string|undefined)=>id!==undefined&&!!items.find(c=>c.id===id)?.deprecated===d.deprecated;
  if(next&&same(next))reorderCoffee(d.id,next,false);
  else if(prev&&same(prev))reorderCoffee(d.id,prev,true);
 }
 function keyReorder(e:React.KeyboardEvent<HTMLButtonElement>,id:string){
  const offset=e.key==="ArrowUp"?-1:e.key==="ArrowDown"?1:0;
  if(!offset)return;e.preventDefault();
  const i=filtered.findIndex(c=>c.id===id),target=filtered[i+offset];
  if(target)reorderCoffee(id,target.id,offset>0);
 }
 function toggle(id:string){setChosen(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);}
 function movePrint(id:string,delta:number){setChosen(prev=>{const a=[...prev],i=a.indexOf(id);if(i+delta<0||i+delta>=a.length)return a;[a[i],a[i+delta]]=[a[i+delta],a[i]];return a});}
 function renderError(){return (error||connectionIssue)&&<div className="error" role="alert"><AlertCircle size={17}/><span>{error||connectionIssue}</span><button className="button small" onClick={load} disabled={loading||busy}>Reload</button></div>}
 if(!loaded)return <section className="cloud-gate" role="status" aria-live="polite"><div className="cloud-gate-inner"><a className="brand" href="https://yhcoffee.github.io/" aria-label="YIHUI home">YIHUI</a><h1>Pour Over</h1><p>{error||"Loading the shared recipe library…"}</p>{loading?<div className="cloud-spinner" aria-hidden="true"/>:<button type="button" className="button primary" onClick={load}>Retry connection</button>}</div></section>;
 return <>
 <div className={"app-shell "+(menuOpen?"nav-open":"")}>
 <aside className="app-navigation" id="pourNavigation" aria-label="Pour Over navigation">
 <div className="nav-head"><a className="brand" href="https://yhcoffee.github.io/" aria-label="YIHUI home">YIHUI</a><button type="button" className="nav-close icon-button" ref={menuCloseRef} aria-label="Close menu" onClick={closeMenu}><X size={22}/></button></div>
 <div className="nav-label">Pour Over</div>
 <nav className="nav-links" aria-label="Sections"><button type="button" className={view==="recipes"?"selected":""} onClick={()=>navigate("recipes")}><CoffeeIcon size={17}/> Coffees</button><button type="button" className={view==="print"?"selected":""} onClick={()=>openPrint()}><Printer size={17}/> Print cards</button></nav>
 <div className="nav-footer"><button type="button" className={"yh-data-link "+(view==="backup"?"selected":"")} onClick={()=>navigate("backup")}><span className="settings-icon" aria-hidden="true">⚙</span> Data &amp; Backup</button><div className="yh-version">YIHUI · Pour Over · v1.3</div></div>
 </aside>
 <div className="nav-scrim" aria-hidden="true" onClick={closeMenu}/>
 <div className="app-main"><header className="mobilebar yh-mobile-header"><button type="button" className="button small menu-trigger yh-menu-trigger" ref={menuTriggerRef} aria-label="Open menu" aria-expanded={menuOpen} aria-controls="pourNavigation" onClick={()=>setMenuOpen(true)}><svg className="yh-menu-icon" aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round"><path d="M2.5 4h11M2.5 8h11M2.5 12h11"/></svg><span>Menu</span></button><a className="brand yh-mobile-brand" href="https://yhcoffee.github.io/" aria-label="YIHUI home">YIHUI</a></header>
 <main className="main" key={view}>
 <div className="heading"><div><h1>{view==="print"?"Print brew cards":view==="backup"?"Data & Backup":"Pour Over"}</h1>{view==="print"&&<p>Two coffees per sheet · hot above iced · portrait A4</p>}</div>{view==="recipes"?<div className="heading-actions"><span className="active-count">{activeCoffees.length} active {activeCoffees.length===1?"coffee":"coffees"}</span><button className="button primary" onClick={()=>openEditor()} disabled={loading||busy||!!connectionIssue}><Plus size={16}/> New coffee</button></div>:view==="print"?<button className="button primary" disabled={!pages.length||loading} onClick={()=>window.print()}><Printer size={18}/> Print / Save PDF</button>:null}</div>
 {!draft&&renderError()}
 {loading?<div className="loading-panel">Loading your recipe library…</div>:view==="recipes"?<div className="workspace">
 <div className="library-toolbar" aria-label="Find coffees"><div className="search"><Search size={16}/><input placeholder="Search coffees" aria-label="Search coffees" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button className="icon-button" onClick={()=>setQuery("")} aria-label="Clear search"><X size={15}/></button>}</div>
 <div className="filter-row" aria-label="Coffee status">{(["all","active","deprecated"] as const).map(f=><button key={f} className={"chip "+(filter===f?"active":"")} onClick={()=>setFilter(f)}>{f==="all"?"All":f==="active"?"Active":"Deprecated"}</button>)}</div></div>
 <section className="library-list-panel" aria-label="Coffee list"><div className="result-caption">{filtered.length} {filtered.length===1?"result":"results"} · Drag ⠿ to reorder</div>
 <div className="coffee-list" ref={listRef} onPointerMove={moveDrag} onPointerUp={e=>endDrag(e)} onPointerCancel={e=>endDrag(e,true)} onLostPointerCapture={e=>endDrag(e,true)}>{(()=>{const rows=filtered.filter(c=>c.id!==slot?.id).map(c=><div key={c.id} data-coffee-row={c.id} className={"coffee-entry "+(c.deprecated?"is-deprecated":"")}>
 <button type="button" className="coffee-handle" disabled={busy||!!connectionIssue} title="Drag to reorder · ↑ ↓ on keyboard" aria-label={"Reorder "+displayName(c)+". Drag or use up and down arrow keys"} onPointerDown={e=>startDrag(e,c.id)} onKeyDown={e=>keyReorder(e,c.id)}>⠿</button>
 <button className={"coffee-item "+(selected===c.id?"active":"")} onClick={()=>{setSelected(c.id);setMenuOpen(false)}}><span className="coffee-name">{displayName(c)}</span><span className="coffee-sub">{[c.roaster,c.origin].filter(Boolean).join(" · ")||"Coffee details not set"}{c.deprecated&&<span className="deprecated-indicator"> · Deprecated</span>}</span><div className="coffee-status"><span className={isSet(c.hot)?"set":"unset"}><CoffeeIcon size={12}/> Hot</span><span className={isSet(c.iced)?"set":"unset"}><Snowflake size={12}/> Iced</span></div></button></div>);if(slot)rows.splice(slot.index,0,<div key="sort-slot" className="sort-slot" aria-hidden="true" style={{height:slot.height}}/>);return rows;})()}{!filtered.length&&<p className="empty-side">{query?"No matching coffees.":filter==="deprecated"?"No deprecated coffees.":"No coffees in this view."}</p>}</div></section>
 <section className="detail">{active?<><div className="detail-head"><div className="detail-top"><div className="detail-meta">{[active.roaster,active.origin,active.process].filter(Boolean).join(" / ")}</div><div className="detail-actions"><button className="button small print-coffee" disabled={active.deprecated} onClick={()=>openPrint(active.id)}>Print recipe</button><button className={"button small "+(active.deprecated?"revive":"deprecate")} onClick={()=>changeStatus(active)} disabled={busy||!!connectionIssue}>{active.deprecated?"Revive":"Deprecate"}</button><button className="button small" onClick={()=>duplicate(active)} disabled={busy||!!connectionIssue}>Duplicate</button><button className="button small" onClick={()=>openEditor(active)} disabled={busy||!!connectionIssue}>Edit</button></div></div><h2 className={active.deprecated?"deprecated-title":""}>{displayName(active)}</h2>{active.flavors&&<p className="flavors">{active.flavors}</p>}{active.deprecated&&<div className="deprecated-notice">This coffee is deprecated. Revive it to include it on printed brew cards.</div>}</div>
 <div className="detail-cards">{(["hot","iced"] as Kind[]).map(k=><div key={k} className="detail-card-wrap"><BrewCard c={active} k={k}/><button className="button edit-brew" disabled={busy||!!connectionIssue} onClick={()=>openEditor(active,k)}><Pencil size={15}/> {isSet(active[k])?"Edit "+cap(k).toLowerCase()+" recipe":"Add "+cap(k).toLowerCase()+" recipe"}</button></div>)}</div>
 <div className="detail-foot"><span>{active.updated?"Updated "+active.updated:""}</span><button className="button small danger" onClick={()=>removeCoffee(active)} disabled={busy||!!connectionIssue}><Trash2 size={14}/> Delete recipe</button></div></>:<div className="blank-detail"><CoffeeIcon size={38}/><h2>No coffee selected</h2><button className="button primary" onClick={()=>openEditor()}><Plus size={17}/> Add coffee</button></div>}</section></div>:view==="print"?<div className="print-workspace">
 <div className="print-selection-panel"><div className="sidebar-title"><h2>Print selection</h2><span>{chosen.length}</span></div><div className="print-select-actions"><button className="text-button" onClick={()=>setChosen(activeCoffees.map(c=>c.id))}>Select all</button><button className="text-button" onClick={()=>setChosen([])}>Clear</button></div><div className="print-list">{activeCoffees.map(c=><label key={c.id}><input type="checkbox" checked={chosen.includes(c.id)} onChange={()=>toggle(c.id)}/><span><b>{displayName(c)}</b><small>{c.roaster||c.origin}</small></span></label>)}</div><div className="print-order"><h3>Page order</h3>{printCoffees.map((c,i)=><div className="order-row" key={c.id}><span>{displayName(c)}</span><button className="icon-button" aria-label={"Move "+displayName(c)+" earlier"} disabled={i===0} onClick={()=>movePrint(c.id,-1)}><ChevronUp size={16}/></button><button className="icon-button" aria-label={"Move "+displayName(c)+" later"} disabled={i===printCoffees.length-1} onClick={()=>movePrint(c.id,1)}><ChevronDown size={16}/></button></div>)}</div></div>
 <section className="preview"><div className="preview-toolbar"><span>A4 portrait · {pages.length} {pages.length===1?"sheet":"sheets"}</span><span>210 × 297 mm</span></div>{printCoffees.some(c=>!isSet(c.hot)||!isSet(c.iced))&&<div className="print-warning"><AlertCircle size={16}/> An unset brew recipe will print as “not set.”</div>}{!pages.length?<div className="blank-detail"><Printer size={35}/><h2>Select coffees to preview</h2></div>:<div className="paper-stack">{pages.map((pair,i)=><div key={i} className="page-frame"><PrintSheet pair={pair}/><div className="page-label">Page {i+1} of {pages.length}</div></div>)}</div>}</section></div>:<section className="backup-settings"><h2>Backup &amp; restore</h2><p>Recipes are shared across devices through Firebase. Export a JSON backup to keep an independent copy or restore your previous local Pour Over recipes.</p><div className="inline-actions"><button type="button" className="button primary" disabled={loading||busy} onClick={()=>{exportFile(coffees);setNotice("Backup exported")}}><Download size={16}/> Export JSON backup</button><button type="button" className="button" disabled={busy||!!connectionIssue} onClick={()=>backupRef.current?.click()}><Upload size={16}/> Restore JSON backup</button></div><input ref={backupRef} type="file" accept=".json,application/json" hidden onChange={e=>{const file=e.target.files?.[0];if(file)importFile(file)}}/></section>}
 </main></div>
 {draft&&<div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)closeEditor()}}><div className="editor-modal" role="dialog" aria-modal="true" aria-label="Edit coffee"><form onSubmit={e=>e.preventDefault()}><div className="modal-head"><div><div className="detail-meta">COFFEE DETAILS</div><h2>{coffees.some(c=>c.id===draft.id)?"Edit coffee":"New coffee"}</h2></div><button className="icon-button" type="button" aria-label="Close editor" disabled={!!editError} onClick={closeEditor}><X size={22}/></button></div>
 <div className="modal-body">
 {connectionIssue&&!editError&&<div className="error" role="alert"><AlertCircle size={17}/><span>{connectionIssue}</span></div>}
 {editError&&<div className="error" role="alert"><AlertCircle size={17}/><span>{editError} Your changes have not been saved.</span>{!conflicted&&<button type="button" className="button small" onClick={retryDraft}>Retry save</button>}<button type="button" className="button small" onClick={exportDraft}>Export unsaved copy</button><button type="button" className="button small" onClick={discardDraft}>Discard &amp; reload</button></div>}
 <div className="field-grid coffee-fields">{([["name","Coffee name","Ethiopia Gerse",70],["roaster","Roaster","Lumen",50],["origin","Origin","Ethiopia",50],["process","Process","Black honey",50],["flavors","Tasting notes","Apricot / Sweet potato",100]] as [keyof Pick<Coffee,"name"|"roaster"|"origin"|"process"|"flavors">,string,string,number][]).map(([k,label,placeholder,max])=><Field key={k} label={label} value={draft[k]} max={max} placeholder={placeholder} onChange={v=>updateDraft({...draftRef.current!,[k]:v})}/>)}</div>
 <div className="tabs" role="tablist">{(["hot","iced"] as Kind[]).map(k=><button key={k} type="button" role="tab" aria-selected={tab===k} className={tab===k?"active":""} onClick={()=>setTab(k)}>{icon(k)} {cap(k)} {isSet(draft[k])&&<Check size={13}/>}</button>)}</div>
 <BrewEditor b={draft[tab]} k={tab} change={b=>updateDraft({...draftRef.current!,[tab]:b})} other={draft[tab==="hot"?"iced":"hot"]}/>
 </div><div className="modal-footer"><span className={"auto-save-label "+(editError?"bad":"")}><span className={"state-dot "+(editError?"bad":"")}/>{editError?"Changes not saved":saving?"Saving changes…":"Changes saved automatically"}</span><div className="inline-actions"><button type="button" className="button primary" disabled={!!editError} onClick={closeEditor}><Check size={17}/> Done</button></div></div></form></div></div>}
 {notice&&<div className="toast" role="status"><Check size={17}/>{notice}</div>}
 </div>
 <div className="print-only">{pages.map((pair,i)=><MemoPrintSheet key={i} pair={pair}/>)}</div>
 </>;
}
