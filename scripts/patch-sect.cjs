const fs=require('fs');const p='assets/site.css';let t=fs.readFileSync(p,'utf8');
t=t.replace(`.sect {
  display:grid;
  grid-template-columns:4.5rem minmax(0,1fr);`,`​.sect {
  display:grid;
  grid-template-columns:5.5rem minmax(0,1fr);`);
t=t.replace(`.sect__face {
  width:4.5rem;
  height:4.5rem;`,`​.sect__face {
  width:5.5rem;
  height:5.5rem;`);
t=t.replace(`.sect__name {
  font-family:var(--font-display);`,`​.sect__name {
  font-family:var(--font-display);
  font-size:var(--text-lg);`);
t=t.replace(`  min-height:19rem;`,`  min-height:13rem;`);
t=t.split('​').join('');
fs.writeFileSync(p,t,'utf8');console.log('ok',t.length);
