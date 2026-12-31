const L={
 nl:['Hoe werkt dat?','Raad eens: ','Er staat een nieuw weetje klaar. Raad jij het?'],
 en:['How does that work?','Take a guess: ','A new fact is waiting. Can you guess it?'],
 de:['Wie funktioniert das?','Rate mal: ','Ein neuer Fakt wartet. Errätst du ihn?'],
 fr:['Comment ça marche ?','Devine : ','Une nouvelle découverte t’attend. Tu devines ?'],
 es:['¿Cómo funciona eso?','Adivina: ','Te espera una nueva curiosidad. ¿La adivinas?']};
// rooster:begin (staat precies zo in index.html en sw.js; controle.mjs bewaakt dat)
// Elke dag het voorste weetje uit de rij, daarna sluit het achteraan. Een nieuw weetje
// (met "sinds") staat de dag na die datum vooraan, zonder de rest te verschuiven.
function rooster(Q,dag,tel){
 const start=Date.parse('2026-12-31'),n=Math.max(0,Math.round((Date.parse(dag)-start)/864e5)),op=q=>q.sinds?Date.parse(q.sinds):0;
 const rij=Q.filter(q=>op(q)<start),later=Q.filter(q=>op(q)>=start).sort((a,b)=>op(a)-op(b));
 for(let i=0;i<n+tel;i++){const nieuw=[];while(later.length&&op(later[0])<start+i*864e5)nieuw.push(later.shift());
  rij.splice(i,0,...nieuw);rij.push(rij[i])}
 return rij.slice(n,n+tel)}
// rooster:eind
// altijd eerst het internet; lukt dat niet, dan de laatst bewaarde versie
const APP=['/','/weetjes.json','/manifest.json','/icon-180.png','/icon-192.png','/icon-512.png'];
async function vers(pad,req=pad){const c=await caches.open('app');let r;
 try{r=await fetch(req);if(r.ok){await c.put(pad,r.clone()).catch(()=>{});return r}}catch(e){}
 return await c.match(pad)||r||Response.error()}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method==='GET'&&u.origin===self.location.origin&&APP.includes(u.pathname))e.respondWith(vers(u.pathname,e.request))});
// de browser kan het meldingsadres vernieuwen: geef het nieuwe door
self.addEventListener('pushsubscriptionchange',e=>e.waitUntil((async()=>{
 const post=(p,x)=>fetch(p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({endpoint:x.endpoint})});
 const s=e.newSubscription||await self.registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:await(await fetch('/key')).text()});
 await post('/subscribe',s);if(e.oldSubscription&&e.oldSubscription.endpoint!==s.endpoint)await post('/unsubscribe',e.oldSubscription)})()));
self.addEventListener('push',e=>e.waitUntil((async()=>{
 let l='nl';
 try{const r=await(await caches.open('taal')).match('/taal');const x=r&&await r.text();if(L[x])l=x}catch(x){}
 let body=L[l][2];
 try{const q=await(await vers('/weetjes.json')).json();
  const v=rooster(q,new Date().toLocaleDateString('sv',{timeZone:'Europe/Amsterdam'}),1)[0];
  body=L[l][1]+(v[l]||v).q}catch(x){}
 await self.registration.showNotification(L[l][0],{body,icon:'/icon-192.png',tag:'dag'})})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('/'))});
