// Shared by gen-levels.mjs and test-levels.mjs: the level format and the solver.
export const COUNT=5000,PER_FILE=250; // index.html and sw.js have the same numbers
export const DIRS=[[0,-1],[1,0],[0,1],[-1,0]]; // up, right, down, left
export const ABC='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';

// One level is one string: columns, rows, then every snake as head cell (2 characters), number of steps (1 character)
// and the steps from head to tail (2 bits each, 3 per character). A snake looks away from its first step.
export function encode({c,r,snakes}){
  let s=ABC[c]+ABC[r];
  for(const cells of snakes){
    const h=cells[0];s+=ABC[h>>6]+ABC[h&63]+ABC[cells.length-1];
    const st=[];
    for(let i=1;i<cells.length;i++){const dx=cells[i]%c-cells[i-1]%c,dy=(cells[i]/c|0)-(cells[i-1]/c|0);st.push(DIRS.findIndex(d=>d[0]===dx&&d[1]===dy))}
    for(let i=0;i<st.length;i+=3)s+=ABC[st[i]|(st[i+1]||0)<<2|(st[i+2]||0)<<4];
  }
  return s;
}
export function decode(s){
  const n=i=>ABC.indexOf(s[i]),c=n(0),r=n(1),snakes=[];
  for(let i=2;i<s.length;){
    let p=n(i)<<6|n(i+1);const k=n(i+2),cells=[p];i+=3;
    for(let j=0;j<k;j++){const d=DIRS[n(i+(j/3|0))>>(j%3*2)&3];p+=d[0]+d[1]*c;cells.push(p)}
    i+=Math.ceil(k/3);snakes.push(cells);
  }
  return{c,r,snakes};
}
// the cells in front of a snake, up to the edge of the board
export function ray(cells,c,r){
  const dx=cells[0]%c-cells[1]%c,dy=(cells[0]/c|0)-(cells[1]/c|0),out=[];
  let x=cells[0]%c+dx,y=(cells[0]/c|0)+dy;
  while(x>=0&&y>=0&&x<c&&y<r){out.push(y*c+x);x+=dx;y+=dy}
  return out;
}
// Lets out every free snake, wave by wave. A snake that leaves never blocks another one, so if this empties the board,
// any order of free snakes does: a player can't get stuck. Returns the size of each wave, or null if it doesn't empty.
export function solve({c,r,snakes}){
  const g=new Int16Array(c*r).fill(-1),rays=snakes.map(s=>ray(s,c,r)),waves=[];
  snakes.forEach((s,i)=>s.forEach(p=>g[p]=i));
  let left=snakes.map((_,i)=>i);
  while(left.length){
    const free=left.filter(i=>rays[i].every(p=>g[p]<0));
    if(!free.length)return null;
    for(const i of free)for(const p of snakes[i])g[p]=-1;
    const f=new Set(free);left=left.filter(i=>!f.has(i));waves.push(free.length);
  }
  return waves;
}
