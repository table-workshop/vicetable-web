const fs=require('fs');const p='assets/site.css';let t=fs.readFileSync(p,'utf8');
t=t.replace(`.row__title {
  display:-webkit-box;`,`​.row__title {`);
t=t.replace(`  -webkit-line-clamp:2;
  line-height:1.35;
  -webkit-box-orient:vertical;
  overflow:hidden;
}`,`  line-height:1.35;
}`);
t=t.replace(`.row__sub {
  margin-top:var(--space-2xs);
}`,`​.row__sub {
  grid-column:1;
  margin-top:var(--space-2xs);
}`);
t=t.replace(`.row__tail {
  font-variant-numeric:tabular-nums;`,`​.row__tail {
  grid-row:1 / span 2;
  grid-column:2;
  font-variant-numeric:tabular-nums;`);
t=t.split('​').join('');
fs.writeFileSync(p,t,'utf8');console.log('ok',t.length);
