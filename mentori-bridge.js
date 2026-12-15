/* Mentoring · adaptador de UniECO. No sustituye UNE (Inducción).
 * Prueba V0.4.0: exámenes en vivo, sesión independiente y retorno al temario.
 * Sin datos personales, bancos de preguntas ni claves en GitHub. */
(()=>{'use strict';
const API='https://script.google.com/macros/s/AKfycbyzCiNPeBXP0QPPT3xtmtnwpFPTqmKFClYc0sSntyMR-2w84yhDIC5Ast8DgwEK_-HT0A/exec';
const KEY='unieco.mentori.session.v1',FIRST='unieco.mentori.first.v1';
const opened=new Map(),hex=/^[a-f0-9]{64}$/;
function session(){try{const s=JSON.parse(sessionStorage.getItem(KEY)||'null');return hex.test(s?.token||'')?s:null;}catch(_){return null;}}
function clear(){sessionStorage.removeItem(KEY);sessionStorage.removeItem(FIRST);opened.clear();}
function nonce(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');}
function poll(id){return new Promise((resolve,reject)=>{
 const cb='MENTORI_CB_'+id,u=new URL(API),el=document.createElement('script');u.searchParams.set('vista','mentori_unieco_result');u.searchParams.set('id',id);u.searchParams.set('callback',cb);u.searchParams.set('_',String(Date.now()));
 let done=false;const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);el.remove();delete window[cb];err?reject(err):resolve(value);};
 const timer=setTimeout(()=>finish(Error('Mentoring no respondió.')),12000);
 window[cb]=d=>finish(null,d);el.async=true;el.referrerPolicy='no-referrer';el.onerror=()=>finish(Error('No se pudo leer la respuesta de Mentoring.'));el.onload=()=>{if(!done)finish(Error('La versión de Apps Script no tiene la conexión de UniECO.'));};el.src=u.href;document.head.append(el);
});}
async function rpc(action,data={}){
 if(!['login','list','open','submit','logout'].includes(action))throw Error('Operación no permitida.');
 const token=session()?.token;if(action!=='login'&&!token)throw Error('Ingresa nuevamente con tu nómina.');
 const id=nonce(),payload={...data,...(action==='login'?{}:{token})};
 await fetch(API,{method:'POST',mode:'no-cors',credentials:'omit',cache:'no-store',redirect:'follow',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({programa:'mentori',requestId:id,action,payload})});
 const limit=Date.now()+90000;let wait=400,errors=0;
 while(Date.now()<limit){let r;try{r=await poll(id);errors=0;}catch(e){if(++errors>=3)throw e;await new Promise(resolve=>setTimeout(resolve,1000));continue;}
 if(r?.pending){await new Promise(resolve=>setTimeout(resolve,wait));wait=Math.min(4000,wait*1.6);continue;}
 if(r?.ok!==true)throw Error(r?.error||'No se pudo completar la operación.');
 return r.data;
 }throw Error('Mentoring tardó demasiado. Verifica el resultado antes de repetir.');
}
function assertList(d){if(!d?.person?.name||!d.person.payroll||!Array.isArray(d.items))throw Error('No se recibió un expediente válido de Mentoring.');return d;}
async function login(nomina){clear();const d=assertList(await rpc('login',{payroll:nomina}));if(!hex.test(d.token||''))throw Error('No se recibió una sesión válida.');sessionStorage.setItem(KEY,JSON.stringify({token:d.token}));const {token,...list}=d;sessionStorage.setItem(FIRST,JSON.stringify({token,at:Date.now(),list}));return list;}
function first(){try{const d=JSON.parse(sessionStorage.getItem(FIRST)||'null');sessionStorage.removeItem(FIRST);return d&&d.token===session()?.token&&Date.now()-d.at<90000?assertList(d.list):null;}catch(_){return null;}}
async function list(){return assertList(await rpc('list'));}
async function request(action,d={}){
 if(action==='tema'){
 const e=await rpc('open',{taskId:d.idTema});
 if(!e?.taskId||!e?.examId||!hex.test(e.submission||'')||!Array.isArray(e.questions)||!e.questions.length)throw Error('Evaluación no disponible.');
 opened.set(d.idTema,{examId:e.examId,submission:e.submission,questions:e.questions});
 return {id:e.taskId,titulo:e.title,evaluacion:true,yaRespondio:false,videoUrl:'',modalidad:'Mentoring',preguntas:e.questions.map(q=>({id:q.id,enunciado:q.prompt,opciones:q.options.map((text,i)=>({clave:String(i+1),texto:text}))}))};
 }
 if(action==='evaluacion'){
 const e=opened.get(d.idTema);if(!e)throw Error('Abre nuevamente la evaluación.');
 const byId=new Map((d.respuestas||[]).map(a=>[a.id,a.opcion]));
 const answers=e.questions.map(q=>({id:q.id,selected:Number(byId.get(q.id))}));
 const r=await rpc('submit',{taskId:d.idTema,examId:e.examId,submission:e.submission,answers});assertList(r);opened.delete(d.idTema);
 sessionStorage.setItem(FIRST,JSON.stringify({token:session()?.token,at:Date.now(),list:{person:r.person,items:r.items}}));
 return {calificacion:r.score,aprobada:r.approved===true||String(r.approved)==='true'};
 }
 throw Error('Operación no permitida.');
}
async function logout(){try{if(session())await rpc('logout');}finally{clear();}}
window.MentoriUNE=Object.freeze({session,login,list,first,request,logout,clear});
})();