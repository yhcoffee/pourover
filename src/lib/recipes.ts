export type Step = { time: string; action: string; add: string };
export type Brew = { dripper: string; grind: string; temp: string; unit: "F" | "C"; dose: string; ice: string; target: string; notes: string; steps: Step[] };
export type Coffee = { id: string; name: string; roaster: string; origin: string; process: string; flavors: string; hot: Brew; iced: Brew; updated: string; deprecated?: boolean };
export const blankBrew = (): Brew => ({dripper:"",grind:"",temp:"",unit:"F",dose:"",ice:"",target:"",notes:"",steps:[]});
export const blankCoffee = (): Coffee => ({id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2),name:"",roaster:"",origin:"",process:"",flavors:"",hot:blankBrew(),iced:blankBrew(),updated:"",deprecated:false});
export const switchSteps: Step[] = [
  {time:"0:00",action:"Bloom",add:"50"},{time:"to 0:25",action:"Pause",add:""},{time:"0:25",action:"Close switch, pour",add:"150"},{time:"to 1:10",action:"Pause (closed)",add:""},{time:"1:10",action:"Open switch",add:""},{time:"1:10",action:"Final pour",add:"55"}
];
const hot = (d:string,g:string,t:string,target:string,steps:Step[]): Brew => ({...blankBrew(),dripper:d,grind:g,temp:t,dose:"16",target,steps});
export const seed: Coffee[] = [
  {id:"rio-verde",name:"Rio Verde Guerrero",roaster:"Civil Coffee",origin:"Mexico",process:"Anaerobic",flavors:"Berries / Dark chocolate / Almond butter",hot:hot("V60 Switch","10.5","185","2:30",switchSteps),iced:blankBrew(),updated:"2026-11-13"},
  {id:"andres-martinez",name:"Andrés Martínez Geisha",roaster:"Insomnia",origin:"Colombia",process:"Semi-washed",flavors:"Earl Grey / Lavender",hot:hot("V60 Neo Switch","10.2","190","2:30",switchSteps),iced:blankBrew(),updated:"2026-11-08"},
  {id:"ethiopia-gerse",name:"Ethiopia Gerse",roaster:"Lumen",origin:"Ethiopia",process:"Black honey",flavors:"Apricot / Sweet potato",hot:hot("Hario Flow Dripper","10.7","190","2:20",[{time:"0:00",action:"Bloom 1",add:"20"},{time:"0:15",action:"Bloom 2",add:"20"},{time:"0:30–0:55",action:"Main pour",add:"160"},{time:"0:55–1:15",action:"Pause",add:""},{time:"1:15–1:25",action:"Final pour",add:"55"}]),iced:blankBrew(),updated:"2026-11-08"}
];
export function cumulative(brew:Brew){let scale=0;return brew.steps.map(s=>({...s,scale:scale+=Number(s.add)||0}));}
export function total(brew:Brew){return brew.steps.reduce((n,s)=>n+(Number(s.add)||0),0);}
export function fmt(n:number){return Number(n.toFixed(2)).toString();}
export function isSet(b:Brew){return !!(b.dripper||b.grind||b.temp||b.dose||b.ice||b.target||b.notes||b.steps.some(s=>s.time||s.action||s.add));}
