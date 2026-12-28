// Writes levels.js. Usage: node tools/gen-levels.mjs [number of levels]. Same seed, same levels.
import {writeFileSync} from 'node:fs';
import {DIRS,encode,ray,solve} from './levels-lib.mjs';
const COUNT=+process.argv[2]||500;
let seed=1;
const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=a=>a[rnd()*a.length|0];

// u and v run from -1 to 1 across the board
const SHAPES={
  circle:(u,v)=>u*u+v*v<=1.03,
  diamond:(u,v)=>Math.abs(u)+Math.abs(v)<=1.08,
  heart:(u,v)=>{const x=u*1.15,y=-v*1.12+.12,a=x*x+y*y-1;return a*a*a-x*x*y*y*y<=0},
  ring:(u,v)=>{const d=u*u+v*v;return d<=1.03&&d>=.13},
  cross:(u,v)=>Math.abs(u)<=.45||Math.abs(v)<=.45,
  hourglass:(u,v)=>Math.abs(u)<=.35+.65*Math.abs(v),
  frame:(u,v)=>Math.abs(u)>.36||Math.abs(v)>.36,
  steps:(u,v)=>Math.abs(u+v)<=1.15,
};

// Built backwards: each new snake has a clear way out past the ones already there, and later ones may fill that way.
function build(c,r,mask,maxLen){
  const N=c*r,g=new Int16Array(N).fill(-1),snakes=[],inB=(x,y)=>x>=0&&y>=0&&x<c&&y<r;
  const open=(x,y)=>inB(x,y)&&mask[y*c+x]&&g[y*c+x]<0;
  const way=(x,y,d)=>{const o=[];for(x+=d[0],y+=d[1];inB(x,y);x+=d[0],y+=d[1]){if(g[y*c+x]>=0)return null;o.push(y*c+x)}return o};
  const depth=(x,y)=>Math.min(x,y,c-1-x,r-1-y);
  const dead=new Set();
  for(;;){
    let best=null,bs=-1;
    for(let p=0;p<N;p++)if(mask[p]&&g[p]<0&&!dead.has(p)){const s=depth(p%c,p/c|0)+rnd()*2.5;if(s>bs){bs=s;best=p}}
    if(best===null)break;
    const x=best%c,y=best/c|0,opts=[];
    for(const d of DIRS)if(open(x-d[0],y-d[1])){const w=way(x,y,d);if(w)opts.push([d,w,(w.length+1)*(.4+rnd())])}
    if(!opts.length){dead.add(best);continue}
    opts.sort((a,b)=>b[2]-a[2]);
    const [d,w]=opts[0],own=new Set(w),cells=[best,(y-d[1])*c+x-d[0]],used=new Set(cells);
    const len=3+Math.floor(Math.pow(rnd(),1.25)*(maxLen-2));
    let last=d.map(v=>-v);
    while(cells.length<len){
      const q=cells[cells.length-1],qx=q%c,qy=q/c|0;let nb=null,ns=1e9;
      for(const e of DIRS){
        const nx=qx+e[0],ny=qy+e[1],n=ny*c+nx;
        if(!open(nx,ny)||used.has(n)||own.has(n))continue;
        let ex=0;for(const f of DIRS){const m=(ny+f[1])*c+nx+f[0];if(open(nx+f[0],ny+f[1])&&!used.has(m))ex++}
        const s=ex*.9+depth(nx,ny)*-.15+rnd()*1.8+(e[0]===last[0]&&e[1]===last[1]?-.35:0);
        if(s<ns){ns=s;nb=[n,e]}
      }
      if(!nb)break;
      cells.push(nb[0]);used.add(nb[0]);last=nb[1];
    }
    for(const p of cells)g[p]=snakes.length;
    snakes.push(cells);
  }
  // holes that are left: lengthen a tail into them wherever the level stays solvable
  for(let again=true;again;){
    again=false;
    for(let i=0;i<snakes.length;i++){
      const s=snakes[i];if(s.length>=maxLen+4)continue;
      const q=s[s.length-1],own=new Set(ray(s,c,r));
      for(const e of DIRS){
        const nx=q%c+e[0],ny=(q/c|0)+e[1],n=ny*c+nx;
        if(!open(nx,ny)||own.has(n))continue;
        s.push(n);
        if(solve({c,r,snakes})){g[n]=i;again=true;break}
        s.pop();
      }
    }
  }
  return snakes;
}

const names=Object.keys(SHAPES),out=[],stats=[],seen=new Set();
for(let l=1;l<=COUNT;l++){
  seed=l*7919;
  const special=l%10===0,k=Math.pow((l-1)/(COUNT-1),.62);
  // within each ten the levels get harder, then the next ten starts a little easier
  const t=Math.max(0,Math.min(1,k+((l-1)%10-5)*.008));
  let c=Math.round(5+t*21),r=Math.round(c*(1.3+rnd()*.15));
  if(special){c=Math.max(9,c+1);r=Math.round(c*1.12)}
  const maxLen=Math.round(5+t*15+rnd()*3);
  const shape=special?names[(l/10-1)%names.length]:null;
  const mask=Array.from({length:c*r},(_,p)=>!shape||SHAPES[shape]((p%c+.5)/c*2-1,((p/c|0)+.5)/r*2-1));
  const cells=mask.filter(Boolean).length;
  let best=null,bs=-1e9;
  for(let i=0;i<(l<=3?40:24);i++){
    const snakes=build(c,r,mask,maxLen),w=solve({c,r,snakes});if(!w)throw Error('unsolvable '+l);
    const key=encode({c,r,snakes});if(seen.has(key))continue;
    const fill=snakes.reduce((a,s)=>a+s.length,0)/cells;
    // full boards first; then hard ones: few snakes free at the start and long chains of who blocks whom
    const hard=w.length/Math.sqrt(snakes.length)-w[0]/snakes.length*3;
    const s=fill*12+hard*(l<=5?-.3:1);
    if(s>bs){bs=s;best={snakes,key,fill,w}}
  }
  seen.add(best.key);out.push(best.key);stats.push({l,size:c+'x'+r,shape:shape||'',snakes:best.snakes.length,fill:+best.fill.toFixed(3),waves:best.w.length,free:best.w[0]});
}
writeFileSync(new URL('../levels.js',import.meta.url),'// Made by tools/gen-levels.mjs, don\'t edit by hand. The format is described in tools/levels-lib.mjs.\nconst LEVELS=`\n'+out.join('\n')+'\n`.trim().split("\\n");\n');
console.table(stats.filter(s=>s.l<=12||s.l%25===0||s.l%10===0&&s.l<90));
console.log('min fill',Math.min(...stats.map(s=>s.fill)));
