self.addEventListener('push',e=>e.waitUntil((async()=>{
 let body='Er staat een nieuw weetje klaar. Raad jij het?';
 try{const q=await(await fetch('/weetjes.json')).json();
  const d=new Date().toLocaleDateString('sv',{timeZone:'Europe/Amsterdam'});
  const n=Math.round((Date.parse(d)-Date.parse('2026-12-31'))/864e5);
  body='Raad eens: '+q[((n%q.length)+q.length)%q.length].q}catch(x){}
 await self.registration.showNotification('Hoe werkt dat?',{body,icon:'/icon-192.png',tag:'dag'})})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('/'))});
