/* Minimal QR Code encoder (byte mode, ECC level M, versions 1-10). */
function makeQR(text){
  const data=Array.from(new TextEncoder().encode(text));
  const EPB=[10,16,26,18,24,16,18,22,22,26], NB=[1,1,1,2,2,4,4,4,5,5];
  const raw=v=>{let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36;}return r;};
  let ver=1;
  for(;ver<=10;ver++){const cap=Math.floor(raw(ver)/8)-EPB[ver-1]*NB[ver-1];const cc=ver<=9?8:16;if(4+cc+8*data.length<=cap*8)break;}
  if(ver>10)throw new Error('URL too long for this QR encoder');
  const size=ver*4+17, cap=Math.floor(raw(ver)/8)-EPB[ver-1]*NB[ver-1];
  let bits=[];const put=(v,n)=>{for(let i=n-1;i>=0;i--)bits.push((v>>>i)&1);};
  put(4,4);put(data.length,ver<=9?8:16);data.forEach(b=>put(b,8));
  put(0,Math.min(4,cap*8-bits.length));while(bits.length%8)bits.push(0);
  for(let p=0xEC;bits.length<cap*8;p^=0xEC^0x11)put(p,8);
  const cw=[];for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=b<<1|bits[i+j];cw.push(b);}
  const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x;}return z;};
  const rs=(d,deg)=>{const dv=new Array(deg).fill(0);dv[deg-1]=1;let r=1;for(let i=0;i<deg;i++){for(let j=0;j<deg;j++){dv[j]=mul(dv[j],r);if(j+1<deg)dv[j]^=dv[j+1];}r=mul(r,2);}
    const res=new Array(deg).fill(0);for(const b of d){const f=b^res.shift();res.push(0);for(let i=0;i<deg;i++)res[i]^=mul(dv[i],f);}return res;};
  const nb=NB[ver-1],el=EPB[ver-1],rc=Math.floor(raw(ver)/8),ns=nb-rc%nb,sl=Math.floor(rc/nb);
  const blocks=[];for(let i=0,k=0;i<nb;i++){const d=cw.slice(k,k+sl-el+(i<ns?0:1));k+=d.length;const e=rs(d,el);if(i<ns)d.push(0);blocks.push(d.concat(e));}
  const all=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!=sl-el||j>=ns)all.push(b[i]);});
  const m=Array.from({length:size},()=>new Array(size).fill(false)), fn=Array.from({length:size},()=>new Array(size).fill(false));
  const set=(x,y,v)=>{m[y][x]=v;fn[y][x]=true;};
  for(let i=0;i<size;i++){set(6,i,i%2==0);set(i,6,i%2==0);}
  const finder=(x,y)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy)),xx=x+dx,yy=y+dy;if(xx>=0&&xx<size&&yy>=0&&yy<size)set(xx,yy,d!=2&&d!=4);}};
  finder(3,3);finder(size-4,3);finder(3,size-4);
  if(ver>1){const n=Math.floor(ver/7)+2,st=ver==32?26:Math.ceil((ver*4+4)/(n*2-2))*2,pos=[6];for(let p=size-7;pos.length<n;p-=st)pos.splice(1,0,p);
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){if((i==0&&j==0)||(i==0&&j==n-1)||(i==n-1&&j==0))continue;
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(pos[i]+dx,pos[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!=1);}}
  const drawFmt=mask=>{const d=0<<3|mask;let r=d;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const b=(d<<10|r)^0x5412,g=i=>((b>>>i)&1)!=0;
    for(let i=0;i<=5;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));
    for(let i=0;i<8;i++)set(size-1-i,8,g(i));for(let i=8;i<15;i++)set(8,size-15+i,g(i));set(8,size-8,true);};
  drawFmt(0);
  if(ver>=7){let r=ver;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const b=ver<<12|r;for(let i=0;i<18;i++){const c=((b>>>i)&1)!=0,a=size-11+i%3,bb=Math.floor(i/3);set(a,bb,c);set(bb,a,c);}}
  let i=0;for(let right=size-1;right>=1;right-=2){if(right==6)right=5;for(let v=0;v<size;v++)for(let j=0;j<2;j++){const x=right-j,up=((right+1)&2)==0,y=up?size-1-v:v;if(!fn[y][x]&&i<all.length*8){m[y][x]=((all[i>>>3]>>>(7-(i&7)))&1)!=0;i++;}}}
  const conds=[(x,y)=>(x+y)%2==0,(x,y)=>y%2==0,(x,y)=>x%3==0,(x,y)=>(x+y)%3==0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2==0,(x,y)=>x*y%2+x*y%3==0,(x,y)=>(x*y%2+x*y%3)%2==0,(x,y)=>((x+y)%2+x*y%3)%2==0];
  const apply=k=>{for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!fn[y][x]&&conds[k](x,y))m[y][x]=!m[y][x];};
  const pen=()=>{let p=0;for(let a=0;a<size;a++)for(const row of [true,false]){let run=1;for(let b=1;b<size;b++){const c=row?m[a][b]==m[a][b-1]:m[b][a]==m[b-1][a];if(c){run++;if(run==5)p+=3;else if(run>5)p++;}else run=1;}}
    for(let y=0;y<size-1;y++)for(let x=0;x<size-1;x++){const c=m[y][x];if(c==m[y][x+1]&&c==m[y+1][x]&&c==m[y+1][x+1])p+=3;}
    let dark=0;m.forEach(r=>r.forEach(c=>{if(c)dark++;}));p+=Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10;return p;};
  let best=0,bp=1e9;for(let k=0;k<8;k++){apply(k);drawFmt(k);const p=pen();if(p<bp){bp=p;best=k;}apply(k);}
  apply(best);drawFmt(best);return m;
}
function qrToSvg(text,{dark='#000',light='#fff',quiet=3}={}){
  const m=makeQR(text),n=m.length+quiet*2;let d='';
  m.forEach((r,y)=>r.forEach((c,x)=>{if(c)d+=`M${x+quiet} ${y+quiet}h1v1h-1z`;}));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
}
if(typeof module!=='undefined')module.exports={makeQR,qrToSvg};
