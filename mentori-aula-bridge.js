/* Mentori — adaptador de aula, usa la sesión del portal y las rutas de Apps Script existentes. */
(()=>{'use strict';
 const API='https://script.google.com/macros/s/AKfycbyzCiNPeBXP0QPPT3xtmtnwpFPTqmKFClYc0sSntyMR-2w84yhDIC5Ast8DgwEK_-HT0A/exec';
 const KEY='unieco.mentori.session.v1';
 function session(){try{const token=sessionStorage.getItem(KEY)||'';return /^[a-f0-9]{64}$/.test(token)?{token}:null;}catch(_){return null;}}
 const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 function poll(id){return new Promise(resolve=>{const cb='MENTORI_CB_'+id,el=document.createElement('script');let done=false;const finish=r=>{if(done)return;done=true;clearTimeout(timer);delete window[cb];el.remove();resolve(r);};const timer=setTimeout(()=>finish(null),10000);window[cb]=finish;el.onerror=()=>finish(null);el.referrerPolicy='no-referrer';el.async=true;el.src=API+'?vista=mentori_unieco_result&id='+id+'&callback='+cb+'&v='+Date.now();document.head.append(el);});}
 async function transport(action,payload){const token=session()?.token;if(!token)throw Error('Ingresa de nuevo a Mentori.');const id=rand();void fetch(API,{method:'POST',mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({programa:'mentori',requestId:id,action,payload:{...payload,token}})}).catch(()=>{});const until=Date.now()+90000;while(Date.now()<until){const r=await poll(id);if(r&&!r.pending){if(!r.ok)throw Error(r.error||'Operación no confirmada.');return r.data;}await pause(1200);}throw Error('No se confirmó la operación de Mentori.');}
 async function request(action,payload={}){if(action==='tema')return transport('aulaTopic',payload);if(action==='portal'){const r=await transport('aulaList',{});return {portal:r,progreso:Object.fromEntries(r.items.map(t=>[t.id,t.progreso]))};}if(action==='progreso')return transport('aulaProgress',payload);throw Error('Consulta escrita no disponible en Mentori; utiliza el micrófono.');}
 function courseSequence(portal){return portal.items.map(t=>({tema:t,habilitado:t.habilitado,concluido:t.concluido}));}
 window.UNE=Object.freeze({session,request,courseSequence});
})();