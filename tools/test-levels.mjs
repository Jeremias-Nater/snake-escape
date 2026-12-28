// Checks every level in levels.js: straight steps only, no overlaps, nobody blocks itself, solvable, no duplicates.
import {readFileSync} from 'node:fs';
import {decode,encode,ray,solve} from './levels-lib.mjs';
const L=new Function(readFileSync(new URL('../levels.js',import.meta.url),'utf8')+';return LEVELS')();
let bad=0;const fail=(l,m)=>{bad++;console.error('level',l+1,m)};
L.forEach((s,l)=>{
  const v=decode(s),used=new Set();
  if(encode(v)!==s)fail(l,'does not survive decode + encode');
  for(const cells of v.snakes){
    if(cells.length<2)fail(l,'snake too short');
    cells.forEach((p,i)=>{
      if(p<0||p>=v.c*v.r||used.has(p))fail(l,'overlap or off the board');used.add(p);
      if(i){const a=cells[i-1];if(Math.abs(a%v.c-p%v.c)+Math.abs((a/v.c|0)-(p/v.c|0))!==1)fail(l,'diagonal or broken snake')}});
    const own=new Set(cells);if(ray(cells,v.c,v.r).some(p=>own.has(p)))fail(l,'snake blocks itself');
  }
  if(!solve(v))fail(l,'not solvable');
});
if(new Set(L).size!==L.length)fail(-1,'duplicate levels');
console.log(L.length,'levels,',bad,'problems');process.exit(bad?1:0);
