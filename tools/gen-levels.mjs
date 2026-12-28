// Writes levels/<n>.txt, one level per line. Usage: node tools/gen-levels.mjs [first file] [last file] (default: all).
// Every level has its own seed, so the same code gives the same levels. The files are shared out over the processor's cores.
import {mkdirSync,writeFileSync} from 'node:fs';
import {fork} from 'node:child_process';
import {availableParallelism} from 'node:os';
import {fileURLToPath} from 'node:url';
import {COUNT,DIRS,PER_FILE,encode,ray,solve} from './levels-lib.mjs';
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
  // from level 501 on
  star:(u,v)=>{const a=Math.atan2(u,-v),k=Math.PI/5,b=Math.abs(((a%(2*k))+3*k)%(2*k)-k)/k;return Math.hypot(u,v)<=.5+.6*b},
  hexagon:(u,v)=>Math.abs(u)<=1&&Math.abs(v)+Math.abs(u)*.5<=1.03,
  triangle:(u,v)=>Math.abs(u)<=(v+1.15)/2.05,
  moon:(u,v)=>u*u+v*v<=1.03&&(u-.55)**2+v*v>=.42,
  arrow:(u,v)=>v<0?Math.abs(u)<=v+1.08:Math.abs(u)<=.42,
  windows:(u,v)=>Math.abs(Math.abs(u)-.5)>.2||Math.abs(Math.abs(v)-.5)>.2,
  zigzag:(u,v)=>Math.abs(u-.38*Math.sin(v*5))<=.62,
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

const names=Object.keys(SHAPES),OLD=8;
// size and difficulty, 0 to 1 (a little over 1 late in the game)
function pace(l){
  const ten=((l-1)%10-5)*.008; // within each ten the levels get harder, then the next ten starts a little easier
  if(l<=500)return Math.max(0,Math.min(1,Math.pow((l-1)/499,.62)+ten));
  // after that every hundred goes from a quick board to a big one, and the big ones slowly get bigger
  const far=(l-501)/(COUNT-501),top=1+.22*far,low=.3+.15*far;
  return low+(top-low)*((l-1)%100)/99+ten;
}
function make(l){
  seed=l*7919;
  const special=l%10===0,t=pace(l);
  let c=Math.round(5+t*21),r=Math.round(c*(1.3+rnd()*.15));
  if(special){c=Math.max(9,c+1);r=Math.round(c*1.12)}
  const maxLen=Math.round(5+t*15+rnd()*3);
  const shape=special?names[(l/10-1)%(l<=500?OLD:names.length)]:null;
  const mask=Array.from({length:c*r},(_,p)=>!shape||SHAPES[shape]((p%c+.5)/c*2-1,((p/c|0)+.5)/r*2-1));
  const cells=mask.filter(Boolean).length;
  let best=null,bs=-1e9;
  const tries=l<=3?40:l<=500?24:12;
  for(let i=0;i<tries;i++){
    const snakes=build(c,r,mask,maxLen),w=solve({c,r,snakes});if(!w)throw Error('unsolvable '+l);
    const key=encode({c,r,snakes});if(seen.has(key))continue;
    const fill=snakes.reduce((a,s)=>a+s.length,0)/cells;
    // full boards first; then hard ones: few snakes free at the start and long chains of who blocks whom
    const hard=w.length/Math.sqrt(snakes.length)-w[0]/snakes.length*3;
    const s=fill*12+hard*(l<=5?-.3:1);
    if(s>bs){bs=s;best=key}
  }
  seen.add(best);return best;
}
const seen=new Set(),dir=new URL('../levels/',import.meta.url);
if(process.send)process.on('message',f=>{
  const out=[];for(let l=f*PER_FILE+1;l<=Math.min(COUNT,(f+1)*PER_FILE);l++)out.push(make(l));
  writeFileSync(new URL(f+'.txt',dir),out.join('\n')+'\n');process.send(f);
});
else{
  mkdirSync(dir,{recursive:true});
  const files=Math.ceil(COUNT/PER_FILE),from=+(process.argv[2]??0),to=+(process.argv[3]??files-1),todo=[];
  for(let f=to;f>=from;f--)todo.push(f);
  for(let i=0;i<Math.min(availableParallelism(),to-from+1);i++){
    const w=fork(fileURLToPath(import.meta.url)),next=()=>todo.length?w.send(todo.pop()):w.disconnect();
    w.on('message',f=>{console.log('levels/'+f+'.txt');next()});w.on('exit',c=>{if(c)process.exitCode=1});next();
  }
}
