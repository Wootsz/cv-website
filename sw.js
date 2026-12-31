const L={
 nl:['Hoe werkt dat?','Raad eens: ','Er staat een nieuw weetje klaar. Raad jij het?'],
 en:['How does that work?','Take a guess: ','A new fact is waiting. Can you guess it?'],
 de:['Wie funktioniert das?','Rate mal: ','Ein neuer Fakt wartet. Errätst du ihn?'],
 fr:['Comment ça marche ?','Devine : ','Une nouvelle découverte t’attend. Tu devines ?'],
 es:['¿Cómo funciona eso?','Adivina: ','Te espera una nueva curiosidad. ¿La adivinas?']};
self.addEventListener('push',e=>e.waitUntil((async()=>{
 let l='nl';
 try{const r=await(await caches.open('taal')).match('/taal');const x=r&&await r.text();if(L[x])l=x}catch(x){}
 let body=L[l][2];
 try{const q=await(await fetch('/weetjes.json')).json();
  const d=new Date().toLocaleDateString('sv',{timeZone:'Europe/Amsterdam'});
  const n=Math.round((Date.parse(d)-Date.parse('2026-12-31'))/864e5);
  const v=q[((n%q.length)+q.length)%q.length];
  body=L[l][1]+(v[l]||v).q}catch(x){}
 await self.registration.showNotification(L[l][0],{body,icon:'/icon-192.png',tag:'dag'})})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('/'))});
