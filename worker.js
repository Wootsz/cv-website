// De server van weetjes.wouterbrozius.nl. Zie README.md.
const RAW='https://raw.githubusercontent.com/Wootsz/cv-website/weetjes-app/';
const FILES={'/':['index.html','text/html; charset=utf-8'],'/sw.js':['sw.js','text/javascript'],'/manifest.json':['manifest.json','application/manifest+json'],'/weetjes.json':['weetjes.json','application/json; charset=utf-8'],'/icon-180.png':['icon-180.png','image/png'],'/icon-192.png':['icon-192.png','image/png'],'/icon-512.png':['icon-512.png','image/png']};
const HOSTS=/(^|\.)(fcm\.googleapis\.com|push\.apple\.com|notify\.windows\.com|push\.services\.mozilla\.com)$/;
// Gratis Cloudflare-plan: 50 verzoeken naar buiten per keer. Dus 40 mensen per minuut, plus ruimte voor herkansingen.
const PER_MINUUT=40,HERKANSING=9,MAX=1000;
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const txt=s=>b64(new TextEncoder().encode(JSON.stringify(s)));
const id=async e=>'s:'+b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(e)));

// Een handtekening geldt voor alle meldingen naar dezelfde pushdienst.
function maakPush(env){
 const kaart={};
 const teken=async aud=>{
  const key=await crypto.subtle.importKey('jwk',JSON.parse(env.VAPID_JWK),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const data=txt({typ:'JWT',alg:'ES256'})+'.'+txt({aud,exp:Math.floor(Date.now()/1000)+43200,sub:'https://weetjes.wouterbrozius.nl'});
  return 'vapid t='+data+'.'+b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(data)))+', k='+env.VAPID_PUBLIC};
 return async endpoint=>{
  const aud=new URL(endpoint).origin;
  const Authorization=await(kaart[aud]??=teken(aud));
  return fetch(endpoint,{method:'POST',headers:{Authorization,TTL:'43200',Urgency:'normal','Content-Length':'0'}})}}

// Een kapot of half bestand mag nooit de werkende app vervangen.
function goed(naam,bytes){
 if(!bytes.byteLength)return false;
 if(naam.endsWith('.png'))return true;
 const t=new TextDecoder().decode(bytes);
 if(naam==='index.html')return t.trimEnd().endsWith('</html>');
 if(!naam.endsWith('.json'))return true;
 try{const j=JSON.parse(t);return naam!=='weetjes.json'||(Array.isArray(j)&&j.length>0&&j.every(q=>q&&q.id&&q.q&&q.info&&q.bron?.url&&(q.opts?.length||'guess' in q)))}catch(e){return false}}
async function vanGitHub(naam){
 try{const r=await fetch(RAW+naam,{cf:{cacheTtl:300,cacheEverything:true}});if(!r.ok)return null;
  const bytes=await r.arrayBuffer();return goed(naam,bytes)?bytes:null}catch(e){return null}}

export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname;
  if(path==='/key')return new Response(env.VAPID_PUBLIC);
  if(req.method==='POST'){
   let endpoint,u;try{endpoint=(await req.json()).endpoint;u=new URL(endpoint)}catch(e){return new Response('bad',{status:400})}
   if(u.protocol!=='https:'||!HOSTS.test(u.hostname)||endpoint.length>1000)return new Response('bad',{status:400});
   const k=await id(endpoint),known=await env.SUBS.get(k);
   if(path==='/subscribe'){if(!known){if((await env.SUBS.list({prefix:'s:'})).keys.length>=MAX)return new Response('full',{status:429});await env.SUBS.put(k,endpoint)}return new Response('ok')}
   if(path==='/unsubscribe'){if(known)await env.SUBS.delete(k);return new Response('ok')}
   if(path==='/test'&&known){if(await env.SUBS.get('t:'+k))return new Response('wait',{status:429});await env.SUBS.put('t:'+k,'1',{expirationTtl:60});const r=await maakPush(env)(endpoint);return new Response(String(r.status),{status:r.ok?200:502})}
   return new Response('not found',{status:404});
  }
  const f=FILES[path];if(!f)return new Response('not found',{status:404});
  let bytes=await vanGitHub(f[0]);
  if(!bytes){console.log('reservekopie gebruikt',f[0]);bytes=await env.SUBS.get('b:'+f[0],'arrayBuffer')}
  if(!bytes)return new Response('niet beschikbaar',{status:502});
  // zelfde inhoud als de vorige keer: niet opnieuw versturen
  const etag='"'+b64(await crypto.subtle.digest('SHA-256',bytes)).slice(0,22)+'"',headers={'content-type':f[1],'cache-control':'no-cache',etag};
  if((req.headers.get('if-none-match')||'').replace(/^W\//,'')===etag)return new Response(null,{status:304,headers});
  return new Response(bytes,{headers});
 },
 // Draait elke minuut van 6:00 tot 8:00 UTC: daar valt 8 uur in Amsterdam altijd in, zomer en winter.
 async scheduled(ev,env){
  const deel=new Intl.DateTimeFormat('nl-NL',{hour:'numeric',minute:'numeric',hourCycle:'h23',timeZone:'Europe/Amsterdam'}).formatToParts(new Date(ev.scheduledTime));
  const [uur,minuut]=['hour','minute'].map(t=>parseInt(deel.find(x=>x.type===t).value,10));
  if(uur!==8){
   // buiten het meldingsuur: dagelijks een reservekopie van alle goede bestanden
   if(minuut===30)for(const [naam] of Object.values(FILES)){const b=await vanGitHub(naam);if(b)await env.SUBS.put('b:'+naam,b);else console.log('geen nieuwe reservekopie',naam)}
   return}
  const keys=(await env.SUBS.list({prefix:'s:'})).keys.slice(minuut*PER_MINUUT,(minuut+1)*PER_MINUUT);
  if(!keys.length)return;
  const push=maakPush(env);
  const stuur=async k=>{
   try{const endpoint=await env.SUBS.get(k.name);if(!endpoint)return true;
    const r=await push(endpoint);await r.body?.cancel();
    // afgemeld toestel: pas over 2 uur weg, zodat de indeling van dit uur niet verschuift
    if(r.status===404||r.status===410){await env.SUBS.put(k.name,endpoint,{expirationTtl:7200});return true}
    if(!r.ok)console.log('push',r.status);return r.ok||r.status<429}
   catch(e){console.log('push mislukt',e.message);return false}};
  const uit=await Promise.all(keys.map(stuur)),mis=keys.filter((k,i)=>!uit[i]);
  const weer=await Promise.all(mis.slice(0,HERKANSING).map(stuur));
  console.log('meldingen',keys.length,'niet gelukt',mis.length-weer.filter(Boolean).length);
 }
};
