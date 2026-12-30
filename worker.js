const RAW='https://raw.githubusercontent.com/Wootsz/cv-website/weetjes-app/';
const FILES={'/':['index.html','text/html; charset=utf-8'],'/sw.js':['sw.js','text/javascript'],'/manifest.json':['manifest.json','application/manifest+json'],'/weetjes.json':['weetjes.json','application/json; charset=utf-8'],'/icon-180.png':['icon-180.png','image/png'],'/icon-192.png':['icon-192.png','image/png'],'/icon-512.png':['icon-512.png','image/png']};
const HOSTS=/(^|\.)(fcm\.googleapis\.com|push\.apple\.com|notify\.windows\.com|push\.services\.mozilla\.com)$/;
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const txt=s=>b64(new TextEncoder().encode(JSON.stringify(s)));
const id=async e=>'s:'+b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(e)));
async function push(env,endpoint){
 const jwk=JSON.parse(env.VAPID_JWK);
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const data=txt({typ:'JWT',alg:'ES256'})+'.'+txt({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+43200,sub:'https://weetjes.wouterbrozius.nl'});
 const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(data));
 return fetch(endpoint,{method:'POST',headers:{Authorization:'vapid t='+data+'.'+b64(sig)+', k='+env.VAPID_PUBLIC,TTL:'43200',Urgency:'normal','Content-Length':'0'}});
}
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname;
  if(path==='/key')return new Response(env.VAPID_PUBLIC);
  if(req.method==='POST'){
   let endpoint,u;try{endpoint=(await req.json()).endpoint;u=new URL(endpoint)}catch(e){return new Response('bad',{status:400})}
   if(u.protocol!=='https:'||!HOSTS.test(u.hostname)||endpoint.length>1000)return new Response('bad',{status:400});
   const k=await id(endpoint),known=await env.SUBS.get(k);
   if(path==='/subscribe'){if(!known){if((await env.SUBS.list({prefix:'s:'})).keys.length>=25)return new Response('full',{status:429});await env.SUBS.put(k,endpoint)}return new Response('ok')}
   if(path==='/unsubscribe'){await env.SUBS.delete(k);return new Response('ok')}
   if(path==='/test'&&known){if(await env.SUBS.get('t:'+k))return new Response('wait',{status:429});await env.SUBS.put('t:'+k,'1',{expirationTtl:60});const r=await push(env,endpoint);return new Response(String(r.status),{status:r.ok?200:502})}
   return new Response('not found',{status:404});
  }
  const f=FILES[path];if(!f)return new Response('not found',{status:404});
  const r=await fetch(RAW+f[0],{cf:{cacheTtl:300,cacheEverything:true}});
  if(!r.ok)return new Response('niet beschikbaar',{status:502});
  return new Response(r.body,{headers:{'content-type':f[1],'cache-control':'no-cache'}});
 },
 async scheduled(ev,env){
  const hour=new Intl.DateTimeFormat('nl-NL',{hour:'numeric',hourCycle:'h23',timeZone:'Europe/Amsterdam'}).format(new Date(ev.scheduledTime));
  if(parseInt(hour,10)!==8)return;
  for(const k of (await env.SUBS.list({prefix:'s:'})).keys){
   const endpoint=await env.SUBS.get(k.name);if(!endpoint)continue;
   try{const r=await push(env,endpoint);console.log('push',r.status);if(r.status===404||r.status===410)await env.SUBS.delete(k.name)}catch(e){console.log('push mislukt',e.message)}
  }
 }
};
