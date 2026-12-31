// Controleert of alles klopt: node controle.mjs (GitHub doet dit ook bij elke push)
import fs from 'node:fs';
const fout=[],lees=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const html=lees('index.html'),sw=lees('sw.js'),talen=['en','de','fr','es'],BASIS=44;
let Q=[];try{Q=JSON.parse(lees('weetjes.json'))}catch(e){fout.push('weetjes.json is geen geldige JSON: '+e.message)}
const onderwerpen=JSON.parse(html.match(/const T=(\[.*?\])/)[1].replace(/'/g,'"'));
const tekst=x=>typeof x==='string'&&x.trim().length>0;
const url=x=>{try{return new URL(x).protocol==='https:'}catch(e){return false}};
const vraag=(q,waar)=>{
 for(const k of ['q','info','more'])if(!tekst(q[k]))fout.push(`${waar}: "${k}" ontbreekt`);
 if('guess' in q){if(!(q.guess>=0&&q.guess<=100))fout.push(`${waar}: "guess" moet 0 tot 100 zijn`)}
 else if(!Array.isArray(q.opts)||q.opts.length<2||!q.opts.every(tekst)||new Set(q.opts).size!==q.opts.length)fout.push(`${waar}: "opts" moet minstens 2 verschillende antwoorden hebben`);
 else if(!Number.isInteger(q.ok)||q.ok<0||q.ok>=q.opts.length)fout.push(`${waar}: "ok" wijst geen antwoord aan (tellen begint bij 0)`);
 if(!tekst(q.bron?.naam)||!url(q.bron?.url))fout.push(`${waar}: "bron" mist een naam of https-link`)};
const ids=new Set();
for(const q of Q){const w=q.id||'(zonder id)';
 if(!tekst(q.id)||ids.has(q.id))fout.push(`${w}: "id" ontbreekt of is dubbel`);ids.add(q.id);
 if(!onderwerpen.includes(q.t))fout.push(`${w}: onderwerp "${q.t}" bestaat niet`);
 if('sinds' in q&&(!/^\d{4}-\d{2}-\d{2}$/.test(q.sinds)||isNaN(Date.parse(q.sinds))||q.sinds<'2026-12-31'))fout.push(`${w}: "sinds" moet een datum zijn zoals 2027-03-15`);
 if(q.img&&!(tekst(q.img.f)&&tekst(q.img.lic)&&tekst(q.img.alt)))fout.push(`${w}: "img" mist f, lic of alt`);
 vraag(q,w);
 for(const l of talen){const v=q[l];if(!v){if(BASIS&&!q.sinds)fout.push(`${w}: vertaling ${l} ontbreekt`);continue}
  if(!v.bron&&v.opts?.length!==q.opts?.length)fout.push(`${w} (${l}): ander aantal antwoorden dan in het Nederlands`);
  vraag({...q,...v},`${w} (${l})`)}}
if(Q.filter(q=>!q.sinds).length>BASIS)fout.push('Een nieuw weetje mist "sinds" (de datum waarop je het toevoegt)');
// code
const stuk=s=>s.match(/\/\/ rooster:begin[\s\S]*?\/\/ rooster:eind/)?.[0];
if(!stuk(html)||stuk(html)!==stuk(sw))fout.push('Het rooster in index.html en sw.js is niet gelijk');
for(const [n,c] of [['index.html',html.match(/<script>([\s\S]*)<\/script>/)?.[1]],['sw.js',sw]])try{new Function(c)}catch(e){fout.push(`${n}: ${e.message}`)}
if(!fout.length){const rooster=new Function(stuk(sw)+'\nreturn rooster')(),r=rooster(Q,'2126-12-31',Q.length);
 if(r.some(q=>!q?.id)||new Set(r).size!==Q.length)fout.push('Het rooster slaat weetjes over')}
if(fout.length){console.error(fout.map(x=>'✗ '+x).join('\n'));process.exit(1)}
console.log(`✓ ${Q.length} weetjes in orde`);
