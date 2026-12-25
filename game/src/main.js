import * as THREE from '../vendor/three.min.js';
import {GLTFLoader} from '../vendor/GLTFLoader.min.js';
/* RIMBA PURBA v5 — Dataran Banjir Amber.
   Kamu T-rexnya (atau Brachiosaurus): sungai berkelok S membelah dataran banjir
   lumpur, teras pakis, punggung konifer, tebing basalt, kaldera jauh.
   Kumpulkan 3 telur + 2 DNA, antar antar sarang, raung & seruduk raptor.
   Tekstur PBR CC0 Poly Haven di assets/ (lihat LICENSE). */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const sstep=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const TAU=Math.PI*2;
let seed=20261224;
const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
const rr=(a,b)=>a+rnd()*(b-a);
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
const fmtPts=n=>Math.round(n).toLocaleString('en-US')+' Amber';
const params=new URLSearchParams(location.search);
const SHOT=params.get('shot')||'';
const AUTO=params.get('auto')==='1';
const LITE=params.get('lite')==='1';

/* ---------- renderer / cahaya amber rendah ---------- */
const renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:!LITE});
renderer.setPixelRatio(LITE?0.8:Math.min(devicePixelRatio,1.75));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.0;
const scene=new THREE.Scene();
const HORIZON=new THREE.Color(0xb2a68c);
scene.fog=new THREE.FogExp2(HORIZON,0.00074);
const camera=new THREE.PerspectiveCamera(SHOT==='cover'?42:55,1,0.1,5200);
function resize(){renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

/* matahari elevasi ~14 derajat, samping-belakang hero: rim amber + bayangan panjang */
const sunDir=V3(-0.78,0.26,0.52).normalize();
const sun=new THREE.DirectionalLight(0xffa95e,4.85);
sun.castShadow=true;
sun.shadow.mapSize.set(LITE?1024:2048,LITE?1024:2048);
sun.shadow.camera.left=-42;sun.shadow.camera.right=42;
sun.shadow.camera.top=42;sun.shadow.camera.bottom=-42;
sun.shadow.camera.near=20;sun.shadow.camera.far=520;
sun.shadow.bias=-0.00015;sun.shadow.normalBias=0.04;sun.shadow.radius=1.1;
scene.add(sun);scene.add(sun.target);
scene.add(new THREE.HemisphereLight(0x6d8fa8,0x3d2f1e,0.46));
const bounce=new THREE.DirectionalLight(0xd8c8ae,0.26);
bounce.position.set(240,130,-220);scene.add(bounce);
/* fill hangat mengikuti kamera: wajah hero cover tidak backlit gelap */
const fill=new THREE.DirectionalLight(0xffd9ae,0.44);
scene.add(fill);scene.add(fill.target);

/* langit shader: biru kelabu -> persik, piringan + halo matahari */
const sky=new THREE.Mesh(new THREE.SphereGeometry(3400,36,20),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{sunDir:{value:sunDir},horizon:{value:HORIZON}},
  vertexShader:'varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:[
    'varying vec3 vDir;uniform vec3 sunDir;uniform vec3 horizon;',
    'void main(){',
    ' float h=clamp(vDir.y,-0.08,1.0);',
    ' vec3 zen=vec3(0.1,0.29,0.5);',
    ' vec3 mid=vec3(0.46,0.59,0.62);',
    ' vec3 col=mix(horizon,mid,smoothstep(0.0,0.16,h));',
    ' col=mix(col,zen,smoothstep(0.13,0.62,h));',
    ' col=mix(vec3(0.99,0.71,0.46),col,smoothstep(0.0,0.15,h));',
    ' float s=max(dot(normalize(vDir),normalize(sunDir)),0.0);',
    ' col+=vec3(1.0,0.58,0.3)*pow(s,5.0)*0.5;',
    ' col+=vec3(1.0,0.72,0.42)*pow(s,90.0)*0.85;',
    ' col+=vec3(1.0,0.86,0.62)*smoothstep(0.9993,0.99975,s)*2.4;',
    ' float az=atan(vDir.z,vDir.x);',
    ' float band=sin(az*7.0+h*46.0+sin(az*3.0)*2.4)*sin(az*13.0-h*30.0);',
    ' float cloud=smoothstep(0.25,0.95,band)*smoothstep(0.02,0.14,h)*(1.0-smoothstep(0.34,0.72,h));',
    ' col=mix(col,vec3(0.98,0.78,0.6),cloud*0.16*(0.35+s));',
    ' col=mix(col,vec3(0.42,0.5,0.56),cloud*0.1*(1.0-s));',
    ' col=mix(col,horizon,smoothstep(0.02,-0.08,vDir.y));',
    ' gl_FragColor=vec4(col,1.0);}'
  ].join('\n')
}));
scene.add(sky);

/* ---------- tekstur: CC0 Poly Haven + prosedural ---------- */
const texLoader=new THREE.TextureLoader();
function loadTex(name,srgb){
  const t=texLoader.load('assets/'+name);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=3;
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  return t;
}
const TEX={
  grass:loadTex('grass_diff.jpg',true),grassNor:loadTex('grass_nor.jpg'),
  grassRough:loadTex('grass_rough.jpg'),
  mud:loadTex('sand_diff.jpg',true),mudNor:loadTex('sand_nor.jpg'),
  cliff:loadTex('cliff_diff.jpg',true),cliffNor:loadTex('cliff_nor.jpg'),
  cliffRough:loadTex('cliff_rough.jpg'),
};
/* environment dari sky.jpg CC0 untuk pantulan PBR lembut */
{
  const envTex=texLoader.load('assets/sky.jpg',t=>{
    t.mapping=THREE.EquirectangularReflectionMapping;
    t.colorSpace=THREE.SRGBColorSpace;
    const pm=new THREE.PMREMGenerator(renderer);
    scene.environment=pm.fromEquirectangular(t).texture;
    t.dispose();pm.dispose();
  });
  void envTex;
}
function canvasTex(w,h,fn,rep){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  fn(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
  if(rep)t.repeat.set(rep,rep);
  t.anisotropy=8;return t;
}
/* gambar blob yang membungkus tepi (tile mulus) */
function blobWrap(g,w,h,x,y,r,style){
  const xs=x<r?[-w,0]:x>w-r?[0,w]:[0];
  const ys=y<r?[-h,0]:y>h-r?[0,h]:[0];
  for(const ox of xs)for(const oy of ys){
    const gr=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);
    gr.addColorStop(0,style);gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr;g.beginPath();g.arc(x+ox,y+oy,r,0,TAU);g.fill();
  }
}
/* kulit: bintik seluler dangkal + blotch besar, TANPA garis sisik (anti rajutan) */
const skinCache={};
function skinTextures(base,dark,light,cell){
  const key=base+'|'+dark+'|'+light; /* satu set per palet */
  if(skinCache[key])return skinCache[key];
  const diff=canvasTex(512,512,(g,w,h)=>{
    g.fillStyle=base;g.fillRect(0,0,w,h);
    for(let i=0;i<130;i++) /* blotch makro */
      blobWrap(g,w,h,rnd()*w,rnd()*h,rr(60,240),
        rnd()<0.55?'rgba(38,32,20,0.16)':'rgba(232,220,190,0.11)');
    for(let i=0;i<700;i++) /* mottling sedang */
      blobWrap(g,w,h,rnd()*w,rnd()*h,rr(10,44),
        rnd()<0.5?'rgba(40,34,22,0.13)':'rgba(226,212,178,0.10)');
    for(let i=0;i<9000;i++){ /* sel kulit halus */
      const x=rnd()*w,y=rnd()*h,r=rr(cell*0.5,cell*1.5);
      g.fillStyle=rnd()<0.5?dark:light;g.globalAlpha=rr(0.05,0.16);
      g.beginPath();g.ellipse(x,y,r,r*rr(0.6,0.95),rnd()*TAU,0,TAU);g.fill();
    }
    g.globalAlpha=1;
    for(let i=0;i<260;i++){ /* kerut lipatan tipis */
      g.strokeStyle='rgba(34,28,18,0.14)';g.lineWidth=rr(1,2.4);
      const x=rnd()*w,y=rnd()*h,a=rnd()*TAU,l=rr(24,90);
      g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+Math.cos(a)*l*0.5,y+Math.sin(a)*l*0.5+rr(-9,9),
        x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();
    }
  },2);
  const bump=canvasTex(512,512,(g,w,h)=>{
    g.fillStyle='#808080';g.fillRect(0,0,w,h);
    for(let i=0;i<1500;i++){
      const v=104+Math.floor(rnd()*72);
      blobWrap(g,w,h,rnd()*w,rnd()*h,rr(cell*1.4,cell*3.4),
        'rgba('+v+','+v+','+v+',0.5)');
    }
  },2);
  bump.colorSpace=THREE.NoColorSpace;
  const out={map:diff,bumpMap:bump,bumpScale:0.26};
  skinCache[key]=out;
  return out;
}
/* tekstur alpha tanaman: pakis, rumput, alang air, sikas, daun */
function frondDraw(g,w,h,base,cols,leaflets,lenMul){
  g.clearRect(0,0,w,h);
  for(let f=0;f<base;f++){
    const bx=w/2+rr(-w*0.09,w*0.09),ang=-Math.PI/2+rr(-0.92,0.92);
    const len=rr(h*0.72,h*0.98)*lenMul;
    const ex=bx+Math.cos(ang)*len,ey=h-3+Math.sin(ang)*len;
    const cx=bx+Math.cos(ang)*len*0.46,cy=h-3+Math.sin(ang)*len*0.8;
    g.strokeStyle=cols[0];g.lineWidth=3.2;g.beginPath();
    g.moveTo(bx,h-2);g.quadraticCurveTo(cx,cy,ex,ey+len*0.16);g.stroke();
    for(let i=2;i<leaflets;i++){
      const t=i/leaflets;
      const px=(1-t)*(1-t)*bx+2*(1-t)*t*cx+t*t*ex;
      const py=(1-t)*(1-t)*(h-2)+2*(1-t)*t*cy+t*t*(ey+len*0.16);
      const ll=lerp(w*0.15,w*0.02,t)*(1-t*0.3);
      g.strokeStyle=cols[1+(i% (cols.length-1))];g.lineWidth=lerp(3.4,1.3,t);
      g.beginPath();
      g.moveTo(px,py);g.quadraticCurveTo(px-ll*0.6,py-ll*0.24,px-ll,py+ll*0.34);
      g.moveTo(px,py);g.quadraticCurveTo(px+ll*0.6,py-ll*0.24,px+ll,py+ll*0.34);
      g.stroke();
    }
  }
}
const fernTex=canvasTex(256,256,(g,w,h)=>
  frondDraw(g,w,h,13,['#4a5c3a','#5f7050','#75855c','#556648','#8a9868'],17,1));
fernTex.wrapS=fernTex.wrapT=THREE.ClampToEdgeWrapping;
const cycadTex=canvasTex(256,256,(g,w,h)=>
  frondDraw(g,w,h,7,['#39462e','#4c5c3c','#5d6e47','#425236'],22,0.92));
cycadTex.wrapS=cycadTex.wrapT=THREE.ClampToEdgeWrapping;
const grassTex=canvasTex(256,256,(g,w,h)=>{
  g.clearRect(0,0,w,h);
  const pairs=[['#3d4c31','#8a9868'],['#46543a','#a3b078'],['#39462e','#7d8c58'],
               ['#506344','#b0ba7d'],['#425236','#93a068']];
  for(let i=0;i<360;i++){
    const bx=w/2+rr(-w*0.13,w*0.13),lean=rr(-70,70),hh=rr(h*0.42,h*0.94);
    const gr=g.createLinearGradient(bx,h,bx+lean,h-hh);
    gr.addColorStop(0,pairs[i%5][0]);gr.addColorStop(1,pairs[i%5][1]);
    g.strokeStyle=gr;g.lineWidth=rr(1.1,2.3);g.beginPath();g.moveTo(bx,h-2);
    g.quadraticCurveTo(bx+lean*0.25,h-hh*0.62,bx+lean,h-hh);g.stroke();
  }
});
grassTex.wrapS=grassTex.wrapT=THREE.ClampToEdgeWrapping;
const reedTex=canvasTex(256,256,(g,w,h)=>{
  g.clearRect(0,0,w,h);
  for(let i=0;i<64;i++){
    const bx=w/2+rr(-w*0.16,w*0.16),lean=rr(-62,62),hh=rr(h*0.62,h*0.99);
    g.strokeStyle=['#5d6b4a','#6e7c54','#4c5a3e'][i%3];
    g.lineWidth=rr(2.4,4);g.beginPath();g.moveTo(bx,h-2);
    g.quadraticCurveTo(bx+lean*0.3,h-hh*0.6,bx+lean,h-hh);g.stroke();
    if(i%5===0){g.fillStyle='#6d5230';g.beginPath();
      g.ellipse(bx+lean,h-hh+16,4.6,17,lean*0.008,0,TAU);g.fill();}
  }
});
reedTex.wrapS=reedTex.wrapT=THREE.ClampToEdgeWrapping;
const leafTex=canvasTex(512,512,(g,w,h)=>{
  g.clearRect(0,0,w,h);
  /* rumpun daun di ujung ranting: celah alpha nyata, bukan blob padat */
  const cols=['#35482c','#435638','#506344','#5d7050','#6b7f57','#7c8f5f','#93a56c','#b0ba7d'];
  for(let c=0;c<54;c++){
    const cx=rnd()*w,cy=rnd()*h,cr=rr(32,80);
    const twigs=5+Math.floor(rnd()*4);
    for(let t=0;t<twigs;t++){
      const a=rnd()*TAU,tl=cr*rr(0.55,1.05);
      const ex=cx+Math.cos(a)*tl,ey=cy+Math.sin(a)*tl*0.8;
      g.strokeStyle='rgba(52,40,26,0.85)';g.lineWidth=rr(1.6,3);
      g.beginPath();g.moveTo(cx,cy);
      g.quadraticCurveTo(cx+Math.cos(a)*tl*0.5,cy+Math.sin(a)*tl*0.4-6,ex,ey);g.stroke();
      const leaves=9+Math.floor(rnd()*8);
      for(let i=0;i<leaves;i++){
        const tt=i/leaves;
        const px=cx+(ex-cx)*tt+rr(-9,9),py=cy+(ey-cy)*tt+rr(-8,8);
        const lr=rr(7,17)*(0.65+tt*0.55),la=a+rr(-1.15,1.15);
        g.fillStyle=cols[Math.min(cols.length-1,Math.floor(Math.pow(rnd(),1.4)*cols.length))];
        g.globalAlpha=rr(0.82,1);
        g.beginPath();
        g.ellipse(px,py,lr,lr*rr(0.32,0.46),la,0,TAU);g.fill();
        g.strokeStyle='rgba(24,32,18,0.35)';g.lineWidth=1;
        g.beginPath();g.moveTo(px-Math.cos(la)*lr,py-Math.sin(la)*lr);
        g.lineTo(px+Math.cos(la)*lr,py+Math.sin(la)*lr);g.stroke();
      }
    }
  }
  g.globalAlpha=1;
});
leafTex.wrapS=leafTex.wrapT=THREE.RepeatWrapping;leafTex.repeat.set(4.8,4.8);
const needleTex=canvasTex(512,256,(g,w,h)=>{
  g.clearRect(0,0,w,h);
  /* semprotan cabang konifer: ranting utama menjuntai + jarum, tepi bergerigi */
  const cols=['#2c3d25','#36492d','#425637','#506344','#5f7050','#72845a'];
  for(let b=0;b<26;b++){
    const bx=rr(-30,w*0.4),by=rr(6,h*0.55),len=rr(w*0.45,w*0.85),droop=rr(34,96);
    const ex=bx+len,ey=by+droop;
    g.strokeStyle='rgba(46,34,22,0.9)';g.lineWidth=rr(2.4,4.2);
    g.beginPath();g.moveTo(bx,by);
    g.quadraticCurveTo(bx+len*0.55,by+droop*0.22,ex,ey);g.stroke();
    const needles=64;
    for(let i=2;i<needles;i++){
      const tt=i/needles;
      const px=(1-tt)*(1-tt)*bx+2*(1-tt)*tt*(bx+len*0.55)+tt*tt*ex;
      const py=(1-tt)*(1-tt)*by+2*(1-tt)*tt*(by+droop*0.22)+tt*tt*ey;
      const nl=lerp(16,44,Math.sin(tt*Math.PI))*(1-tt*0.35);
      g.strokeStyle=cols[Math.min(cols.length-1,Math.floor(Math.pow(rnd(),1.3)*cols.length))];
      g.lineWidth=rr(1.6,3.1);g.globalAlpha=rr(0.8,1);
      g.beginPath();g.moveTo(px,py);
      g.quadraticCurveTo(px+nl*0.34,py+nl*0.55,px+nl*0.2,py+nl);g.stroke();
      g.beginPath();g.moveTo(px,py);
      g.quadraticCurveTo(px-nl*0.3,py+nl*0.5,px-nl*0.42,py+nl*0.9);g.stroke();
    }
  }
  g.globalAlpha=1;
});
needleTex.wrapS=needleTex.wrapT=THREE.ClampToEdgeWrapping;
const barkTex=canvasTex(256,512,(g,w,h)=>{
  g.fillStyle='#4b4339';g.fillRect(0,0,w,h);
  for(let i=0;i<420;i++){
    g.strokeStyle=rnd()<0.5?'rgba(34,30,24,0.55)':'rgba(122,110,92,0.5)';
    g.lineWidth=rr(1.5,5);g.beginPath();
    const x=rnd()*w;g.moveTo(x,-6);
    g.bezierCurveTo(x+rr(-10,10),h*0.33,x+rr(-10,10),h*0.66,x+rr(-8,8),h+6);g.stroke();
  }
  for(let i=0;i<90;i++)blobWrap(g,w,h,rnd()*w,rnd()*h,rr(8,34),'rgba(83,96,64,0.20)');
},1);
const aoTex=canvasTex(256,256,(g,w,h)=>{
  g.clearRect(0,0,w,h);
  const gr=g.createRadialGradient(w/2,h/2,6,w/2,h/2,w/2);
  gr.addColorStop(0,'rgba(22,16,9,0.84)');gr.addColorStop(0.3,'rgba(22,16,9,0.52)');
  gr.addColorStop(0.55,'rgba(22,16,9,0.25)');gr.addColorStop(0.78,'rgba(22,16,9,0.09)');gr.addColorStop(1,'rgba(22,16,9,0)');
  g.fillStyle=gr;g.fillRect(0,0,w,h);
});
aoTex.wrapS=aoTex.wrapT=THREE.ClampToEdgeWrapping;
const mistTex=canvasTex(256,128,(g,w,h)=>{
  g.clearRect(0,0,w,h);
  for(let i=0;i<60;i++){
    const x=rr(20,w-20),y=rr(h*0.3,h*0.72),r=rr(22,66);
    const gr=g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,'rgba(246,238,224,0.16)');gr.addColorStop(1,'rgba(246,238,224,0)');
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  }
  g.globalCompositeOperation='destination-out';
  const fade=(x0,y0,x1,y1)=>{const gr=g.createLinearGradient(x0,y0,x1,y1);
    gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr;g.fillRect(0,0,w,h);};
  fade(0,0,w*0.22,0);fade(w,0,w*0.78,0);fade(0,0,0,h*0.3);fade(0,h,0,h*0.7);
  g.globalCompositeOperation='source-over';
});
mistTex.wrapS=mistTex.wrapT=THREE.ClampToEdgeWrapping;

/* ---------- dunia: sungai S, teras banjir, punggung, kaldera ---------- */
const WORLD_R=660;
const VOLC={x:-430,z:-390},LAKE={x:330,z:300},GATE={x:-150,z:330},
      NEST_A={x:-95,z:190},FALLS={x:430,z:-250},BONES={x:-300,z:60};
const riverX=z=>95*Math.sin(z*0.0042)+42*Math.sin(z*0.011+1.3)+18;
const riverDist=(x,z)=>Math.abs(x-riverX(z));
function fbm(x,z){
  return Math.sin(x*0.008+1.7)*Math.cos(z*0.007-0.6)*9
       + Math.sin(x*0.021-2.1)*Math.sin(z*0.019+1.2)*4.2
       + Math.sin((x+z)*0.045)*1.7 + Math.cos((x-z)*0.06)*1.0;
}
function groundH(x,z){
  const d=Math.hypot(x,z);
  let h=13+fbm(x,z);
  /* teras banjir: undakan halus menjauhi sungai */
  const rd=riverDist(x,z);
  h+=Math.floor(clamp(rd/95,0,3))*2.1*sstep(60,240,rd);
  /* punggung barat (konifer) + teras timur naik */
  h+=sstep(-240,-520,x)*46*(0.75+0.25*Math.sin(z*0.01));
  h+=sstep(300,560,x)*34;
  const dv=Math.hypot(x-VOLC.x,z-VOLC.z);
  h+=Math.max(0,185-dv)*0.55;
  if(dv<58)h-=(58-dv)*0.8;
  const df=Math.hypot(x-FALLS.x,z-FALLS.z);
  h+=Math.max(0,135-df)*0.4;
  const dl=Math.hypot(x-LAKE.x,z-LAKE.z);
  h=lerp(1.4,h,clamp((dl-78)/110,0,1));
  const dg=Math.hypot(x-GATE.x,z-GATE.z);
  h=lerp(11.5,h,clamp((dg-52)/105,0,1));
  const dn=Math.hypot(x-NEST_A.x,z-NEST_A.z);
  h=lerp(12.5,h,clamp((dn-44)/88,0,1));
  /* dataran banjir: lumpur rata lebar di kedua tepian */
  h=lerp(4.3+fbm(x*0.6,z*0.6)*0.14,h,sstep(58,165,rd));
  /* alur sungai diukir terakhir: dasar 0.4, tepian lumpur 3-5 */
  const channel=lerp(0.4,h,sstep(26,92,rd));
  h=Math.min(h,channel+ (rd>26? sstep(26,92,rd)*2.2:0));
  const coast=clamp((WORLD_R+90-d)/190,0,1);
  h=lerp(-13,h,Math.pow(coast,0.7));
  return h;
}
const WATER_Y=2.35;
{
  const SEG=240,SIZE=1900;
  const geo=new THREE.PlaneGeometry(SIZE,SIZE,SEG,SEG);
  geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  const splat=new Float32Array(pos.count*4);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),h=groundH(x,z);
    pos.setY(i,h);
    const slope=Math.abs(groundH(x+6,z)-h)+Math.abs(groundH(x,z+6)-h);
    const rd=riverDist(x,z);
    const n=Math.sin(x*0.035+Math.sin(z*0.03)*2.2)*Math.cos(z*0.041+Math.sin(x*0.026)*2.0);
    let grass=sstep(3.5,8.8,h)*(1-sstep(3.8,10.5,slope));
    let mud=(1-sstep(3.2,8.6,h))*(1-sstep(7,17,h)*0.62)+sstep(70,26,rd)*0.8+Math.max(0,n)*0.06*sstep(6,12,h);
    let cliff=sstep(3.6,11.5,slope)+sstep(46,105,h)*0.8;
    let wet=sstep(5.4,2.7,h)+sstep(64,26,rd)*0.7;
    const dv=Math.hypot(x-VOLC.x,z-VOLC.z);
    cliff+=sstep(230,120,dv)*0.75;grass*=sstep(150,240,dv);
    const sum=grass+mud+cliff+wet+0.0001;
    splat[i*4]=grass/sum;splat[i*4+1]=mud/sum;
    splat[i*4+2]=cliff/sum;splat[i*4+3]=wet/sum;
  }
  geo.setAttribute('aSplat',new THREE.BufferAttribute(splat,4));
  geo.computeVertexNormals();
  const mat=new THREE.MeshStandardMaterial({
    map:TEX.grass,normalMap:TEX.grassNor,
    roughness:1,metalness:0,envMapIntensity:0.22});
  mat.normalScale.set(0.62,0.62);
  mat.onBeforeCompile=sh=>{
    sh.uniforms.tMud={value:TEX.mud};
    sh.uniforms.tCliff={value:TEX.cliff};
    sh.vertexShader=sh.vertexShader
      .replace('#include <common>',
        '#include <common>\nattribute vec4 aSplat;varying vec4 vSplat;varying vec3 vWPos;')
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvSplat=aSplat;vWPos=position;');
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <common>',
        '#include <common>\nuniform sampler2D tMud;uniform sampler2D tCliff;varying vec4 vSplat;varying vec3 vWPos;\n'+
        'float vnoise(vec2 p){return sin(p.x)*sin(p.y)*0.5+sin(p.x*0.37+1.7)*sin(p.y*0.43-0.6)*0.5;}\n'+
        'float thash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n'+
        'float tnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);'+
        'return mix(mix(thash(i),thash(i+vec2(1,0)),f.x),mix(thash(i+vec2(0,1)),thash(i+vec2(1,1)),f.x),f.y);}\n'+
        'float tfbm(vec2 p){float v=0.0,a=0.55;for(int i=0;i<4;i++){v+=a*tnoise(p);p=p*2.13+vec2(17.3,9.1);a*=0.5;}return v;}\n'+
        'float gTerrH;')
      .replace('#include <map_fragment>',[
        'vec2 p=vWPos.xz;',
        'vec2 rotP=mat2(0.8,-0.6,0.6,0.8)*p;',
        'vec2 rotP2=mat2(0.36,0.93,-0.93,0.36)*p;',
        /* dua skala + rotasi: tiling & garis papan lumpur hilang */
        'vec3 cGrass=mix(texture2D(map,p*0.11).rgb,texture2D(map,rotP2*0.023).rgb,0.45)*vec3(0.24,0.6,0.22);',
        'vec3 cMud=mix(texture2D(tMud,p*0.115).rgb,texture2D(tMud,rotP*0.03).rgb,0.52);',
        'vec3 cCliff=mix(texture2D(tCliff,rotP*0.042).rgb,texture2D(tCliff,p*0.013).rgb,0.4)*vec3(0.5,0.5,0.48);',
        'vec3 cWet=cMud*vec3(0.4,0.33,0.25);',
        'cMud*=vec3(0.42,0.42,0.36);',
        'vec4 w=vSplat;',
        'float blendN=tfbm(p*0.032+4.7);float blendN2=tfbm(p*0.11+9.2);',
        'w.x*=0.72+blendN*0.62;w.y*=0.72+blendN2*0.58;w.z*=0.8+blendN*0.4;w.w*=0.78+blendN2*0.45;',
        'w=pow(max(w,vec4(0.0001)),vec4(0.72));w/=dot(w,vec4(1.0));',
        'float macro=0.88+vnoise(p*0.016)*0.13+vnoise(p*0.11)*0.08+vnoise(p*0.55)*0.05;',
        'vec3 terr=(cGrass*w.x+cMud*w.y+cCliff*w.z+cWet*w.w)*macro;',
        /* transisi basah ke air: gelap mengilap makin dekat garis air */
        'float wetBand=smoothstep(5.0,2.7,vWPos.y);',
        'terr*=mix(vec3(1.0),vec3(0.58,0.52,0.47),wetBand*0.82);',
        /* bibir pasir basah terang persis di garis air, pecah oleh noise */
        'float lip=smoothstep(2.15,2.5,vWPos.y)*(1.0-smoothstep(2.75,3.6,vWPos.y));',
        'terr=mix(terr,vec3(0.56,0.47,0.34),lip*(0.5+0.35*vnoise(p*0.8)));',
        /* genangan di dataran lumpur */
        'float pud=smoothstep(0.62,0.92,vnoise(p*0.045+7.0))*clamp(w.y+w.w,0.0,1.0)*smoothstep(7.5,4.5,vWPos.y);',
        'terr*=1.0-pud*0.2;',
        /* patch besar: petak rumput kering vs subur, lumpur abu vs cokelat */
        'float patchN=tfbm(p*0.008+3.1);',
        'terr*=mix(vec3(1.0),vec3(0.93,1.04,0.8),smoothstep(0.58,0.85,patchN)*w.x*0.3);',
        'float hillG=smoothstep(11.0,24.0,vWPos.y)*(1.0-smoothstep(44.0,68.0,vWPos.y));',
        'terr=mix(terr,cGrass*1.08,hillG*clamp(w.x+w.y*0.7,0.0,1.0)*0.62);',
        'terr*=mix(vec3(1.0),vec3(0.6,0.94,0.55),smoothstep(0.5,0.22,patchN)*w.x*0.78);',
        'terr*=mix(vec3(1.0),vec3(0.82,0.84,0.86),smoothstep(0.55,0.8,tfbm(p*0.011+9.4))*(w.y+w.w)*0.55);',
        /* variasi menengah + streak arah rumput */
        'float mid=tfbm(p*0.055+1.7);',
        'terr*=0.72+mid*0.52;',
        'float streak=tnoise(vec2(p.x*1.6+p.y*0.4,p.y*0.22-p.x*0.06));',
        'terr*=mix(vec3(1.0),vec3(0.9,1.14,0.86),streak*w.x*0.5);',
        /* retak lumpur kering: garis kontur fbm di dataran lumpur */
        'float crackN=tfbm(p*0.52+5.2);',
        'float crack=smoothstep(0.07,0.02,abs(crackN-0.5))*clamp(w.y+w.w*0.4,0.0,1.0)*smoothstep(3.1,4.2,vWPos.y);',
        'terr*=1.0-crack*0.13;',
        'float invade=smoothstep(0.42,0.74,tfbm(p*0.03+13.0))*clamp(w.y,0.0,1.0)*smoothstep(3.3,6.2,vWPos.y);',
        'terr=mix(terr,cGrass*1.12,invade*0.72);',
        'float invade2=smoothstep(0.55,0.85,tfbm(p*0.09+21.0))*clamp(w.y+w.w*0.5,0.0,1.0)*smoothstep(3.0,5.0,vWPos.y);',
        'terr=mix(terr,cGrass*0.95,invade2*0.52);',
        /* speckle kerikil/butir tanah, pudar dengan jarak kamera */
        'float camD=length(vViewPosition);',
        'float fade=exp(-camD*0.006);',
        'float sp=thash(floor(p*2.3));',
        'float sp2=thash(floor(p*5.1)+31.0);',
        'terr*=1.0+(sp-0.5)*0.016*fade+(sp2-0.5)*0.01*fade;',
        'terr=mix(terr,vec3(0.62,0.58,0.5),smoothstep(0.97,0.998,sp)*0.1*fade);',
        'terr=mix(terr,vec3(0.16,0.13,0.1),smoothstep(0.04,0.003,sp2)*0.4*fade);',
        /* tinggi untuk bump normal: gundukan + retak + butir */
        'gTerrH=mid*0.55+tfbm(p*0.45)*0.4-crack*0.24+(sp-0.5)*0.22*fade;',
        'diffuseColor.rgb=terr*vec3(1.05,0.99,0.9);'
      ].join('\n'))
      .replace('#include <roughnessmap_fragment>',[
        'float roughnessFactor=roughness;',
        'roughnessFactor=mix(0.97,0.3,clamp(vSplat.w*1.5,0.0,1.0));',
        'roughnessFactor=mix(roughnessFactor,0.9,clamp(vSplat.z,0.0,1.0));',
        'float wetR=smoothstep(5.0,2.7,vWPos.y);',
        'roughnessFactor=mix(roughnessFactor,0.42,wetR*0.8);',
        'float pudR=smoothstep(0.62,0.92,vnoise(vWPos.xz*0.045+7.0))*smoothstep(7.5,4.5,vWPos.y);',
        'roughnessFactor=mix(roughnessFactor,0.2,pudR*0.85);'
      ].join('\n'))
      .replace('#include <normal_fragment_maps>',[
        '#include <normal_fragment_maps>',
        '{',
        ' vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);',
        ' float h0=dFdx(gTerrH),h1=dFdy(gTerrH);',
        ' vec3 r1=cross(q1,normal),r0=cross(normal,q0);',
        ' float det=dot(q0,r1);',
        ' vec3 grad=sign(det)*(h0*r1+h1*r0);',
        ' normal=normalize(abs(det)*normal-0.48*grad);',
        '}'
      ].join('\n'));
  };
  const ground=new THREE.Mesh(geo,mat);
  ground.receiveShadow=true;scene.add(ground);
}
/* air sungai: shader amber-teal, fresnel langit, glitter matahari,
   foam tepian dari kedalaman per-vertex, dangkal translusen di atas lumpur */
const waterMats=[];
function waterMaterial(){
  const uni=THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{
    uTime:{value:0},uSunDir:{value:sunDir.clone()},
  }]);
  const m=new THREE.ShaderMaterial({
    uniforms:uni,transparent:true,fog:true,depthWrite:false,
    vertexShader:[
      'attribute float aDepth;varying float vDepth;varying vec3 vWorld;',
      '#include <fog_pars_vertex>',
      'void main(){vDepth=aDepth;',
      ' vec4 wp=modelMatrix*vec4(position,1.0);vWorld=wp.xyz;',
      ' vec4 mvPosition=viewMatrix*wp;',
      ' gl_Position=projectionMatrix*mvPosition;',
      ' #include <fog_vertex>',
      '}'
    ].join('\n'),
    fragmentShader:[
      'uniform float uTime;uniform vec3 uSunDir;',
      'varying float vDepth;varying vec3 vWorld;',
      '#include <fog_pars_fragment>',
      'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
      'float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);',
      ' return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
      'void main(){',
      ' vec2 p=vWorld.xz;float t=uTime;',
      ' vec2 warp=vec2(vnoise(p*0.021+t*0.012),vnoise(p*0.019+7.3-t*0.01))-0.5;',
      ' vec2 rp=mat2(0.8,-0.6,0.6,0.8)*(p+warp*26.0);',
      ' float e=0.55;',
      ' float hC=vnoise(rp*0.32+vec2(t*0.14,t*0.09))+vnoise(rp*0.95-vec2(t*0.2,0.0))*0.45+vnoise(rp*3.1+vec2(-t*0.5,t*0.35))*0.1;',
      ' float hX=vnoise((rp+vec2(e,0.0))*0.32+vec2(t*0.14,t*0.09))+vnoise((rp+vec2(e,0.0))*0.95-vec2(t*0.2,0.0))*0.45+vnoise((rp+vec2(e,0.0))*3.1+vec2(-t*0.5,t*0.35))*0.1;',
      ' float hZ=vnoise((rp+vec2(0.0,e))*0.32+vec2(t*0.14,t*0.09))+vnoise((rp+vec2(0.0,e))*0.95-vec2(t*0.2,0.0))*0.45+vnoise((rp+vec2(0.0,e))*3.1+vec2(-t*0.5,t*0.35))*0.1;',
      ' float nx=(hC-hX)*0.36;float nz=(hC-hZ)*0.36;',
      ' vec3 n=normalize(vec3(nx,1.0,nz));',
      ' vec3 vDir=normalize(cameraPosition-vWorld);',
      ' float fres=pow(1.0-max(dot(n,vDir),0.0),3.0);',
      ' vec3 shallow=vec3(0.13,0.15,0.09);',
      ' vec3 deep=vec3(0.006,0.06,0.085);',
      ' vec3 col=mix(shallow,deep,smoothstep(0.0,1.35,vDepth));',
      ' vec3 skyRef=mix(vec3(0.1,0.26,0.34),vec3(0.78,0.5,0.28),0.08+fres*0.42);',
      ' col=mix(col,skyRef,clamp(fres*0.9+0.05,0.0,1.0)*smoothstep(0.02,0.7,vDepth));',
      ' float refl=vnoise(vec2(p.x*0.2+sin(p.y*0.05)*3.4+warp.x*14.0,p.y*0.016+warp.y*3.0));',
      ' col*=1.0-smoothstep(0.45,0.85,refl)*0.3*smoothstep(0.15,1.1,vDepth);',
      ' col+=vec3(0.1,0.16,0.08)*smoothstep(0.6,0.95,vnoise(vec2(p.x*1.6,p.y*0.06)+4.0))*0.5;',
      ' vec3 hv=normalize(vDir+normalize(uSunDir));',
      ' float smear=vnoise(vec2(p.x*1.7,p.y*0.13)+vec2(0.0,t*0.03));',
      ' col*=0.96+smear*0.07;',
      ' float spec=pow(max(dot(n,hv),0.0),320.0)*2.0+pow(max(dot(n,hv),0.0),42.0)*0.5;',
      ' float glitter=step(0.965,hash(floor(p*2.2)+floor(t*2.2)))*pow(max(dot(n,hv),0.0),24.0);',
      ' col+=vec3(1.0,0.66,0.36)*(spec*1.45+glitter*0.5);',
      ' float foamBand=smoothstep(0.32,0.03,vDepth);',
      ' float foamN=sin(p.x*2.3+t*1.7)*sin(p.y*1.9-t*1.3)+sin((p.x-p.y)*3.1+t*2.2)*0.6;',
      ' float foam=foamBand*smoothstep(0.55,1.25,foamN);',
      ' col=mix(col,vec3(0.88,0.82,0.68),foam*0.45);',
      ' float alpha=mix(0.34,0.97,smoothstep(0.0,1.35,vDepth));',
      ' gl_FragColor=vec4(col,alpha);',
      ' #include <fog_fragment>',
      '}'
    ].join('\n')
  });
  m.userData.uTime=uni.uTime;
  waterMats.push(m);
  return m;
}
function depthAttr(geo,fn){
  const pos=geo.attributes.position,arr=new Float32Array(pos.count);
  for(let i=0;i<pos.count;i++)arr[i]=fn(pos.getX(i),pos.getZ(i));
  geo.setAttribute('aDepth',new THREE.BufferAttribute(arr,1));
  return geo;
}
{
  const COLS=17,verts=[],deps=[],idx=[];
  const rows=[];
  for(let z=-760;z<=760;z+=19)rows.push(z);
  rows.forEach((z,i)=>{
    const cx=riverX(z),w=47+9*Math.sin(z*0.008+2);
    for(let c=0;c<COLS;c++){
      const u=c/(COLS-1)*2-1,x=cx+u*w;
      verts.push(x,WATER_Y,z);
      deps.push(Math.max(0,WATER_Y-groundH(x,z)));
    }
    if(i>0)for(let c=0;c<COLS-1;c++){
      const a=(i-1)*COLS+c,b=a+COLS;
      idx.push(a,b,a+1,a+1,b,b+1);
    }
  });
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute('aDepth',new THREE.Float32BufferAttribute(deps,1));
  geo.setIndex(idx);
  const river=new THREE.Mesh(geo,waterMaterial());
  river.renderOrder=1;scene.add(river);
  /* danau: cakram bering agar kedalaman tepian terbaca */
  const lv=[],ld=[],li=[],RINGS=7,SECT=44;
  lv.push(LAKE.x,WATER_Y-0.15,LAKE.z);ld.push(Math.max(0,WATER_Y-0.15-groundH(LAKE.x,LAKE.z)));
  for(let r=1;r<=RINGS;r++)for(let k=0;k<SECT;k++){
    const a=k/SECT*TAU,rad=96*r/RINGS;
    const x=LAKE.x+Math.cos(a)*rad,z=LAKE.z+Math.sin(a)*rad;
    lv.push(x,WATER_Y-0.15,z);ld.push(Math.max(0,WATER_Y-0.15-groundH(x,z)));
  }
  for(let k=0;k<SECT;k++)li.push(0,1+(k+1)%SECT,1+k);
  for(let r=0;r<RINGS-1;r++)for(let k=0;k<SECT;k++){
    const a=1+r*SECT+k,b=1+r*SECT+(k+1)%SECT,c=a+SECT,d=b+SECT;
    li.push(a,d,c,a,b,d);
  }
  const lakeGeo=new THREE.BufferGeometry();
  lakeGeo.setAttribute('position',new THREE.Float32BufferAttribute(lv,3));
  lakeGeo.setAttribute('aDepth',new THREE.Float32BufferAttribute(ld,1));
  lakeGeo.setIndex(li);
  const lake=new THREE.Mesh(lakeGeo,waterMaterial());
  lake.renderOrder=1;scene.add(lake);
  const seaGeo=depthAttr(new THREE.PlaneGeometry(5600,5600),()=>6);
  seaGeo.rotateX(-Math.PI/2);
  const sea=new THREE.Mesh(seaGeo,waterMaterial());
  sea.position.y=1.55;sea.renderOrder=1;scene.add(sea);
}
{ /* punggung gunung jauh: 3 lapis ridge ber-noise, kaki berhutan,
     dasar kabut tak beraturan (bukan band horizontal keras) */
  const mkRidge=(r0,hBase,hVar,seedOff,col,alpha,forestAmt)=>{
    const verts=[],hs=[],axs=[],idx=[],N=420,ROWS=7;
    const hash=i=>{const v=Math.sin(i*127.1+seedOff*311.7)*43758.5453;return v-Math.floor(v);};
    const noise1=(x,f)=>{const i=Math.floor(x*f),t=x*f-i,u=t*t*(3-2*t);
      return hash(((i%N)+N)%N)*(1-u)+hash((((i+1)%N)+N)%N)*u;};
    for(let i=0;i<=N;i++){
      const a=i/N*TAU;
      const jag=noise1(i,1/3)*0.3+noise1(i,1/9)*0.34+noise1(i,1/27)*0.24+noise1(i,1/71)*0.3;
      const mass=Math.pow(Math.abs(Math.sin(a*3+seedOff*2)),1.25)*0.8
        +Math.abs(Math.sin(a*7+seedOff))*0.34+Math.abs(Math.sin(a*13+seedOff*3))*0.16;
      const peak=hBase+(mass+jag)*hVar;
      const rBase=r0+Math.sin(a*3+seedOff)*95+Math.sin(a*8+seedOff*2)*42;
      for(let row=0;row<=ROWS;row++){
        const t=row/ROWS;
        /* lereng melengkung + tonjolan per ketinggian: siluet tak rata */
        const bulge=(noise1(i+row*37,1/15)-0.5)*130*(1-t)*t*4
          +(noise1(i-row*21,1/6)-0.5)*46*(1-t);
        const r=rBase+bulge+(1-t)*150;
        const y=-30+(peak+30)*Math.pow(t,1.28);
        verts.push(Math.cos(a)*r,y,Math.sin(a)*r);
        hs.push(t);axs.push(a);
      }
      if(i<N)for(let row=0;row<ROWS;row++){
        const b=i*(ROWS+1)+row,c=b+ROWS+1;
        idx.push(b,b+1,c,b+1,c+1,c);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
    g.setAttribute('aH',new THREE.Float32BufferAttribute(hs,1));
    g.setAttribute('aX',new THREE.Float32BufferAttribute(axs,1));
    g.setIndex(idx);
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,
      uniforms:{uCol:{value:new THREE.Color(col)},uAlpha:{value:alpha},
        uHor:{value:HORIZON.clone()},uSeed:{value:seedOff},uForest:{value:forestAmt}},
      vertexShader:'attribute float aH;attribute float aX;varying float vH;varying float vX;void main(){vH=aH;vX=aX;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:[
        'uniform vec3 uCol;uniform vec3 uHor;uniform float uAlpha,uSeed,uForest;',
        'varying float vH;varying float vX;',
        'float mh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
        'float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);',
        ' return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y);}',
        'float mfbm(vec2 p){float v=0.0,a=0.55;for(int i=0;i<4;i++){v+=a*mn(p);p=p*2.17+vec2(13.7,7.9);a*=0.5;}return v;}',
        'void main(){',
        ' vec2 q=vec2(vX*90.0+uSeed*17.0,vH*7.0);',
        ' float warp=mfbm(q*0.55);',
        /* gradasi ketinggian dipecah noise: bukan pita rata */
        ' float grad=clamp(vH+(warp-0.5)*0.34,0.0,1.0);',
        ' vec3 c=mix(uHor,uCol,smoothstep(0.0,0.58,grad));',
        /* strata batuan terwarp, makin lemah di kaki berhutan */
        ' float strata=sin(vH*64.0+warp*16.0+sin(vX*31.0)*1.8)*0.5+sin(vH*19.0-vX*9.0+warp*7.0)*0.5;',
        ' c*=0.99+strata*0.01*smoothstep(0.25,0.65,vH);',
        /* tekstur batuan kasar dua skala */
        ' c*=0.94+mn(vec2(vX*340.0,vH*46.0))*0.11;',
        ' c*=0.985+mh(floor(vec2(vX*520.0,vH*110.0)))*0.03;',
        /* jurang bercabang: garis turun terwarp noise */
        ' float gully=smoothstep(0.42,0.95,sin(vX*74.0+warp*34.0+vH*30.0));',
        ' c*=1.0-gully*0.028*(1.0-vH*0.55);',
        ' float gully2=smoothstep(0.58,0.98,sin(vX*163.0-warp*40.0-vH*38.0));',
        ' c*=1.0-gully2*0.02;',
        /* punggungan terang sisi matahari */
        ' float crest=smoothstep(0.55,0.95,sin(vX*74.0+warp*34.0+vH*30.0+2.4));',
        ' c+=vec3(0.32,0.2,0.1)*crest*smoothstep(0.35,0.9,vH)*0.16;',
        /* kaki gunung: kanopi hutan rapat, tepi tak beraturan naik-turun */
        ' float treeLine=0.34+(mfbm(vec2(vX*26.0+uSeed*9.0,3.0))-0.5)*0.3;',
        ' float forest=smoothstep(treeLine+0.16,treeLine-0.1,vH)*uForest;',
        ' float canopy=mn(vec2(vX*250.0,vH*170.0));',
        ' float canopy2=mh(floor(vec2(vX*360.0,vH*240.0)));',
        ' vec3 forestCol=uCol*vec3(0.5,0.72,0.5)*(0.8+canopy*0.42+canopy2*0.12);',
        ' c=mix(c,forestCol,forest*0.82);',
        /* kabut lembah menempel tak rata, bukan band lurus */
        ' float valley=smoothstep(0.34,0.0,vH+(mfbm(vec2(vX*18.0+uSeed*5.0,8.0))-0.5)*0.42);',
        ' c=mix(c,uHor,valley*0.42);',
        /* rim puncak amber hanya petak tertentu */
        ' float rim=smoothstep(0.84,1.0,vH)*smoothstep(0.42,0.75,mfbm(vec2(vX*44.0,2.0)));',
        ' c+=vec3(1.0,0.6,0.34)*rim*0.2;',
        ' float a=uAlpha*smoothstep(0.0,0.1+(mfbm(vec2(vX*22.0+uSeed*3.0,5.0))-0.5)*0.2,vH);',
        ' gl_FragColor=vec4(c,a);}'
      ].join('\n')
    }));
    m.renderOrder=-1;
    scene.add(m);
  };
  mkRidge(1580,150,235,4.2,0x7d94a8,0.42,0.3);
  mkRidge(1240,74,150,1.7,0x5f7d72,0.68,0.65);
  mkRidge(980,34,92,2.9,0x4f7358,0.88,0.95);
}
/* kabut rendah di atas sungai */
const mists=[];
for(let i=0;i<20;i++){
  const z=rr(-620,620);
  const m=new THREE.SpriteMaterial({map:mistTex,transparent:true,
    opacity:rr(0.005,0.013),depthWrite:false});
  const s=new THREE.Sprite(m);
  s.position.set(riverX(z)+rr(-30,30),WATER_Y+rr(3,9),z);
  s.scale.set(rr(70,135),rr(10,18),1);
  scene.add(s);mists.push(s);
}

/* ---------- vegetasi instanced per spesies/zona ---------- */
{ /* awan senja billboard jauh */
  for(let i=0;i<26;i++){
    const m=new THREE.SpriteMaterial({map:mistTex,transparent:true,
      opacity:rr(0.15,0.29),depthWrite:false,color:0xf2d3a8,fog:false});
    const sp=new THREE.Sprite(m);
    const a=rnd()*TAU,d=rr(900,1900);
    sp.position.set(Math.cos(a)*d,rr(430,690),Math.sin(a)*d);
    sp.scale.set(rr(520,980),rr(36,76),1);scene.add(sp);
  }
}
const dummy=new THREE.Object3D();
const tmpColor=new THREE.Color();
function zoneOK(x,z,o){
  const h=groundH(x,z);
  if(h<(o.minH??3.4)||h>(o.maxH??80))return false;
  const rd=riverDist(x,z);
  if(rd<(o.minRiver??44))return false;
  if(rd<78&&rnd()<(78-rd)/34*0.82)return false; /* tepi vegetasi tidak jadi pagar */
  if(o.maxRiver&&rd>o.maxRiver)return false;
  if(Math.hypot(x-VOLC.x,z-VOLC.z)<190)return false;
  if(Math.hypot(x-LAKE.x,z-LAKE.z)<92)return false;
  if(Math.hypot(x-GATE.x,z-GATE.z)<40)return false;
  if(Math.hypot(x-NEST_A.x,z-NEST_A.z)<26)return false;
  if(Math.hypot(x-(riverX(330)-54),z-330)<50)return false;
  if(o.trees){
    if(Math.hypot(x-(riverX(330)-54),z-330)<62)return false;
    if(Math.hypot(x-(riverX(330)-47),z-362)<30)return false;
    if(Math.hypot(x-NEST_A.x,z-NEST_A.z)<54)return false;
    if(Math.hypot(x-GATE.x,z-GATE.z)<48)return false;
    if(Math.hypot(x-(riverX(205)-50),z-205)<42)return false;
    if(Math.hypot(x-(riverX(60)+82),z-60)<46)return false;
  }
  if(Math.hypot(x,z)>WORLD_R-30)return false;
  return true;
}
function scatter(count,o){
  const pts=[];let guard=count*36;
  while(pts.length<count&&guard-->0){
    const a=rnd()*TAU,d=Math.sqrt(rnd())*(WORLD_R-20);
    const x=Math.cos(a)*d,z=Math.sin(a)*d;
    if(zoneOK(x,z,o||{}))pts.push([x,z]);
  }
  return pts;
}
function instanced(geo,mat,pts,place,shadow,colorVar){
  const m=new THREE.InstancedMesh(geo,mat,pts.length);
  pts.forEach((p,i)=>{
    place(p[0],p[1],i);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
    if(colorVar){const v=rr(0.7,1.2);tmpColor.setRGB(v*rr(0.86,1.06),v,v*rr(0.74,1.0));
      m.setColorAt(i,tmpColor);}
  });
  if(m.instanceColor)m.instanceColor.needsUpdate=true;
  m.castShadow=!!shadow;m.receiveShadow=true;scene.add(m);return m;
}
const barkMat=new THREE.MeshStandardMaterial({map:barkTex,color:0x9d8f7a,bumpMap:barkTex,bumpScale:0.7,roughness:0.96,envMapIntensity:0.15});
const fernMat=new THREE.MeshStandardMaterial({map:fernTex,color:0xb2bd94,alphaTest:0.52,side:THREE.DoubleSide,roughness:0.92,envMapIntensity:0.2,emissive:0x27331c,emissiveMap:fernTex,emissiveIntensity:0.16});
const cycadMat=new THREE.MeshStandardMaterial({map:cycadTex,color:0xbcc7a0,alphaTest:0.5,side:THREE.DoubleSide,roughness:0.9,envMapIntensity:0.2,emissive:0x232f1a,emissiveMap:cycadTex,emissiveIntensity:0.3});
const grassMat=new THREE.MeshStandardMaterial({map:grassTex,color:0xa8b57e,alphaTest:0.42,side:THREE.DoubleSide,roughness:0.95,envMapIntensity:0.15,emissive:0x2b381f,emissiveMap:grassTex,emissiveIntensity:0.17});
const reedMat=new THREE.MeshStandardMaterial({map:reedTex,color:0xaebc8c,alphaTest:0.5,side:THREE.DoubleSide,roughness:0.9,envMapIntensity:0.25,emissive:0x26331d,emissiveMap:reedTex,emissiveIntensity:0.3});
const canopyMat=new THREE.MeshStandardMaterial({map:leafTex,color:0x66754c,alphaTest:0.42,side:THREE.DoubleSide,roughness:0.95,envMapIntensity:0.18});
/* angin: goyang ujung vegetasi, fase dari posisi instance (ringan, satu uniform) */
const windUni={value:0};
function addWind(mat,amp){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uWindT=windUni;
    sh.vertexShader=('uniform float uWindT;\n'+sh.vertexShader).replace('#include <begin_vertex>',`#include <begin_vertex>
      {
        vec3 iPos=vec3(0.0);
        #ifdef USE_INSTANCING
          iPos=vec3(instanceMatrix[3][0],instanceMatrix[3][1],instanceMatrix[3][2]);
        #endif
        float swayW=clamp(transformed.y*0.5,0.0,1.0);
        float ph=uWindT*1.35+iPos.x*0.11+iPos.z*0.13;
        transformed.x+=(sin(ph)+sin(ph*2.17)*0.35)*${amp}*swayW;
        transformed.z+=cos(ph*0.83)*${amp}*0.6*swayW;
      }`);
  };
  mat.customProgramCacheKey=()=>'wind'+amp;
}
addWind(grassMat,'0.14');addWind(fernMat,'0.1');addWind(reedMat,'0.16');addWind(cycadMat,'0.06');
const treeAoMat=new THREE.MeshBasicMaterial({map:aoTex,transparent:true,fog:false,opacity:0.38,
  depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
const treeAoGeo=new THREE.PlaneGeometry(1,1);
function weldNormals(geo){ /* rata-rata normal di posisi sama: permukaan mulus tanpa tambah tris */
  geo.computeVertexNormals();
  const pos=geo.attributes.position,nor=geo.attributes.normal,map=new Map();
  for(let i=0;i<pos.count;i++){
    const k=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>v.toFixed(3)).join(',');
    if(!map.has(k))map.set(k,[0,0,0,[]]);
    const e=map.get(k);e[0]+=nor.getX(i);e[1]+=nor.getY(i);e[2]+=nor.getZ(i);e[3].push(i);
  }
  map.forEach(e=>{const l=Math.hypot(e[0],e[1],e[2])||1;
    e[3].forEach(i=>nor.setXYZ(i,e[0]/l,e[1]/l,e[2]/l));});
  nor.needsUpdate=true;return geo;
}
function crossGeo(w,h,n,taper){taper=taper??1;
  /* n bidang bersilang digabung manual */
  const posA=[],norA=[],uvA=[],idxA=[];
  for(let k=0;k<n;k++){
    const a=k/n*Math.PI,c=Math.cos(a),s=Math.sin(a),base=k*4;
    const corners=[[-w/2,0],[w/2,0],[w/2*taper,h],[-w/2*taper,h]];
    corners.forEach(([cx,cy])=>{
      posA.push(cx*c,cy,cx*s);norA.push(-s,0.35,c);
    });
    uvA.push(0,0,1,0,1,1,0,1);
    idxA.push(base,base+1,base+2,base,base+2,base+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(posA,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(norA,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvA,2));
  g.setIndex(idxA);return g;
}
{ /* pakis dekat sungai + teras rendah */
  const pts=scatter(2400,{minH:3.6,maxH:26,maxRiver:300});
  instanced(crossGeo(3.6,2.5,2,0.9),fernMat,pts,(x,z)=>{
    const s=rr(0.55,1.35);
    dummy.position.set(x,groundH(x,z)-0.1,z);
    dummy.rotation.set(rr(-0.07,0.07),rnd()*TAU,rr(-0.07,0.07));
    dummy.scale.set(s,s*rr(0.8,1.15),s);
  },false,true);
}
{ /* rumput liar di mana-mana dataran */
  const pts=scatter(6400,{minH:3.5,maxH:44});
  instanced(crossGeo(2.3,1.6,2,0.88),grassMat,pts,(x,z)=>{
    const s=rr(0.5,1.2);
    dummy.position.set(x,groundH(x,z)-0.08,z);
    dummy.rotation.set(rr(-0.09,0.09),rnd()*TAU,rr(-0.09,0.09));
    dummy.scale.set(s,s*rr(0.75,1.3),s);
  },false,true);
}
{ /* rumput+pakis koridor sungai: tanah dekat kamera tidak mati */
  const pts=[];let guard=60000;
  while(pts.length<4400&&guard-->0){
    const z=rr(-660,660),x=riverX(z)+rr(-190,190);
    if(zoneOK(x,z,{minH:3.4,maxH:40,minRiver:40}))pts.push([x,z]);
  }
  instanced(crossGeo(2.4,1.7,2,0.88),grassMat,pts,(x,z)=>{
    const sc=rr(0.55,1.35);
    dummy.position.set(x,groundH(x,z)-0.08,z);
    dummy.rotation.set(rr(-0.09,0.09),rnd()*TAU,rr(-0.09,0.09));
    dummy.scale.set(sc,sc*rr(0.8,1.35),sc);
  },false,true);
  instanced(crossGeo(3.2,2.2,2,0.9),fernMat,pts.filter((_,i)=>i%3===0),(x,z)=>{
    const sc=rr(0.6,1.5);
    dummy.position.set(x+rr(-4,4),groundH(x,z)-0.1,z+rr(-4,4));
    dummy.rotation.set(rr(-0.07,0.07),rnd()*TAU,rr(-0.07,0.07));
    dummy.scale.set(sc,sc,sc);
  },false,true);
}
{ /* batu kerikil + bongkah kecil: tanah dekat kamera bertekstur nyata */
  const pts=[];let guard=50000;
  while(pts.length<2400&&guard-->0){
    const z=rr(-660,660),x=riverX(z)+rr(-230,230);
    if(zoneOK(x,z,{minH:3.6,maxH:46,minRiver:48}))pts.push([x,z]);
  }
  const rockMat=new THREE.MeshStandardMaterial({color:0x6f6a5e,roughness:0.94,envMapIntensity:0.2,flatShading:true});
  instanced(new THREE.IcosahedronGeometry(0.42,0),rockMat,pts,(x,z)=>{
    const sc=rr(0.18,0.65);
    dummy.position.set(x,groundH(x,z)-0.06*sc,z);
    dummy.rotation.set(rnd()*TAU,rnd()*TAU,rnd()*TAU);
    dummy.scale.set(sc,sc*rr(0.4,0.7),sc*rr(0.7,1.2));
  },false,true);
}
{ /* alang-alang tepian air */
  const pts=[];
  let guard=26000;
  while(pts.length<1450&&guard-->0){
    const z=rr(-640,640),side=rnd()<0.5?-1:1;
    const x=riverX(z)+side*rr(40,58);
    if(Math.sin(x*0.045+2.0)*Math.sin(z*0.038-1.0)<-0.18)continue; /* rumpun, ada celah */
    if(zoneOK(x,z,{minH:2.7,maxH:9,minRiver:36}))pts.push([x,z]);
  }
  instanced(crossGeo(2.3,2.35,2,0.55),reedMat,pts,(x,z)=>{
    const s=rr(0.55,1.05);
    dummy.position.set(x,Math.max(groundH(x,z),WATER_Y-0.5)-0.15,z);
    dummy.rotation.set(rr(-0.09,0.09),rnd()*TAU,rr(-0.09,0.09));
    dummy.scale.set(s,s*rr(0.45,0.8),s);
  },false,true);
}
{ /* sikas teras: batang pendek + roset pelepah kaku */
  const pts=scatter(460,{minH:6,maxH:40,minRiver:70,trees:true});
  instanced(new THREE.CylinderGeometry(0.55,0.85,2.6,8),barkMat,pts,(x,z,i)=>{
    const s=0.8+((i*37)%10)/11;
    dummy.position.set(x,groundH(x,z)+1.15*s,z);
    dummy.rotation.set(rr(-0.1,0.1),rnd()*TAU,rr(-0.1,0.1));
    dummy.scale.set(s,s,s);
  },true);
  {const ao=instanced(treeAoGeo,treeAoMat,pts,(x,z,i)=>{
    const s=0.8+((i*37)%10)/11;
    dummy.position.set(x+1.2*s,groundH(x,z)+0.12,z-0.8*s);
    dummy.rotation.set(-Math.PI/2,0,0.57);dummy.scale.set(6.4*s,4.6*s,1);
  },false);ao.receiveShadow=false;ao.renderOrder=1;}
  instanced(crossGeo(6.4,3.4,3,0.85),cycadMat,pts,(x,z,i)=>{
    const s=0.8+((i*37)%10)/11;
    dummy.position.set(x,groundH(x,z)+2.3*s,z);
    dummy.rotation.set(0,rnd()*TAU,0);
    dummy.scale.set(s,s,s);
  },false,true);
}

/* ---------- arketipe pohon: geometri gabungan, siluet patah alami ---------- */
function mergeParts(parts){ /* parts: [geo, Matrix4, colorFn?] -> satu BufferGeometry */
  let total=0;const geos=parts.map(([geo,m])=>{
    const g=geo.index?geo.toNonIndexed():geo;
    g.applyMatrix4(m);total+=g.attributes.position.count;return g;});
  const pos=new Float32Array(total*3),nor=new Float32Array(total*3),
        uv=new Float32Array(total*2),col=new Float32Array(total*3);
  let o=0;
  parts.forEach((part,pi)=>{
    const g=geos[pi],cf=part[2];
    pos.set(g.attributes.position.array,o*3);
    nor.set(g.attributes.normal.array,o*3);
    if(g.attributes.uv)uv.set(g.attributes.uv.array,o*2);
    for(let i=0;i<g.attributes.position.count;i++){
      const c=cf?cf(g.attributes.position.getX(i),g.attributes.position.getY(i),
                     g.attributes.position.getZ(i),i):[1,1,1];
      col[(o+i)*3]=c[0];col[(o+i)*3+1]=c[1];col[(o+i)*3+2]=c[2];
    }
    o+=g.attributes.position.count;
  });
  const out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.BufferAttribute(pos,3));
  out.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  out.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  out.setAttribute('color',new THREE.BufferAttribute(col,3));
  return out;
}
const M4=(x,y,z,rx,ry,rz,sx,sy,sz)=>new THREE.Matrix4().compose(
  V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),
  V3(sx??1,sy??sx??1,sz??sx??1));
function limbGeo(x0,y0,z0,x1,y1,z1,r0,r1,seg){
  const dir=V3(x1-x0,y1-y0,z1-z0),len=dir.length();
  const geo=new THREE.CylinderGeometry(r1,r0,len,seg||7,1);
  const q=new THREE.Quaternion().setFromUnitVectors(V3(0,1,0),dir.clone().normalize());
  const m=new THREE.Matrix4().compose(V3((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),q,V3(1,1,1));
  return[geo,m];
}
function localRng(seed0){let sd=seed0;return()=>{sd=(sd*1103515245+12345)&0x7fffffff;return sd/0x7fffffff;};}
/* pohon daun lebar: batang bengkok bercabang + 13-17 rumpun kanopi tak beraturan */
function broadleafArchetype(seed0){
  const R=localRng(seed0),rq=(a,b)=>a+R()*(b-a);
  const wood=[],leaf=[],tips=[];
  const lean=rq(-1.6,1.6),leanZ=rq(-1.2,1.2);
  let px=0,pz=0;const trunkH=rq(8.5,11);
  const segs=3;
  for(let i=0;i<segs;i++){
    const t0=i/segs,t1=(i+1)/segs;
    const nx=lean*t1*t1+rq(-0.35,0.35),nz=leanZ*t1*t1+rq(-0.3,0.3);
    wood.push(limbGeo(px,trunkH*t0-0.6,pz,nx,trunkH*t1,nz,
      lerp(1.55,0.62,t0),lerp(1.55,0.62,t1),8));
    px=nx;pz=nz;
  }
  /* akar banir */
  for(let i=0;i<5;i++){
    const a=i/5*TAU+rq(-0.3,0.3);
    wood.push(limbGeo(Math.cos(a)*0.4,1.5,Math.sin(a)*0.4,
      Math.cos(a)*rq(1.9,2.7),-0.7,Math.sin(a)*rq(1.9,2.7),0.34,0.1,5));
  }
  const nBr=6+Math.floor(R()*3);
  for(let i=0;i<nBr;i++){
    const a=i/nBr*TAU+rq(-0.45,0.45),up=rq(0.34,0.78),reach=rq(4.6,8.2);
    const sx=px*rq(0.55,0.95),sy=trunkH*rq(0.62,0.97),sz=pz*rq(0.55,0.95);
    const mx=sx+Math.cos(a)*reach*0.52,my=sy+reach*up*0.62,mz=sz+Math.sin(a)*reach*0.52;
    const ex=sx+Math.cos(a)*reach,ey=sy+reach*up+rq(-0.6,1.3),ez=sz+Math.sin(a)*reach;
    wood.push(limbGeo(sx,sy,sz,mx,my,mz,0.42,0.24,6));
    wood.push(limbGeo(mx,my,mz,ex,ey,ez,0.24,0.09,5));
    tips.push([ex,ey,ez,rq(2.6,4.1)]);
    if(R()<0.75)tips.push([mx+rq(-1.4,1.4),my+rq(0.4,1.8),mz+rq(-1.4,1.4),rq(2.2,3.4)]);
  }
  for(const[tx,ty,tz,tr]of[...tips])if(R()<0.85)
    tips.push([tx+rq(-tr,tr)*1.15,ty+rq(-1.1,1.7),tz+rq(-tr,tr)*1.15,tr*rq(0.4,0.62)]);
  tips.push([px,trunkH+rq(2.2,3.6),pz,rq(3.4,4.6)]);
  tips.push([px+rq(-2.4,2.4),trunkH+rq(0.8,2),pz+rq(-2.4,2.4),rq(2.8,4)]);
  for(const[tx,ty,tz,tr]of tips){
    const geo=new THREE.IcosahedronGeometry(tr,1);
    const bp=geo.attributes.position;
    const ph1=rq(0,9),ph2=rq(0,9);
    for(let i=0;i<bp.count;i++){
      const vx=bp.getX(i),vy=bp.getY(i),vz=bp.getZ(i);
      const j=1+Math.sin(vx*1.9+ph1)*0.38+Math.cos(vz*2.4+ph2)*0.3+Math.sin(vy*3.0+ph1)*0.22+Math.sin((vx+vz)*3.7+ph2)*0.1+Math.sin(vx*12.9+vy*78.2+vz*37.7)*0.07;
      bp.setXYZ(i,vx*j,vy*0.68*j,vz*j);
    }
    geo.computeVertexNormals();
    const warm=rq(0.76,1.24);
    leaf.push([geo,M4(tx,ty,tz,rq(-0.2,0.2),rq(0,TAU),rq(-0.2,0.2),rq(0.8,1.24),rq(0.7,1.06),rq(0.8,1.24)),(x,y,z)=>{
      const t=clamp((y-(ty-tr*0.7))/(tr*1.4),0,1); /* bawah gelap, atas kena matahari */
      const rad=clamp(Math.hypot(x-tx,(y-ty)*1.45,z-tz)/tr,0,1); /* inti AO, kulit luar terang */
      const sunSide=clamp(0.5+((x-tx)*-0.78+(z-tz)*0.52)/(tr*2.2),0,1);
      const v=(0.16+t*0.72+rad*0.42+sunSide*0.34)*warm;
      return[v*(0.92+t*0.24),v,v*(0.72+t*0.12)];
    }]);
  }
  return{wood:aoWood(mergeParts(wood),trunkH),leaf:weldNormals(mergeParts(leaf))};
}
/* konifer: batang + tingkat cabang kartu menjuntai + inti gelap ramping */
function coniferArchetype(seed0){
  const R=localRng(seed0),rq=(a,b)=>a+R()*(b-a);
  const wood=[],leaf=[];
  const H=rq(19,23);
  wood.push(limbGeo(0,-0.6,0,rq(-0.7,0.7),H*0.55,rq(-0.5,0.5),0.95,0.42,7));
  wood.push(limbGeo(0,H*0.5,0,rq(-0.5,0.5),H,0,0.42,0.1,6));
  const core=new THREE.ConeGeometry(1.25,H*0.66,9,1,true);
  leaf.push([core,M4(0,H*0.58,0,0,rq(0,TAU),0,1,1,1),(x,y)=>{const t=clamp((y-H*0.25)/(H*0.66),0,1);const v=0.22+t*0.4;return[v*0.94,v,v*0.8];}]);
  const tiers=11;
  for(let ti=0;ti<tiers;ti++){
    const t=ti/(tiers-1);
    const y=lerp(H*0.24,H*0.94,t);
    const reach=lerp(6.6,1.6,Math.pow(t,0.82))*rq(0.92,1.12);
    const n=7+Math.floor(R()*3);
    for(let i=0;i<n;i++){
      const a=i/n*TAU+rq(-0.24,0.24)+ti*0.42;
      const droop=rq(0.3,0.52)*(1-t*0.45);
      const len=reach*rq(0.85,1.18);
      /* kartu cabang: bidang radial miring turun, tekstur semprotan jarum */
      const geo=new THREE.PlaneGeometry(len,len*0.62,4,1);
      const bp=geo.attributes.position;
      for(let vi=0;vi<bp.count;vi++){
        const u=clamp((bp.getX(vi)/len)+0.5,0,1);
        bp.setY(vi,bp.getY(vi)-Math.pow(u,1.7)*len*droop*0.55); /* ujung menjuntai */
        bp.setZ(vi,Math.sin(u*Math.PI)*len*0.07);
      }
      geo.computeVertexNormals();
      const cx=Math.cos(a)*len*0.42,cz=Math.sin(a)*len*0.42;
      const warm=rq(0.85,1.12);
      leaf.push([geo,M4(cx,y,cz,0,-a,0,1,1,1),(x,yy,z)=>{
        const tt=clamp((yy-(y-len*0.42))/(len*0.58),0,1);
        const out=clamp(Math.hypot(x,z)/(len*0.95),0,1); /* pangkal AO gelap, ujung terang */
        const v=(0.25+tt*0.5+out*0.46)*warm;
        return[v*(0.93+tt*0.14),v,v*(0.76+tt*0.08)];
      }]);
      if(ti<tiers-2&&R()<0.6) /* cabang mati bawah: tongkat telanjang */
        wood.push(limbGeo(0,y-1.1,0,Math.cos(a+0.4)*reach*0.62,y-1.7,Math.sin(a+0.4)*reach*0.62,0.09,0.03,4));
    }
  }
  return{wood:aoWood(mergeParts(wood),H),leaf:weldNormals(mergeParts(leaf))};
}
const canopyMat2=new THREE.MeshStandardMaterial({map:leafTex,color:0xa9b98a,alphaTest:0.46,
  side:THREE.DoubleSide,roughness:0.95,envMapIntensity:0.2,vertexColors:true,
  emissive:0x1e2a16,emissiveMap:leafTex,emissiveIntensity:0.16});
const needleMat=new THREE.MeshStandardMaterial({map:needleTex,color:0xaebc8c,alphaTest:0.28,
  side:THREE.DoubleSide,roughness:0.95,envMapIntensity:0.18,vertexColors:true,
  emissive:0x1c2815,emissiveMap:needleTex,emissiveIntensity:0.13});
const barkMatVC=barkMat.clone();barkMatVC.vertexColors=true;
addWind(canopyMat2,'0.34');addWind(needleMat,'0.2');
function aoWood(geo,topY){const pos=geo.attributes.position,col=geo.attributes.color;
  for(let i=0;i<pos.count;i++){const t=clamp((pos.getY(i)+0.6)/topY,0,1);
    const v=0.42+Math.pow(t,0.6)*0.62;col.setXYZ(i,v,v*0.96,v*0.9);}
  col.needsUpdate=true;return geo;}
function plantArchetypes(pts,archs,leafMat,scaleFn,aoR){
  archs.forEach((arch,ai)=>{
    const sub=pts.filter((_,i)=>i%archs.length===ai);
    if(!sub.length)return;
    const place=(x,z,i)=>{
      const gi=i*archs.length+ai;
      const s=scaleFn(gi);
      dummy.position.set(x,groundH(x,z)-0.15,z);
      dummy.rotation.set(((gi*71)%10-5)*0.004,((gi*137)%628)/100,((gi*97)%10-5)*0.004);
      dummy.scale.set(s*(0.78+((gi*29)%10)/26),s*(0.86+((gi*53)%10)/30),s*(0.8+((gi*43)%10)/28));
    };
    instanced(arch.wood,barkMatVC,sub,place,true,true);
    instanced(arch.leaf,leafMat,sub,place,true,true);
    if(aoR){const ao=instanced(treeAoGeo,treeAoMat,sub,(x,z,i)=>{
      const gi=i*archs.length+ai,s=scaleFn(gi),r=aoR*s;
      /* elips memanjang menjauhi matahari: AO pangkal + bayangan panjang pohon jauh */
      dummy.position.set(x+r*0.3,groundH(x,z)+0.14,z-r*0.19);
      dummy.rotation.set(-Math.PI/2,0,0.57);
      dummy.scale.set(r*2.05,r*1.18,1);
    },false);ao.receiveShadow=false;ao.renderOrder=1;}
  });
}
{ /* konifer punggung: 3 arketipe cabang menjuntai */
  const pts=scatter(620,{minH:15,maxH:95,minRiver:110,trees:true});
  plantArchetypes(pts,[coniferArchetype(7101),coniferArchetype(7207),coniferArchetype(7331)],
    needleMat,i=>0.82+((i*37)%10)/11,7.5);
}
{ /* pohon daun lebar raksasa: 3 arketipe bercabang berumpun */
  const pts=scatter(240,{minH:5,maxH:34,minRiver:80,maxRiver:420,trees:true});
  plantArchetypes(pts,[broadleafArchetype(9101),broadleafArchetype(9209),broadleafArchetype(9337)],
    canopyMat2,i=>0.85+((i*41)%10)/9.5,10.5);
}
{ /* batu basalt bertekstur cliff */
  const rockGeo=new THREE.DodecahedronGeometry(1.7,0);
  const bp=rockGeo.attributes.position;
  for(let i=0;i<bp.count;i++){
    const j=1+Math.sin(i*14.3)*0.18;
    bp.setXYZ(i,bp.getX(i)*j,bp.getY(i)*j*0.8,bp.getZ(i)*j);
  }
  weldNormals(rockGeo);
  const rockMat=new THREE.MeshStandardMaterial({map:TEX.cliff,normalMap:TEX.cliffNor,color:0x6e655a,
    roughness:0.94,envMapIntensity:0.18});
  rockMat.normalScale.set(0.8,0.8);
  instanced(rockGeo,rockMat,scatter(420,{minH:2.6,maxH:120,minRiver:34}),(x,z)=>{
    const s=rr(0.4,2.2);
    dummy.position.set(x,groundH(x,z)+s*0.32,z);
    dummy.rotation.set(rnd()*TAU,rnd()*TAU,rnd()*TAU);
    dummy.scale.set(s,s*rr(0.55,0.95),s);
  },true);
  /* batu sungai setengah terendam */
  const wetRockMat=new THREE.MeshStandardMaterial({color:0x453f38,roughness:0.82,envMapIntensity:0.3});
  const wet=[];
  for(let i=0;i<46;i++){
    const z=rr(-620,620);
    wet.push([riverX(z)+rr(-38,38),z]);
  }
  instanced(rockGeo,wetRockMat,wet,(x,z)=>{
    const s=rr(0.3,0.78);
    dummy.position.set(x,WATER_Y-s*0.92,z);
    dummy.rotation.set(rnd()*TAU,rnd()*TAU,rnd()*TAU);
    dummy.scale.set(s,s*0.62,s);
  },false);
}

{ /* detail foreground cover: pakis/batu/jejak kaki raksasa di lumpur */
  const hx=riverX(330)-54,hz=330,pts=[];
  let guard=4000;
  while(pts.length<260&&guard-->0){
    const a=rnd()*TAU,d=rr(13,86);
    const x=hx+Math.cos(a)*d,z=hz+Math.sin(a)*d;
    if(riverDist(x,z)<40)continue;
    if(groundH(x,z)<3.2)continue;
    if(Math.hypot(x-(hx+7),z-(hz+32))<17)continue;
    pts.push([x,z]);
  }
  instanced(crossGeo(3.4,2.3,3,0.9),fernMat,pts,(x,z)=>{
    const sc=rr(0.7,1.7);
    dummy.position.set(x,groundH(x,z)-0.1,z);
    dummy.rotation.set(rr(-0.07,0.07),rnd()*TAU,rr(-0.07,0.07));
    dummy.scale.set(sc,sc*rr(0.8,1.1),sc);
  },false,true);
  const rockGeo2=new THREE.DodecahedronGeometry(1.5,0);
  weldNormals(rockGeo2);
  const rockMat2=new THREE.MeshStandardMaterial({map:TEX.cliff,normalMap:TEX.cliffNor,
    color:0x776c5e,roughness:0.82,envMapIntensity:0.3});
  instanced(rockGeo2,rockMat2,pts.slice(0,90),(x,z)=>{
    const sc=rr(0.3,1.05);
    dummy.position.set(x+rr(-4,4),groundH(x,z)+sc*0.3,z+rr(-4,4));
    dummy.rotation.set(rnd()*TAU,rnd()*TAU,rnd()*TAU);
    dummy.scale.set(sc,sc*0.7,sc);
  },true);
  /* jejak kaki menuju posisi hero: depresi gelap basah bergantian */
  const printMat=new THREE.MeshBasicMaterial({map:mistTex,color:0x241809,transparent:true,
    opacity:0.55,depthWrite:false});
  const heading=2.18;
  for(let i=0;i<9;i++){
    const back=6+i*7.5,side=(i%2?2.6:-2.6);
    const x=hx-Math.sin(heading)*back+Math.cos(heading)*side;
    const z=hz-Math.cos(heading)*back-Math.sin(heading)*side;
    const p=new THREE.Mesh(new THREE.PlaneGeometry(3.4,5.2),printMat);
    p.rotation.x=-Math.PI/2;p.rotation.z=-heading;
    p.position.set(x,groundH(x,z)+0.07,z);
    p.renderOrder=2;scene.add(p);
  }
}

{ /* tepian cover: alang-alang + batu basah memecah garis pantai lurus */
  const shore=[];
  for(let i=0;i<190;i++){
    const z=rr(210,430),side=rnd()<0.72?-1:1;
    const x=riverX(z)+side*rr(38,52);
    if(groundH(x,z)<1.2)continue;
    if(side<0&&z>292&&z<372)continue; /* jangan nutup kaki hero cover */
    shore.push([x,z]);
  }
  instanced(crossGeo(2.4,2.2,3),reedMat,shore,(x,z)=>{
    const sc=rr(0.45,0.95);
    dummy.position.set(x,Math.max(groundH(x,z),WATER_Y-0.4)-0.12,z);
    dummy.rotation.set(rr(-0.08,0.08),rnd()*TAU,rr(-0.08,0.08));
    dummy.scale.set(sc,sc*rr(0.7,1.15),sc);
  },false,true);
  const srock=new THREE.DodecahedronGeometry(1.6,0);weldNormals(srock);
  const srockMat=new THREE.MeshStandardMaterial({map:TEX.cliff,normalMap:TEX.cliffNor,
    color:0x5d554b,roughness:0.62,envMapIntensity:0.42});
  instanced(srock,srockMat,shore.filter((_,i)=>i%4===0),(x,z)=>{
    const sc=rr(0.35,1.15);
    dummy.position.set(x+rr(-3,3),Math.max(groundH(x,z),WATER_Y-0.7)+sc*0.22,z+rr(-3,3));
    dummy.rotation.set(rnd()*TAU,rnd()*TAU,rnd()*TAU);
    dummy.scale.set(sc,sc*0.62,sc);
  },true);
}

/* ---------- landmark ---------- */
const stoneMat=new THREE.MeshStandardMaterial({map:TEX.cliff,normalMap:TEX.cliffNor,
  color:0xb8b0a2,roughness:0.95,envMapIntensity:0.2});
stoneMat.normalScale.set(0.9,0.9);
const boneMat=new THREE.MeshStandardMaterial({color:0xd9cdb2,roughness:0.82,envMapIntensity:0.25});
const woodMat=new THREE.MeshStandardMaterial({map:barkTex,color:0x9a8a74,roughness:0.95,envMapIntensity:0.15});
function box(w,h,d,mat,x,y,z,ry){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  m.position.set(x,y,z);if(ry)m.rotation.y=ry;
  m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;
}
function cyl(rt,rb,h,mat,x,y,z,seg){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||10),mat);
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;
}
const flames=[];
{ /* Gerbang Basalt: pilar batu bertumpuk + palang kayu + obor amber */
  const gy=groundH(GATE.x,GATE.z);
  for(const s of[-1,1]){
    const px=GATE.x+s*16,pz=GATE.z;
    for(let i=0;i<6;i++){
      const w=7.4-i*0.55;
      const b=box(w,4.4,w*0.86,stoneMat,px+rr(-0.4,0.4),gy+2.1+i*4.25,pz+rr(-0.3,0.3),rr(-0.07,0.07));
      b.rotation.z=rr(-0.025,0.025);
    }
    box(5.6,1.6,5.2,stoneMat,px,gy+26.4,pz);
    cyl(0.2,0.3,5.6,woodMat,px-s*6.2,gy+2.8,pz+5.4,6);
    const fl=new THREE.Mesh(new THREE.ConeGeometry(0.95,3.0,8),
      new THREE.MeshStandardMaterial({color:0xffc783,emissive:0xff8a2a,emissiveIntensity:2.6,transparent:true,opacity:0.94}));
    fl.position.set(px-s*6.2,gy+7.0,pz+5.4);scene.add(fl);flames.push(fl);
    const pl=new THREE.PointLight(0xffa04e,650,64,1.9);
    pl.position.copy(fl.position);scene.add(pl);
  }
  const beam=box(44,3.1,3.9,woodMat,GATE.x,gy+24.2,GATE.z);
  beam.rotation.z=0.01;
  const signTex=canvasTex(512,128,(g,w,h)=>{
    g.fillStyle='#51443a';g.fillRect(0,0,w,h);
    g.strokeStyle='#2e241a';g.lineWidth=8;g.strokeRect(6,6,w-12,h-12);
    g.fillStyle='#ffc783';g.font='900 56px Georgia,serif';
    g.textAlign='center';g.textBaseline='middle';
    g.fillText('RIMBA PURBA',w/2,h/2+3);
  });
  signTex.wrapS=signTex.wrapT=THREE.ClampToEdgeWrapping;
  const sign=new THREE.Mesh(new THREE.BoxGeometry(16.5,4.1,0.5),
    new THREE.MeshStandardMaterial({map:signTex,roughness:0.92}));
  sign.position.set(GATE.x,gy+19.2,GATE.z+2.4);sign.castShadow=true;scene.add(sign);
  for(const s of[-1,1])cyl(0.09,0.09,3.2,boneMat,GATE.x+s*6.2,gy+22.6,GATE.z+2.4,5);
}
const smokePuffs=[];
{ /* kaldera jauh: lava redup + asap */
  const vy=groundH(VOLC.x,VOLC.z);
  const lava=new THREE.Mesh(new THREE.CircleGeometry(42,36),
    new THREE.MeshStandardMaterial({color:0xd84e12,emissive:0xb83a08,emissiveIntensity:1.7,roughness:0.5}));
  lava.rotation.x=-Math.PI/2;lava.position.set(VOLC.x,vy+3.4,VOLC.z);scene.add(lava);
  const pl=new THREE.PointLight(0xe05e1e,1800,300,1.7);
  pl.position.set(VOLC.x,vy+28,VOLC.z);scene.add(pl);
  for(let i=0;i<14;i++){
    const m=new THREE.SpriteMaterial({map:mistTex,color:0x6e6a63,transparent:true,opacity:0.5,depthWrite:false});
    const s=new THREE.Sprite(m);s.userData.t=rnd();
    s.position.set(VOLC.x,vy+22,VOLC.z);scene.add(s);smokePuffs.push(s);
  }
}
let fallsMat;
{ /* air terjun tebing timur */
  const fy=groundH(FALLS.x,FALLS.z);
  const fallsTex=canvasTex(128,256,(g,w,h)=>{
    g.fillStyle='rgba(196,222,216,0.82)';g.fillRect(0,0,w,h);
    for(let i=0;i<130;i++){
      g.strokeStyle=rnd()<0.5?'rgba(255,255,255,0.7)':'rgba(120,160,156,0.65)';
      g.lineWidth=rr(1.5,4);const x=rnd()*w;
      g.beginPath();g.moveTo(x,0);g.lineTo(x+rr(-6,6),h);g.stroke();
    }
  },1);
  fallsMat=new THREE.MeshStandardMaterial({map:fallsTex,color:0xaebbb2,transparent:true,opacity:0.27,roughness:0.3,side:THREE.DoubleSide});
  const falls=new THREE.Mesh(new THREE.PlaneGeometry(20,46,1,8),fallsMat);
  falls.position.set(FALLS.x-14,fy+7,FALLS.z+36);falls.rotation.y=0.55;falls.rotation.x=0.08;
  scene.add(falls);
}
{ /* jembatan tulang rusuk raksasa */
  const by=groundH(BONES.x,BONES.z);
  for(let i=0;i<7;i++){
    const rib=new THREE.Mesh(new THREE.TorusGeometry(14.5-i*0.45,0.95,8,22,Math.PI),boneMat);
    rib.position.set(BONES.x,by+0.3,BONES.z-34+i*11.5);
    rib.castShadow=true;rib.receiveShadow=true;scene.add(rib);
  }
  const spine=cyl(1.05,1.05,80,boneMat,BONES.x,by+14.8,BONES.z,8);
  spine.rotation.x=Math.PI/2;
  const skull=new THREE.Mesh(new THREE.SphereGeometry(5.8,16,12),boneMat);
  skull.scale.set(1,0.8,1.55);skull.position.set(BONES.x,by+3.9,BONES.z+50);
  skull.castShadow=true;scene.add(skull);
  for(const s of[-1,1]){
    const eye=new THREE.Mesh(new THREE.SphereGeometry(1.55,10,8),
      new THREE.MeshStandardMaterial({color:0x2a2118,roughness:1}));
    eye.position.set(BONES.x+s*3.1,by+5.0,BONES.z+55);scene.add(eye);
  }
}
function makeNest(x,z,big){
  const y=groundH(x,z),g=new THREE.Group();g.position.set(x,y,z);
  const moundMat=new THREE.MeshStandardMaterial({map:TEX.mud,color:0x77644c,roughness:0.98,envMapIntensity:0.15});
  const mound=new THREE.Mesh(new THREE.CylinderGeometry(big?12.5:8.6,big?16.5:12,3.2,20),moundMat);
  mound.position.y=1.3;mound.receiveShadow=true;mound.castShadow=true;g.add(mound);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(big?11.8:8.2,1.6,8,26),
    new THREE.MeshStandardMaterial({map:barkTex,color:0x66543e,roughness:1,flatShading:true}));
  rim.rotation.x=Math.PI/2;rim.position.y=2.9;rim.castShadow=true;g.add(rim);
  const eggTex=canvasTex(256,256,(c,w,h)=>{
    c.fillStyle='#d3ba8f';c.fillRect(0,0,w,h);
    for(let i=0;i<460;i++){c.fillStyle=['#8f6535','#6f4e28','#b28a52','#5d6b3e'][i%4];
      c.globalAlpha=rr(0.45,0.9);c.beginPath();
      c.ellipse(rnd()*w,rnd()*h,rr(3,11),rr(2,7),rnd()*TAU,0,TAU);c.fill();}
  },2);
  const eggMat=new THREE.MeshStandardMaterial({map:eggTex,color:0xb7a17c,bumpMap:eggTex,bumpScale:0.35,roughness:0.68,envMapIntensity:0.3});
  const n=big?7:5;
  for(let i=0;i<n;i++){
    const a=i/n*TAU,egg=new THREE.Mesh(new THREE.SphereGeometry(rr(1.6,2.2),18,14),eggMat);
    egg.scale.y=1.32;
    egg.position.set(Math.cos(a)*(big?6.1:4.2),4.05,Math.sin(a)*(big?6.1:4.2));
    egg.rotation.z=rr(-0.2,0.2);egg.castShadow=true;g.add(egg);
    const eAo=new THREE.Mesh(new THREE.PlaneGeometry(4.4,4.4),
      new THREE.MeshBasicMaterial({map:aoTex,transparent:true,fog:false,opacity:0.38,depthWrite:false}));
    eAo.rotation.x=-Math.PI/2;
    eAo.position.set(egg.position.x,3.14,egg.position.z);eAo.renderOrder=2;g.add(eAo);
  }
  /* ranting sarang + alas gelap: telur menyatu tanah, bukan piring */
  const twigMat=new THREE.MeshStandardMaterial({map:barkTex,color:0x5d4c36,roughness:1,flatShading:true});
  const nestR=big?11.8:8.2;
  for(let i=0;i<22;i++){
    const a=i/22*TAU+Math.sin(i*7.3)*0.14;
    const twig=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.2,nestR*0.52,5),twigMat);
    twig.position.set(Math.cos(a)*nestR*0.92,3.15+Math.sin(i*5.1)*0.22,Math.sin(a)*nestR*0.92);
    twig.rotation.set(Math.PI/2+Math.sin(i*3.7)*0.16,0,-a+Math.PI/2+Math.cos(i*4.3)*0.2);
    twig.castShadow=true;g.add(twig);
  }
  const bed=new THREE.Mesh(new THREE.CircleGeometry(nestR*0.62,22),
    new THREE.MeshStandardMaterial({map:TEX.mud,color:0x6b563c,roughness:1}));
  bed.rotation.x=-Math.PI/2;bed.position.y=3.02;bed.receiveShadow=true;g.add(bed);
  scene.add(g);return g;
}
const LANDMARKS=[
  {name:'Basalt Gate',x:GATE.x,z:GATE.z},
  {name:'Mother Nest',x:NEST_A.x,z:NEST_A.z},
  {name:'Amber Shore',x:riverX(120)+86,z:120},
  {name:'Caldera Foot',x:VOLC.x+215,z:VOLC.z+165},
  {name:'Glass Falls',x:FALLS.x-58,z:FALLS.z+82},
  {name:'Bone Bridge',x:BONES.x,z:BONES.z+60},
  {name:'Cycad Terrace',x:250,z:-150},
  {name:'South Mouth',x:riverX(470)-95,z:470},
];
LANDMARKS.forEach((L,i)=>{if(i!==0)makeNest(L.x,L.z,i===1);});

/* ---------- pickup telur/DNA, beacon, ring bonus ---------- */
const pickups=[];
const pickupEggTex=(()=>{const R=localRng(90210);
  const t=canvasTex(256,256,(c,w,h)=>{c.fillStyle='#cdb083';c.fillRect(0,0,w,h);
    for(let i=0;i<520;i++){c.fillStyle=['#8f6535','#6f4e28','#b28a52','#5d6b3e'][i%4];
      c.globalAlpha=0.4+R()*0.5;c.beginPath();
      c.ellipse(R()*w,R()*h,2+R()*8,1.5+R()*5,R()*TAU,0,TAU);c.fill();}
    c.globalAlpha=1;},2);return t;})();
const eggGlowMat=new THREE.MeshStandardMaterial({map:pickupEggTex,color:0xc0a87e,bumpMap:pickupEggTex,bumpScale:0.3,emissive:0xcc8a34,emissiveIntensity:0.015,roughness:0.68,envMapIntensity:0.3});
const dnaMat=new THREE.MeshStandardMaterial({color:0x9fd8c4,emissive:0x2a9a7c,emissiveIntensity:0.85,roughness:0.35});
function makePickup(kind,x,z){
  const g=new THREE.Group();
  g.position.set(x,groundH(x,z),z);
  if(kind==='egg'){
    const egg=new THREE.Mesh(new THREE.SphereGeometry(1.05,20,16),eggGlowMat);
    egg.scale.y=1.32;egg.position.y=1.55;egg.castShadow=true;g.add(egg);
    const nest=new THREE.Mesh(new THREE.TorusGeometry(2.4,0.58,8,20),
      new THREE.MeshStandardMaterial({map:barkTex,color:0x5d4c36,roughness:1,flatShading:true}));
    nest.rotation.x=Math.PI/2;nest.scale.z=0.45;nest.position.y=0.4;nest.castShadow=true;g.add(nest);
  }else{
    const helix=new THREE.Group();helix.position.y=3.7;g.add(helix);
    for(let i=0;i<14;i++){
      const a=i/13*Math.PI*3.2,yy=-1.9+i/13*3.8;
      for(const s of[0,Math.PI]){
        const ball=new THREE.Mesh(new THREE.SphereGeometry(0.33,10,8),dnaMat);
        ball.position.set(Math.cos(a+s)*0.82,yy,Math.sin(a+s)*0.82);helix.add(ball);
      }
      if(i%2===0){
        const rung=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,1.65,6),dnaMat);
        rung.position.y=yy;rung.rotation.z=Math.PI/2;rung.rotation.y=-a;helix.add(rung);
      }
    }
    g.userData.helix=helix;
  }
  const eggAo=new THREE.Mesh(new THREE.PlaneGeometry(kind==='egg'?5.6:4.6,kind==='egg'?5.6:4.6),
    new THREE.MeshBasicMaterial({map:aoTex,transparent:true,fog:false,opacity:0.4,depthWrite:false}));
  eggAo.rotation.x=-Math.PI/2;eggAo.position.y=0.18;eggAo.renderOrder=2;g.add(eggAo);
  g.visible=G.started;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(3.3,0.16,8,32),
    new THREE.MeshBasicMaterial({color:kind==='egg'?0xffc783:0x9fe8cc,transparent:true,opacity:0.38}));
  ring.rotation.x=Math.PI/2;ring.position.y=0.22;g.add(ring);
  g.userData.ring=ring;
  scene.add(g);
  const p={kind,g,x,z,taken:false,phase:rnd()*TAU};
  pickups.push(p);return p;
}
const beacon=new THREE.Group();
{
  const ring=new THREE.Mesh(new THREE.TorusGeometry(10.5,0.36,10,44),
    new THREE.MeshBasicMaterial({color:0xffc783,transparent:true,opacity:0.65}));
  ring.rotation.x=Math.PI/2;ring.position.y=0.75;beacon.add(ring);
  beacon.userData.ring=ring;
  beacon.visible=false;
  scene.add(beacon);
}
const bonusRings=[];
function spawnBonusRings(from,to){
  bonusRings.forEach(r=>scene.remove(r.g));bonusRings.length=0;
  for(let i=1;i<=4;i++){
    const t=i/5,x=lerp(from.x,to.x,t)+rr(-24,24),z=lerp(from.z,to.z,t)+rr(-24,24);
    const g=new THREE.Group();g.position.set(x,groundH(x,z),z);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(6.2,0.4,10,36),
      new THREE.MeshStandardMaterial({color:0x9fd8c4,emissive:0x2a9a7c,emissiveIntensity:1.4,roughness:0.3}));
    ring.position.y=7.2;g.add(ring);
    g.lookAt(to.x,groundH(x,z),to.z);
    g.visible=G.started;
    scene.add(g);
    bonusRings.push({g,ring,x,z,hit:false});
  }
}

/* ---------- loft: penampang elips sepanjang spine (anti-blob, anti-manik) ---------- */
function loft(sections,opts){
  opts=opts||{};
  const radial=opts.radial||22;
  const posA=[],norA=[],uvA=[],colA=[],idxA=[];
  const pts=sections.map(s=>V3(s.p[0],s.p[1],s.p[2]));
  let cum=0;const cumArr=[0];
  for(let i=1;i<pts.length;i++){cum+=pts[i].distanceTo(pts[i-1]);cumArr.push(cum);}
  const dorsal=opts.dorsal||[0.86,0.82,0.74];
  const flank=opts.flank||[1.0,0.98,0.92];
  const belly=opts.belly||[1.28,1.2,1.02];
  sections.forEach((s,i)=>{
    const prev=pts[Math.max(0,i-1)],next=pts[Math.min(pts.length-1,i+1)];
    const tan=next.clone().sub(prev).normalize();
    const ref=Math.abs(tan.y)>0.86?V3(0,0,1):V3(0,1,0);
    const side=new THREE.Vector3().crossVectors(ref,tan).normalize();
    const up=new THREE.Vector3().crossVectors(tan,side).normalize();
    const e=s.exp??opts.exp??1;
    const topS=s.top??opts.top??1, botS=s.bot??opts.bot??1;
    for(let k=0;k<=radial;k++){
      const a=k/radial*TAU,cx=Math.cos(a),sy=Math.sin(a);
      let sx=Math.sign(cx)*Math.pow(Math.abs(cx),e);
      let sy2=Math.sign(sy)*Math.pow(Math.abs(sy),e);
      sy2*=sy2>0?topS:botS;
      const v=pts[i].clone()
        .addScaledVector(side,sx*s.rx)
        .addScaledVector(up,sy2*s.ry);
      posA.push(v.x,v.y,v.z);
      uvA.push(k/radial*2,cumArr[i]*(opts.uvScale||0.16));
      const t=(sy+1)/2;
      let c;
      if(t<0.5)c=[lerp(belly[0],flank[0],t*2),lerp(belly[1],flank[1],t*2),lerp(belly[2],flank[2],t*2)];
      else c=[lerp(flank[0],dorsal[0],(t-0.5)*2),lerp(flank[1],dorsal[1],(t-0.5)*2),lerp(flank[2],dorsal[2],(t-0.5)*2)];
      if(sy>0.62&&Math.abs(cx)<0.34){const d=1-(sy-0.62)*0.55;c=[c[0]*d,c[1]*d,c[2]*d];}
      colA.push(c[0],c[1],c[2]);
    }
  });
  for(let i=0;i<sections.length-1;i++){
    for(let k=0;k<radial;k++){
      const a=i*(radial+1)+k,b=a+radial+1;
      idxA.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(posA,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvA,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colA,3));
  g.setIndex(idxA);g.computeVertexNormals();
  const m=new THREE.Mesh(g,opts.mat);
  m.castShadow=true;m.receiveShadow=true;
  return m;
}
function ellip(mat,rx,ry,rz,x,y,z,parent){
  const geo=new THREE.SphereGeometry(1,24,18);
  if(mat.vertexColors){
    const n=geo.attributes.position.count,col=new Float32Array(n*3).fill(1);
    geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  }
  const m=new THREE.Mesh(geo,mat);
  m.scale.set(rx,ry,rz);m.position.set(x,y,z);
  m.castShadow=true;m.receiveShadow=true;
  (parent||scene).add(m);return m;
}
const toothMat=new THREE.MeshStandardMaterial({color:0xae9c76,roughness:0.45,envMapIntensity:0.4});
const clawMat=new THREE.MeshStandardMaterial({color:0x38302a,roughness:0.45,envMapIntensity:0.4});
const eyeDarkMat=new THREE.MeshStandardMaterial({color:0x140e08,roughness:0.1,envMapIntensity:1.4});
const irisMat=new THREE.MeshStandardMaterial({color:0x54350f,roughness:0.3,envMapIntensity:0.9});
function bentCone(r,len,bend){
  const g=new THREE.ConeGeometry(r,len,9,4);
  g.translate(0,-len/2,0); /* pangkal di origin, ujung ke -y */
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=clamp(-p.getY(i)/len,0,1);
    p.setZ(i,p.getZ(i)-bend*t*t);
  }
  g.computeVertexNormals();return g;
}
function skinMat(palette,cell,rough){
  const t=skinTextures(palette.base,palette.dark,palette.light,cell);
  return new THREE.MeshStandardMaterial(Object.assign(t,{
    roughness:rough??0.74,vertexColors:true,envMapIntensity:0.38}));
}
function plainSkinMat(palette,cell,rough){
  const t=skinTextures(palette.base,palette.dark,palette.light,cell);
  return new THREE.MeshStandardMaterial(Object.assign(t,{
    roughness:rough??0.78,envMapIntensity:0.35}));
}

/* T-REX: ekor separuh panjang pangkal tebal, dada dalam, leher kurva,
   tengkorak baji, rahang engsel belakang mata, ruang negatif bawah perut. */
function makeTrex(palette,scale,armMul){
  armMul=armMul||1;
  const skin=skinMat(palette,4.5,0.72);
  const headSkin=skinMat(palette,9,0.68);
  const darkMat=new THREE.MeshStandardMaterial({color:new THREE.Color(palette.dark),roughness:0.85,envMapIntensity:0.3});
  const root=new THREE.Group();
  const body=new THREE.Group();root.add(body);
  const spine=[
    {p:[0,4.75,-11.6],rx:0.05,ry:0.05},
    {p:[0,4.7,-10.4],rx:0.24,ry:0.27},
    {p:[0,4.75,-8.8],rx:0.48,ry:0.55},
    {p:[0,4.95,-7.0],rx:0.78,ry:0.9},
    {p:[0,5.2,-5.2],rx:1.12,ry:1.28},
    {p:[0,5.45,-3.6],rx:1.64,ry:1.8,bot:0.98},
    {p:[0,5.62,-2.0],rx:1.94,ry:2.04,bot:1.04},
    {p:[0,5.72,-0.2],rx:2.04,ry:2.18,bot:1.08},
    {p:[0,5.92,1.5],rx:1.92,ry:2.36,bot:1.16},
    {p:[0,6.2,3.0],rx:1.66,ry:2.08,bot:1.12},
    {p:[0,6.58,4.15],rx:1.3,ry:1.52,bot:1.04},
    {p:[0,7.08,5.0],rx:0.96,ry:1.18},
    {p:[0,7.55,5.62],rx:0.8,ry:0.98},
    {p:[0,7.84,6.05],rx:0.64,ry:0.82},
  ];
  body.add(loft(spine,{mat:skin,radial:26,exp:0.92,top:0.94,bot:1.06}));
  /* osteoderm punggung rendah, bukan duri mainan */
  spine.slice(3,12).forEach((s,i)=>{
    if(i%1)return;
    const b=ellip(darkMat,0.2,0.1,0.4,0,s.p[1]+s.ry*0.94-0.14,s.p[2],body);
    b.rotation.x=0.25;
  });
  /* kepala baji */
  const head=new THREE.Group();head.position.set(0,7.88,5.55);head.scale.setScalar(1.22);body.add(head);
  const skull=[
    {p:[0,0.02,-1.55],rx:0.32,ry:0.48},
    {p:[0,0.1,-0.95],rx:0.68,ry:0.88},
    {p:[0,0.16,-0.25],rx:0.86,ry:1.06},
    {p:[0,0.17,0.5],rx:0.86,ry:1.02},
    {p:[0,0.1,1.3],rx:0.68,ry:0.84},
    {p:[0,0.0,2.15],rx:0.54,ry:0.66},
    {p:[0,-0.08,2.95],rx:0.42,ry:0.52},
    {p:[0,-0.14,3.65],rx:0.31,ry:0.4},
    {p:[0,-0.18,4.18],rx:0.19,ry:0.27},
    {p:[0,-0.2,4.45],rx:0.05,ry:0.08},
  ];
  head.add(loft(skull,{mat:headSkin,radial:24,exp:0.76,top:0.72,bot:0.98,
    dorsal:[0.8,0.76,0.68],belly:[1.12,1.06,0.92]}));
  const halfW=z=>{ /* lebar tengkorak approx utk gigi/bibir */
    const t=clamp((z+0.25)/4.4,0,1);
    return lerp(0.84,0.19,Math.pow(t,0.85));
  };
  const jawLineY=z=>lerp(-0.8,-0.47,clamp((z+0.25)/4.4,0,1));
  for(const s of[-1,1]){
    /* alis menonjol + mata di bawahnya */
    const brow=ellip(headSkin,0.2,0.065,0.42,s*0.68,0.66,0.56,head);
    brow.rotation.set(0.1,s*0.16,s*-0.14);
    ellip(irisMat,0.108,0.108,0.108,s*0.76,0.47,0.64,head);
    ellip(eyeDarkMat,0.06,0.082,0.06,s*0.85,0.47,0.7,head);
    const hl=ellip(new THREE.MeshBasicMaterial({color:0xfff2d8}),0.02,0.02,0.02,s*0.89,0.54,0.75,head);
    hl.castShadow=false;
    ellip(eyeDarkMat,0.055,0.045,0.13,s*0.15,0.17,3.82,head); /* lubang hidung */
    const cheek=ellip(headSkin,0.12,0.42,0.92,s*0.72,-0.32,-0.2,head);
    cheek.rotation.x=0.2;
    /* bibir menutupi pangkal gigi */
    const lipPts=[];
    for(let i=0;i<=8;i++){
      const z=-0.1+i*0.52;
      lipPts.push({p:[s*(halfW(z)-0.04),jawLineY(z)+0.05,z],rx:0.12,ry:0.145});
    }
    head.add(loft(lipPts,{mat:headSkin,radial:10}));
  }
  /* gigi atas kerucut melengkung, panjang bervariasi */
  for(let i=0;i<15;i++){
    const z=0.1+i*0.26;
    const len=(0.13+Math.sin(i/14*Math.PI)*0.16)*(i%4===2?0.45:1);
    for(const s of[-1,1]){
      const t=new THREE.Mesh(bentCone(0.088,len,0.14),toothMat);
      t.position.set(s*(halfW(z)-0.09),jawLineY(z)+0.03,z);
      t.rotation.z=s*0.07;t.castShadow=true;head.add(t);
    }
  }
  /* rahang bawah: mesh terpisah, engsel di belakang mata */
  const jaw=new THREE.Group();jaw.position.set(0,-0.74,-0.42);head.add(jaw);
  jaw.add(loft([
    {p:[0,0.08,-0.8],rx:0.28,ry:0.36},
    {p:[0,-0.04,-0.1],rx:0.6,ry:0.58},
    {p:[0,-0.14,0.85],rx:0.62,ry:0.52},
    {p:[0,-0.18,1.95],rx:0.5,ry:0.42},
    {p:[0,-0.16,3.05],rx:0.38,ry:0.33},
    {p:[0,-0.11,3.95],rx:0.26,ry:0.25},
    {p:[0,-0.07,4.5],rx:0.13,ry:0.15},
    {p:[0,-0.05,4.72],rx:0.04,ry:0.05},
  ],{mat:headSkin,radial:20,exp:0.82,top:0.7,bot:1.14,
     dorsal:[0.94,0.9,0.82],belly:[1.3,1.22,1.04]}));
  const tongue=ellip(new THREE.MeshStandardMaterial({color:0x9a4a4e,roughness:0.42,envMapIntensity:0.6}),
    0.36,0.13,1.85,0,0.08,2.25,jaw);
  tongue.castShadow=false;
  for(let i=0;i<12;i++){
    const z=0.7+i*0.3,len=0.13+Math.sin(i/11*Math.PI)*0.13;
    for(const s of[-1,1]){
      const t=new THREE.Mesh(bentCone(0.072,len,0.09),toothMat);
      t.position.set(s*(0.5-i*0.024),0.09,z);
      t.rotation.x=Math.PI;t.castShadow=true;jaw.add(t);
    }
  }
  /* lengan kecil dua jari */
  const arms=[];
  for(const s of[-1,1]){
    const arm=new THREE.Group();arm.position.set(s*1.44,5.5,3.25);body.add(arm);
    arm.add(loft([
      {p:[0,0.25,0],rx:0.34,ry:0.4},
      {p:[s*0.08,-0.55*armMul,0.22],rx:0.26,ry:0.3},
      {p:[s*0.1,-1.05*armMul,0.42],rx:0.19,ry:0.22},
    ],{mat:skin,radial:14}));
    const fore=new THREE.Group();fore.position.set(s*0.1,-1.05*armMul,0.42);arm.add(fore);
    fore.add(loft([
      {p:[0,0.12,0],rx:0.18,ry:0.2},
      {p:[0,-0.5*armMul,0.3],rx:0.13,ry:0.15},
      {p:[0,-0.82*armMul,0.52],rx:0.1,ry:0.11},
    ],{mat:skin,radial:12}));
    for(const f of[-0.13,0.13]){
      const claw=new THREE.Mesh(bentCone(0.085,0.52,0.2),clawMat);
      claw.position.set(f,-0.82*armMul,0.55);claw.rotation.x=0.7;
      claw.castShadow=true;fore.add(claw);
    }
    arms.push({arm,fore});
  }
  /* kaki: paha loft dalam, betis, telapak tiga jari */
  const legs=[];
  for(const s of[-1,1]){
    const hip=new THREE.Group();hip.position.set(s*1.34,5.4,-1.95);root.add(hip);
    hip.add(loft([
      {p:[0,0.9,0.05],rx:0.98,ry:1.38},
      {p:[0,-0.5,0.42],rx:1.06,ry:1.46},
      {p:[0,-1.65,0.72],rx:0.86,ry:1.1},
      {p:[0,-2.5,0.98],rx:0.56,ry:0.74},
    ],{mat:skin,radial:20,exp:1.0}));
    const shin=new THREE.Group();shin.position.set(0,-2.5,0.98);hip.add(shin);
    shin.add(loft([
      {p:[0,0.42,-0.18],rx:0.54,ry:0.72},
      {p:[0,-0.75,-0.52],rx:0.46,ry:0.6},
      {p:[0,-1.7,-0.74],rx:0.34,ry:0.42},
      {p:[0,-2.18,-0.8],rx:0.28,ry:0.34},
    ],{mat:skin,radial:18}));
    ellip(skin,0.35,0.6,0.5,0,-0.72,-0.66,shin); /* betis belakang */
    const foot=new THREE.Group();foot.position.set(0,-2.18,-0.8);shin.add(foot);
    ellip(skin,0.5,0.26,0.95,0,-0.5,0.34,foot);
    for(let tI=-1;tI<=1;tI++){
      const toeG=new THREE.Group();
      toeG.position.set(tI*0.5,-0.6,0.72);toeG.rotation.y=tI*0.34;foot.add(toeG);
      toeG.add(loft([
        {p:[0,0.08,-0.3],rx:0.3,ry:0.26},
        {p:[0,-0.02,0.45],rx:0.27,ry:0.23},
        {p:[0,-0.06,1.05],rx:0.21,ry:0.18},
      ],{mat:skin,radial:14,bot:0.72}));
      const claw=new THREE.Mesh(bentCone(0.12,0.56,0.2),clawMat);
      claw.position.set(0,-0.08,1.08);claw.rotation.x=Math.PI/2+0.82;
      claw.castShadow=true;toeG.add(claw);
    }
    legs.push({hip,shin,foot});
  }
  root.scale.setScalar(scale);
  return{root,body,head,jaw,legs,arms,kind:'trex'};
}
/* BRACHIO: bahu lebih tinggi dari pinggul, leher dari dada, kepala kecil */
function makeBrachio(palette,scale){
  const skin=skinMat(palette,5,0.76);
  const headSkin=skinMat(palette,8,0.72);
  const root=new THREE.Group();
  const body=new THREE.Group();root.add(body);
  body.add(loft([
    {p:[0,6.4,-13.2],rx:0.06,ry:0.06},
    {p:[0,6.35,-11.4],rx:0.34,ry:0.4},
    {p:[0,6.6,-9.2],rx:0.72,ry:0.85},
    {p:[0,7.05,-6.8],rx:1.3,ry:1.5},
    {p:[0,7.7,-4.6],rx:2.15,ry:2.4},
    {p:[0,8.15,-2.2],rx:2.85,ry:3.0},
    {p:[0,8.7,0.4],rx:3.05,ry:3.15},
    {p:[0,9.25,3.0],rx:2.95,ry:3.2},
    {p:[0,9.55,5.2],rx:2.45,ry:2.85},
    {p:[0,9.7,6.8],rx:1.8,ry:2.2},
  ],{mat:skin,radial:26,exp:0.94,top:0.96,bot:1.05}));
  const neck=new THREE.Group();neck.position.set(0,9.9,5.4);body.add(neck);
  neck.add(loft([
    {p:[0,-0.9,-0.9],rx:1.72,ry:1.95},
    {p:[0,0.9,0.15],rx:1.5,ry:1.68},
    {p:[0,2.9,1.05],rx:1.28,ry:1.44},
    {p:[0,4.9,1.95],rx:1.08,ry:1.22},
    {p:[0,6.7,2.95],rx:0.9,ry:1.02},
    {p:[0,8.2,4.05],rx:0.72,ry:0.82},
  ],{mat:skin,radial:22,exp:0.95}));
  const head=new THREE.Group();head.position.set(0,8.55,4.5);head.scale.setScalar(1.22);neck.add(head);
  head.add(loft([
    {p:[0,0.05,-0.85],rx:0.42,ry:0.52},
    {p:[0,0.14,-0.15],rx:0.6,ry:0.72},
    {p:[0,0.1,0.62],rx:0.55,ry:0.64},
    {p:[0,-0.02,1.32],rx:0.42,ry:0.48},
    {p:[0,-0.1,1.85],rx:0.16,ry:0.2},
  ],{mat:headSkin,radial:18,exp:0.9,top:0.85}));
  ellip(headSkin,0.42,0.52,0.62,0,0.72,-0.18,head); /* jambul hidung */
  for(const s of[-1,1]){
    ellip(irisMat,0.16,0.16,0.16,s*0.52,0.34,0.55,head);
    ellip(eyeDarkMat,0.09,0.11,0.09,s*0.64,0.34,0.64,head);
    ellip(eyeDarkMat,0.1,0.07,0.15,s*0.2,0.82,0.28,head);
  }
  const legs=[];
  const legDefs=[[-2.0,7.7,3.7,1.06],[2.0,7.7,3.7,1.06],[-2.2,7.25,-3.8,1.0],[2.2,7.25,-3.8,1.0]];
  legDefs.forEach(([fx,fy,fz,lm])=>{
    const hip=new THREE.Group();hip.position.set(fx,fy,fz);root.add(hip);
    hip.add(loft([
      {p:[0,0.9,0],rx:1.18,ry:1.45},
      {p:[0,-1.2*lm,0.08],rx:1.05,ry:1.25},
      {p:[0,-3.1*lm,0.12],rx:0.82,ry:0.95},
    ],{mat:skin,radial:20}));
    const shin=new THREE.Group();shin.position.set(0,-3.1*lm,0.12);hip.add(shin);
    shin.add(loft([
      {p:[0,0.5,0],rx:0.8,ry:0.9},
      {p:[0,-1.7*lm,-0.05],rx:0.68,ry:0.76},
      {p:[0,-3.35*lm,-0.02],rx:0.6,ry:0.66},
    ],{mat:skin,radial:18}));
    const foot=new THREE.Group();foot.position.set(0,-3.35*lm,-0.02);shin.add(foot);
    ellip(skin,0.86,0.42,1.02,0,-0.34,0.28,foot);
    for(let tI=-1;tI<=1;tI++){
      const claw=new THREE.Mesh(bentCone(0.17,0.72,0.22),clawMat);
      claw.position.set(tI*0.5,-0.42,1.18);claw.rotation.x=Math.PI/2+0.3;
      claw.castShadow=true;foot.add(claw);
    }
    legs.push({hip,shin,foot});
  });
  root.scale.setScalar(scale);
  return{root,body,neck,head,legs,kind:'brachio',jaw:null,arms:[]};
}
/* TRICERATOPS */
function makeTrike(palette,scale){
  const skin=skinMat(palette,5,0.78);
  const headSkin=skinMat(palette,8,0.74);
  const root=new THREE.Group();
  const body=new THREE.Group();root.add(body);
  body.add(loft([
    {p:[0,4.9,-8.6],rx:0.06,ry:0.06},
    {p:[0,4.95,-7.2],rx:0.42,ry:0.5},
    {p:[0,5.2,-5.4],rx:0.95,ry:1.1},
    {p:[0,5.6,-3.4],rx:1.9,ry:2.05},
    {p:[0,5.85,-0.8],rx:2.45,ry:2.5},
    {p:[0,6.0,1.9],rx:2.4,ry:2.45},
    {p:[0,6.05,4.0],rx:2.0,ry:2.1},
    {p:[0,5.9,5.5],rx:1.45,ry:1.55},
  ],{mat:skin,radial:24,exp:0.94,bot:1.06}));
  const head=new THREE.Group();head.position.set(0,5.75,5.9);body.add(head);
  const frill=new THREE.Mesh(new THREE.CircleGeometry(2.75,30),
    new THREE.MeshStandardMaterial(Object.assign(
      skinTextures(palette.base,palette.dark,palette.light,7),
      {roughness:0.8,side:THREE.DoubleSide,envMapIntensity:0.32})));
  frill.scale.set(1,1.12,1);frill.position.set(0,1.05,-0.85);
  frill.rotation.x=-0.22;frill.castShadow=true;head.add(frill);
  for(let i=0;i<14;i++){
    const a=i/14*TAU;
    ellip(headSkin,0.3,0.3,0.3,Math.cos(a)*2.72,1.05+Math.sin(a)*3.02,-0.98-Math.sin(a)*0.62,head);
  }
  head.add(loft([
    {p:[0,0.1,-0.7],rx:0.85,ry:0.95},
    {p:[0,0.02,0.5],rx:0.88,ry:0.92},
    {p:[0,-0.14,1.6],rx:0.64,ry:0.7},
    {p:[0,-0.3,2.5],rx:0.42,ry:0.48},
  ],{mat:headSkin,radial:20,exp:0.9,top:0.85}));
  const beakMat=new THREE.MeshStandardMaterial({color:0xc9b28a,roughness:0.58,envMapIntensity:0.35});
  const beak=new THREE.Mesh(bentCone(0.48,1.5,0.4),beakMat);
  beak.position.set(0,-0.34,2.45);beak.rotation.x=Math.PI/2+0.42;
  beak.castShadow=true;head.add(beak);
  const noseHorn=new THREE.Mesh(bentCone(0.27,1.75,0.34),boneMat);
  noseHorn.position.set(0,0.62,1.95);noseHorn.rotation.x=Math.PI+0.38;
  noseHorn.castShadow=true;head.add(noseHorn);
  for(const s of[-1,1]){
    const horn=new THREE.Mesh(bentCone(0.31,2.75,0.55),boneMat);
    horn.position.set(s*0.82,1.18,0.42);horn.rotation.x=Math.PI+0.72;horn.rotation.z=s*0.14;
    horn.castShadow=true;head.add(horn);
    ellip(irisMat,0.18,0.18,0.18,s*0.84,0.36,1.05,head);
    ellip(eyeDarkMat,0.1,0.13,0.1,s*0.97,0.36,1.15,head);
  }
  const legs=[];
  [[-1.75,4.35,3.1],[1.75,4.35,3.1],[-1.95,4.35,-3.1],[1.95,4.35,-3.1]].forEach(([fx,fy,fz])=>{
    const hip=new THREE.Group();hip.position.set(fx,fy,fz);root.add(hip);
    hip.add(loft([
      {p:[0,0.8,0],rx:0.95,ry:1.2},
      {p:[0,-1.15,0.06],rx:0.82,ry:0.98},
      {p:[0,-2.25,0.1],rx:0.6,ry:0.72},
    ],{mat:skin,radial:18}));
    const shin=new THREE.Group();shin.position.set(0,-2.25,0.1);hip.add(shin);
    shin.add(loft([
      {p:[0,0.4,0],rx:0.58,ry:0.66},
      {p:[0,-1.15,-0.04],rx:0.48,ry:0.54},
      {p:[0,-1.7,0],rx:0.44,ry:0.48},
    ],{mat:skin,radial:16}));
    const foot=new THREE.Group();foot.position.set(0,-1.7,0);shin.add(foot);
    ellip(skin,0.66,0.34,0.82,0,-0.16,0.24,foot);
    for(let tI=-1;tI<=1;tI++){
      const claw=new THREE.Mesh(bentCone(0.14,0.6,0.18),clawMat);
      claw.position.set(tI*0.4,-0.34,0.95);claw.rotation.x=Math.PI/2+0.3;
      claw.castShadow=true;foot.add(claw);
    }
    legs.push({hip,shin,foot});
  });
  root.scale.setScalar(scale);
  return{root,body,head,legs,kind:'trike',jaw:null,arms:[]};
}

/* PTEROSAURUS jauh: siluet sayap membran */
function makePtero(scale){
  const skin=plainSkinMat({base:'#6d5a48',dark:'#46382a',light:'#93806a'},6,0.85);
  const wingMat=new THREE.MeshStandardMaterial({color:0x7d6248,roughness:0.9,side:THREE.DoubleSide});
  const root=new THREE.Group();
  root.add(loft([
    {p:[0,0,-2.6],rx:0.05,ry:0.05},{p:[0,0,-1.2],rx:0.4,ry:0.44},
    {p:[0,0.08,0.6],rx:0.52,ry:0.56},{p:[0,0.3,1.9],rx:0.34,ry:0.38},
  ],{mat:skin,radial:14}));
  const head=new THREE.Group();head.position.set(0,0.42,2.2);root.add(head);
  head.add(loft([
    {p:[0,0,-0.5],rx:0.3,ry:0.34},{p:[0,0.02,0.35],rx:0.34,ry:0.36},
    {p:[0,-0.04,1.1],rx:0.2,ry:0.22},
  ],{mat:skin,radial:12}));
  const beak=new THREE.Mesh(bentCone(0.2,2.5,0.1),
    new THREE.MeshStandardMaterial({color:0xb08a4e,roughness:0.55}));
  beak.position.set(0,-0.02,1.0);beak.rotation.x=Math.PI/2;head.add(beak);
  const crest=new THREE.Mesh(bentCone(0.26,1.8,0.5),
    new THREE.MeshStandardMaterial({color:0x9a4a38,roughness:0.7}));
  crest.position.set(0,0.34,-0.35);crest.rotation.x=Math.PI-0.85;head.add(crest);
  for(const s of[-1,1])ellip(eyeDarkMat,0.11,0.11,0.11,s*0.3,0.14,0.5,head);
  const wings=[];
  for(const s of[-1,1]){
    const wing=new THREE.Group();wing.position.set(s*0.42,0.3,0.6);root.add(wing);
    const shape=new THREE.Shape();
    shape.moveTo(0,0);shape.lineTo(s*4.4,1.35);shape.lineTo(s*7.8,0.25);
    shape.lineTo(s*5.2,-1.2);shape.lineTo(s*2.1,-1.45);shape.lineTo(0,-1.05);shape.closePath();
    const wm=new THREE.Mesh(new THREE.ShapeGeometry(shape),wingMat);
    wm.rotation.x=-Math.PI/2;wm.castShadow=true;wing.add(wm);
    wings.push(wing);
  }
  root.scale.setScalar(scale);
  return{root,wings,head,kind:'ptero'};
}

/* ---------- aktor ---------- */
const PAL_HERO={base:'#756549',dark:'#4a3d29',light:'#a38f68'};
const PAL_RIVAL={base:'#5f4a3c',dark:'#3a2c22',light:'#86705c'};
const PAL_BRACHIO={base:'#868b76',dark:'#565c4c',light:'#b2b79e'};
const PAL_TRIKE={base:'#77694e',dark:'#4e4230',light:'#a08e6c'};
const PAL_RAPTOR={base:'#5c6b48',dark:'#39452c',light:'#85936a'};

const contactTex=canvasTex(256,256,(g,w,h)=>{
  g.clearRect(0,0,w,h);
  const gr=g.createRadialGradient(w/2,h/2,8,w/2,h/2,w/2);
  gr.addColorStop(0,'rgba(20,13,7,0.9)');gr.addColorStop(0.45,'rgba(20,13,7,0.55)');gr.addColorStop(0.75,'rgba(20,13,7,0.2)');
  gr.addColorStop(1,'rgba(24,17,10,0)');
  g.fillStyle=gr;g.fillRect(0,0,w,h);
});
contactTex.wrapS=contactTex.wrapT=THREE.ClampToEdgeWrapping;
const contactShadow=new THREE.Mesh(new THREE.PlaneGeometry(15,24),
  new THREE.MeshBasicMaterial({map:contactTex,transparent:true,fog:false,opacity:0.78,depthWrite:false}));
contactShadow.rotation.x=-Math.PI/2;contactShadow.renderOrder=2;scene.add(contactShadow);
const contactCore=new THREE.Mesh(new THREE.PlaneGeometry(5.6,9.6),
  new THREE.MeshBasicMaterial({map:contactTex,transparent:true,fog:false,opacity:0.82,depthWrite:false}));
contactCore.rotation.x=-Math.PI/2;contactCore.renderOrder=3;scene.add(contactCore);
const footBlobs=[];
for(let i=0;i<4;i++){
  const fb=new THREE.Mesh(new THREE.PlaneGeometry(4.1,6.0),
    new THREE.MeshBasicMaterial({map:contactTex,transparent:true,fog:false,opacity:0.88,depthWrite:false}));
  fb.rotation.x=-Math.PI/2;fb.renderOrder=4;scene.add(fb);footBlobs.push(fb);
}
/* ---------- dino HD eksternal CC0 (mint.gg, lihat LICENSE) ----------
   Mesh statis 19k tri PBR; hidupnya dari shader: kaki ayun bergantian
   (rotasi verteks kaki di sekitar pinggul), ekor goyang, kepala bob/raung,
   leher brachio merumput. Gagal muat -> fallback prosedural di atas. */
const HD_FILES={trex:'tyrannosaurus-rex',brachio:'brachiosaurus',trike:'triceratops',
  raptor:'velociraptor',stego:'stegosaurus'};
const HD_LEN={trex:19,brachio:25,trike:15,raptor:8.6,stego:14};
const HD_PARAM={ /* satuan lokal GLB: kepala +z, origin tengah bbox */
  trex:{hipY:0.02,legZ:0.02,legW:0.55,quad:0,eyeA:[0.215,0.56,0.7],eyeB:[-0.165,0.56,0.7],eyeR:0.034},
  raptor:{hipY:0.0,legZ:0.0,legW:0.5,quad:0,eyeA:[0.09,0.42,0.72],eyeB:[-0.09,0.42,0.72],eyeR:0.034},
  brachio:{hipY:-0.28,legZ:0.42,legW:0.5,quad:1,eyeA:[0.075,0.8,0.8],eyeB:[-0.075,0.8,0.8],eyeR:0.033},
  trike:{hipY:-0.18,legZ:0.42,legW:0.5,quad:1,eyeA:[0.14,0.3,0.62],eyeB:[-0.14,0.3,0.62],eyeR:0.034},
  stego:{hipY:-0.16,legZ:0.42,legW:0.5,quad:1,eyeA:[0.09,0.18,0.78],eyeB:[-0.09,0.18,0.78],eyeR:0.027},
};
/* normal map sisik reptil prosedural: sel cembung + celah, dari height canvas */
const scaleNormalTex=(()=>{
  const S=512,hc=document.createElement('canvas');hc.width=hc.height=S;
  const g=hc.getContext('2d');g.fillStyle='#3a3a3a';g.fillRect(0,0,S,S);
  const R=localRng(4242),rq=(a,b)=>a+R()*(b-a);
  for(let i=0;i<2600;i++){
    const x=R()*S,y=R()*S,r=rq(7,17);
    for(const ox of[-S,0,S])for(const oy of[-S,0,S]){
      const gr=g.createRadialGradient(x+ox-r*0.3,y+oy-r*0.3,1,x+ox,y+oy,r);
      gr.addColorStop(0,'#e8e8e8');gr.addColorStop(0.72,'#9a9a9a');gr.addColorStop(1,'#2e2e2e');
      g.fillStyle=gr;g.beginPath();
      g.ellipse(x+ox,y+oy,r,r*rq(0.72,0.95),R()*TAU,0,TAU);g.fill();
    }
  }
  const src=g.getImageData(0,0,S,S).data;
  const nc=document.createElement('canvas');nc.width=nc.height=S;
  const ng=nc.getContext('2d'),out=ng.createImageData(S,S);
  const H=(x,y)=>src[(((y+S)%S)*S+((x+S)%S))*4]/255;
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){
    const dx=(H(x-1,y)-H(x+1,y))*2.2,dy=(H(x,y+1)-H(x,y-1))*2.2;
    const inv=1/Math.hypot(dx,dy,1),o=(y*S+x)*4;
    out.data[o]=(dx*inv*0.5+0.5)*255;
    out.data[o+1]=(dy*inv*0.5+0.5)*255;
    out.data[o+2]=(inv*0.5+0.5)*255;out.data[o+3]=255;
  }
  ng.putImageData(out,0,0);
  const t=new THREE.CanvasTexture(nc);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3.1,3.1);t.anisotropy=8;
  return t;
})();
const hdScenes={};
try{
  const loader=new GLTFLoader();
  const loaded=await Promise.allSettled(Object.entries(HD_FILES).map(async([k,f])=>{
    const g=await loader.loadAsync('assets/'+f+'.glb');return[k,g.scene];
  }));
  for(const r of loaded)if(r.status==='fulfilled')hdScenes[r.value[0]]=r.value[1];
}catch(e){/* fallback prosedural */}
window.__hd=Object.keys(hdScenes);
function makeHD(kind,lenMul,tint){
  const src=hdScenes[kind];if(!src)return null;
  const prm=HD_PARAM[kind];
  const uni={uPhase:{value:0},uAmp:{value:0},uTime:{value:0},
    uRoar:{value:0},uGraze:{value:0},
    uHipY:{value:prm.hipY},uLegZ:{value:prm.legZ},uLegW:{value:prm.legW},
    uQuad:{value:prm.quad},
    uEyeA:{value:new THREE.Vector3(...prm.eyeA)},
    uEyeB:{value:new THREE.Vector3(...prm.eyeB)},
    uEyeR:{value:prm.eyeR}};
  const inner=src.clone(true);
  inner.traverse(m=>{
    if(!m.isMesh)return;
    m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;
    m.material=m.material.clone();
    if(tint)m.material.color.setRGB(tint[0],tint[1],tint[2]);
    /* GLB mint.gg metallicFactor=1: tanpa ini kulit jadi plastik gelap */
    m.material.metalness=0.0;m.material.roughnessMap=null;m.material.metalnessMap=null;
    m.material.envMapIntensity=0.34;m.material.roughness=0.9;
    m.material.normalMap=scaleNormalTex;
    if(m.material.normalScale)m.material.normalScale.set(0.38,0.38);
    m.material.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,uni);
      sh.vertexShader=('uniform float uPhase,uAmp,uTime,uRoar,uGraze,uHipY,uLegZ,uLegW,uQuad;\nvarying vec3 vLocal;varying vec3 vLNorm;\n'
        +sh.vertexShader).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vLocal=position;vLNorm=normal;
        {
          vec3 p=transformed;
          float side=p.x>0.0?0.0:3.14159;
          float legW=smoothstep(uHipY,uHipY-0.38,p.y);
          if(uQuad<0.5)legW*=smoothstep(uLegW,uLegW*0.35,abs(p.z-uLegZ));
          float off=side+(uQuad>0.5&&p.z<0.0?3.14159:0.0);
          float ang=sin(uPhase+off)*0.6*uAmp*legW;
          vec2 hip=vec2(uHipY,uQuad>0.5?sign(p.z)*uLegZ:uLegZ);
          vec2 q=p.yz-hip;float ca=cos(ang),sa=sin(ang);
          p.yz=hip+mat2(ca,-sa,sa,ca)*q;
          p.y+=max(0.0,cos(uPhase+off))*0.07*uAmp*legW;
          float tailW=smoothstep(-0.12,-0.92,p.z);
          p.x+=sin(uPhase*0.5+p.z*2.6)*0.055*tailW*(0.35+uAmp)*(1.0+uQuad*0.9);
          p.y+=sin(uPhase*0.5+p.z*2.2+1.3)*0.02*tailW*(0.4+uAmp);
          float headW=smoothstep(0.32,0.85,p.z);
          p.y+=sin(uPhase*2.0)*0.016*uAmp*headW;
          float ra=-uRoar*0.42*headW;
          vec2 hq=p.yz-vec2(0.28,0.34);float hc=cos(ra),hs=sin(ra);
          p.yz=vec2(0.28,0.34)+mat2(hc,-hs,hs,hc)*hq;
          float neckW=smoothstep(0.18,0.92,p.y);
          p.x+=sin(uTime*0.42)*0.028*neckW;
          p.z+=uGraze*0.3*neckW;p.y-=uGraze*0.34*neckW*neckW;
          p.x*=1.0+sin(uTime*1.55)*0.009*smoothstep(-0.25,0.4,p.y);
          transformed=p;
        }`);
      sh.fragmentShader=([
        'varying vec3 vLocal;varying vec3 vLNorm;uniform vec3 uEyeA,uEyeB;uniform float uEyeR;',
        'float skHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
        'float skNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);',
        ' return mix(mix(skHash(i),skHash(i+vec2(1,0)),f.x),',
        '            mix(skHash(i+vec2(0,1)),skHash(i+vec2(1,1)),f.x),f.y);}',
        'float skFbm(vec2 p){float v=0.0,a=0.55;',
        ' for(int i=0;i<4;i++){v+=a*skNoise(p);p=p*2.13+vec2(17.3,9.1);a*=0.5;}return v;}',
        /* voronoi: x=F1 y=F2 z=id sel */
        'vec3 skVoro(vec2 p){vec2 ip=floor(p),fp=fract(p);',
        ' float f1=8.0,f2=8.0,id=0.0;',
        ' for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){',
        '  vec2 g=vec2(float(i),float(j));',
        '  vec2 o=vec2(skHash(ip+g),skHash(ip+g+19.19));',
        '  vec2 r=g+o-fp;float d=dot(r,r);',
        '  if(d<f1){f2=f1;f1=d;id=skHash(ip+g+7.7);}else if(d<f2){f2=d;}}',
        ' return vec3(sqrt(f1),sqrt(f2),id);}',
        ''
      ].join('\n')+sh.fragmentShader)
        .replace('#include <map_fragment>',`#include <map_fragment>
        {
          float lum=dot(diffuseColor.rgb,vec3(0.299,0.587,0.114));
          /* gigi/cakar terang di kepala -> gading kusam, bukan deret putih */
          float tooth=smoothstep(0.26,0.44,lum)*smoothstep(0.5,0.72,vLocal.z);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.1,0.085,0.06),tooth*0.95);
          float mouth=smoothstep(0.48,0.7,vLocal.z)*smoothstep(0.12,-0.1,vLocal.y)*step(diffuseColor.b*1.25,diffuseColor.r);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.09,0.035,0.03),mouth*0.7);
          /* --- pola warna: pelana punggung, corak flank, perut krem --- */
          vec3 ln=normalize(vLNorm);
          float dorsal=smoothstep(0.12,0.62,ln.y)*smoothstep(-0.12,0.34,vLocal.y)+smoothstep(0.3,0.62,vLocal.y)*0.45;
          float flank=smoothstep(0.34,0.12,abs(vLocal.y))*smoothstep(0.1,0.3,abs(vLocal.x));
          float belly=smoothstep(-0.08,-0.55,vLocal.y);
          float warp=skFbm(vec2(vLocal.z*6.0,vLocal.y*6.0));
          /* pita melintang punggung/ekor terputus noise */
          float band=smoothstep(0.55,0.92,sin(vLocal.z*26.0+warp*7.0))*dorsal;
          float tailBand=smoothstep(0.45,0.9,sin(vLocal.z*34.0+warp*5.0))*smoothstep(-0.25,-0.7,vLocal.z);
          /* bercak flank besar tak beraturan */
          float spot=smoothstep(0.5,0.72,skFbm(vec2(vLocal.z*9.0+3.7,vLocal.y*9.0)))*flank;
          float spot2=smoothstep(0.62,0.82,skFbm(vec2(vLocal.z*17.0,vLocal.y*17.0+8.2)))*flank;
          diffuseColor.rgb*=mix(vec3(1.0),vec3(0.46,0.5,0.36),dorsal*0.8);
          diffuseColor.rgb*=1.0-band*0.34-tailBand*0.3;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.68,0.7,0.56),spot*0.3);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.24,1.16,0.98),spot2*0.26);
          diffuseColor.rgb*=mix(vec3(1.0),vec3(1.18,1.1,0.94),belly*0.5);
          /* tenggorokan + rahang bawah pucat, moncong + alis gelap */
          float throat=smoothstep(0.3,0.62,vLocal.z)*smoothstep(0.05,-0.3,vLocal.y);
          diffuseColor.rgb*=mix(vec3(1.0),vec3(1.2,1.12,0.96),throat*0.45);
          float brow=smoothstep(0.42,0.6,vLocal.z)*smoothstep(0.24,0.42,vLocal.y);
          diffuseColor.rgb*=1.0-brow*0.2;
          float snout=smoothstep(0.62,0.85,vLocal.z)*smoothstep(0.3,0.05,vLocal.y);
          diffuseColor.rgb*=mix(vec3(1.0),vec3(0.72,0.66,0.56),snout*0.55);
          /* mata: soket + iris amber + pupil + kilau, ikut deformasi kepala */
          {
            vec3 eA=vLocal-uEyeA,eB=vLocal-uEyeB;
            float dA=length(eA*vec3(1.0,1.0,1.2)),dB=length(eB*vec3(1.0,1.0,1.2));
            float dEye=min(dA,dB);
            vec3 eC=dA<dB?uEyeA:uEyeB;
            float socket=smoothstep(uEyeR*1.75,uEyeR*1.05,dEye);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.04,0.03,0.02),socket*0.68);
            float iris=smoothstep(uEyeR,uEyeR*0.7,dEye);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.13,0.07,0.02),iris*0.97);
            float pupil=smoothstep(uEyeR*0.58,uEyeR*0.34,dEye);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.01,0.008,0.006),pupil);
            vec3 hl=eC+vec3(sign(eC.x)*uEyeR*0.3,uEyeR*0.42,uEyeR*0.35);
            float glint=smoothstep(uEyeR*0.42,uEyeR*0.06,length(vLocal-hl));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.0,0.94,0.82),glint*0.35);
          }
          /* mottle fbm makro-mikro: pecah tanah liat */
          float mot=skFbm(vec2(vLocal.z*10.0,vLocal.y*10.0)+vLocal.x*6.0);
          float mot2=skFbm(vec2(vLocal.z*11.0,vLocal.y*11.0));
          diffuseColor.rgb*=0.84+mot*0.3;
          diffuseColor.rgb*=0.95+mot2*0.1;
          float speck=skNoise(vec2(vLocal.z*38.0,vLocal.y*38.0));
          diffuseColor.rgb*=0.99+speck*0.018;
          /* --- sisik voronoi dua skala, proyeksi flank + punggung --- */
          vec2 spF=vec2(vLocal.z*21.0,vLocal.y*21.0);
          vec2 spT=vec2(vLocal.z*21.0,vLocal.x*21.0);
          vec3 vF=skVoro(spF),vT=skVoro(spT);
          float topW=smoothstep(0.35,0.75,abs(ln.y));
          vec3 vor=mix(vF,vT,topW);
          float edge=smoothstep(0.1,0.02,vor.y-vor.x);
          float cellTint=0.92+vor.z*0.16;
          diffuseColor.rgb*=cellTint*(1.0-edge*0.2);
          /* lempeng besar punggung */
          vec3 plate=skVoro(vec2(vLocal.z*10.5,vLocal.x*10.5));
          float pEdge=smoothstep(0.14,0.03,plate.y-plate.x)*dorsal;
          diffuseColor.rgb*=(0.94+plate.z*0.12)*(1.0-pEdge*0.16);
          /* kerut lipatan: garis noise di leher/perut/kaki */
          float crease=smoothstep(0.72,0.92,skNoise(vec2(vLocal.z*14.0,vLocal.y*52.0)))
            *smoothstep(0.15,-0.45,vLocal.y);
          diffuseColor.rgb*=1.0-crease*0.2;
          /* kaki bawah berlumpur basah */
          float muddy=smoothstep(-0.4,-0.78,vLocal.y);
          float mudN=skFbm(vec2(vLocal.z*18.0,vLocal.x*18.0));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.13,0.1,0.07),muddy*(0.35+mudN*0.4));
          /* simpan tinggi kulit untuk bump di tahap normal */
          float skHgt=(1.0-edge)*0.35+(1.0-pEdge)*0.3+mot2*0.16;
          diffuseColor.a=skHgt; /* dititipkan, alpha tidak dipakai material opaque */
        }`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {
          /* bump prosedural dari tinggi sisik: gradien layar */
          float hgt=diffuseColor.a;
          vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);
          float h0=dFdx(hgt),h1=dFdy(hgt);
          vec3 r1=cross(q1,normal),r0=cross(normal,q0);
          float det=dot(q0,r1);
          vec3 grad=sign(det)*(h0*r1+h1*r0);
          normal=normalize(abs(det)*normal-0.024*grad);
          diffuseColor.a=1.0;
        }`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        {
          float dorsalR=smoothstep(0.02,0.5,vLocal.y);
          float bellyR=smoothstep(-0.08,-0.55,vLocal.y);
          float mudR=smoothstep(-0.4,-0.78,vLocal.y);
          roughnessFactor=clamp(roughnessFactor-dorsalR*0.16+bellyR*0.1-mudR*0.22
            +(skFbm(vec2(vLocal.z*13.0,vLocal.y*13.0))-0.5)*0.2,0.52,1.0);
          float dEyeR=min(length(vLocal-uEyeA),length(vLocal-uEyeB));
          roughnessFactor=mix(roughnessFactor,0.1,smoothstep(uEyeR*1.1,uEyeR*0.7,dEyeR));
        }`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        {
          float fres=pow(1.0-max(dot(normalize(normal),normalize(vViewPosition)),0.0),4.0);
          totalEmissiveRadiance+=vec3(1.0,0.56,0.28)*fres*0.12;
        }`);
    };
    m.material.customProgramCacheKey=()=>'hd-dino';
  });
  const box=new THREE.Box3().setFromObject(inner);
  const size=box.getSize(new THREE.Vector3());
  const ctr=box.getCenter(new THREE.Vector3());
  const s=(HD_LEN[kind]*(lenMul||1))/size.z;
  inner.scale.setScalar(s);
  inner.position.set(-ctr.x*s,-box.min.y*s,-ctr.z*s);
  const body=new THREE.Group();body.add(inner);
  const root=new THREE.Group();root.add(body);
  const dummy=new THREE.Group();
  return{root,body,head:dummy,jaw:dummy,neck:dummy,legs:[],arms:[],
    kind:kind==='stego'?'trike':kind,hd:true,uni};
}
const heroTrex=makeHD('trex',1,[0.45,0.41,0.3])||makeTrex(PAL_HERO,1.18);
const heroBrachio=makeHD('brachio',1,[0.075,0.145,0.07])||makeBrachio(PAL_BRACHIO,1.06);
heroBrachio.root.visible=false;
scene.add(heroTrex.root);scene.add(heroBrachio.root);

const npcs=[];
function addNPC(dino,x,z,mode,homeR,speed){
  dino.root.position.set(x,groundH(x,z),z);
  scene.add(dino.root);
  const npc={d:dino,x,z,heading:rnd()*TAU,mode,homeX:x,homeZ:z,homeR,speed,
    phase:rnd()*TAU,state:'graze',stateT:rr(2,6),vx:0,vz:0,grazeT:rnd()*TAU};
  npcs.push(npc);return npc;
}
/* kawanan brachio seberang sungai (juga latar cover) */
const herdBrachio=[
  addNPC(makeHD('brachio',1.08,[0.075,0.145,0.07])||makeBrachio(PAL_BRACHIO,1.14),riverX(255)+118,255,'graze',95,2.9),
  addNPC(makeHD('brachio',0.9,[0.09,0.16,0.085])||makeBrachio(PAL_BRACHIO,0.92),riverX(300)+150,305,'graze',90,2.7),
  addNPC(makeHD('brachio',0.52,[0.085,0.15,0.08])||makeBrachio(PAL_BRACHIO,0.58),riverX(275)+128,278,'follow',70,3.3),
  addNPC(makeHD('brachio',1.0,[0.07,0.13,0.065])||makeBrachio(PAL_BRACHIO,1.05),275,-165,'graze',110,2.9),
  addNPC(makeHD('brachio',0.78,[0.085,0.15,0.08])||makeBrachio(PAL_BRACHIO,0.8),320,-215,'graze',100,2.7),
];
addNPC(makeHD('trike',1.05,[0.38,0.32,0.24])||makeTrike(PAL_TRIKE,1.08),-185,-35,'graze',120,3.1);
addNPC(makeHD('trike',0.88,[0.32,0.27,0.21])||makeTrike(PAL_TRIKE,0.9),-235,30,'graze',110,3.0);
addNPC(makeHD('trike',0.52,[0.42,0.36,0.27])||makeTrike(PAL_TRIKE,0.56),-205,-8,'follow',80,3.5);
addNPC(makeHD('trike',0.98,[0.35,0.3,0.24])||makeTrike(PAL_TRIKE,1.0),LAKE.x-150,LAKE.z+95,'graze',100,3.0);
addNPC(makeHD('stego',1.0,[0.28,0.34,0.22])||makeTrike(PAL_TRIKE,1.0),-150,60,'graze',110,2.8);
addNPC(makeHD('stego',0.82,[0.33,0.38,0.25])||makeTrike(PAL_TRIKE,0.85),-105,95,'graze',100,2.8);
addNPC(makeHD('trex',0.94,[0.28,0.24,0.2])||makeTrex(PAL_RIVAL,1.0),-275,-230,'patrol',150,5.0);
const raptors=[];
for(let i=0;i<5;i++){
  const r=addNPC(makeHD('raptor',1,[0.3,0.4,0.22])||makeTrex(PAL_RAPTOR,0.4,1.7),-165+i*13,115+((i%2)*16-8),'pack',170,10.2);
  r.d.kind='raptor';
  raptors.push(r);
}
const npcBlobs=npcs.map(n=>{
  const sz=n.d.kind==='brachio'?[13,19]:n.d.kind==='raptor'?[4.4,7]:[8,12.5];
  const b=new THREE.Mesh(new THREE.PlaneGeometry(sz[0],sz[1]),
    new THREE.MeshBasicMaterial({map:contactTex,transparent:true,fog:false,opacity:0.58,depthWrite:false}));
  b.rotation.x=-Math.PI/2;b.renderOrder=2;scene.add(b);return b;
});
const pteros=[];
for(let i=0;i<7;i++){
  const p=makePtero(rr(0.9,1.45));
  scene.add(p.root);
  pteros.push({d:p,cx:rr(-320,360),cz:rr(-320,300),r:rr(95,245),h:rr(88,168),
    a:rnd()*TAU,speed:rr(0.05,0.1)*(rnd()<0.5?1:-1),flap:rnd()*TAU});
}

/* debu langkah lumpur */
const DUST_N=260;
const dustPos=new Float32Array(DUST_N*3);
const dustVel=new Float32Array(DUST_N*3);
const dustLife=new Float32Array(DUST_N);
for(let i=0;i<DUST_N;i++){dustPos[i*3+1]=-60;}
const dustGeo=new THREE.BufferGeometry();
dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPos,3));
const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({
  color:0x8a7a63,size:3.0,transparent:true,opacity:0.16,depthWrite:false,sizeAttenuation:true}));
dust.frustumCulled=false;scene.add(dust);
let dustIdx=0;
function spawnDust(x,y,z,spread,up){
  for(let n=0;n<7;n++){
    const i=dustIdx;dustIdx=(dustIdx+1)%DUST_N;
    dustPos[i*3]=x+rr(-spread,spread);dustPos[i*3+1]=y+rr(0,0.5);dustPos[i*3+2]=z+rr(-spread,spread);
    dustVel[i*3]=rr(-1.6,1.6);dustVel[i*3+1]=rr(up*0.5,up);dustVel[i*3+2]=rr(-1.6,1.6);
    dustLife[i]=rr(0.7,1.5);
  }
}
function updateDust(dt){
  for(let i=0;i<DUST_N;i++){
    if(dustLife[i]<=0)continue;
    dustLife[i]-=dt;
    if(dustLife[i]<=0){dustPos[i*3+1]=-60;continue;}
    dustPos[i*3]+=dustVel[i*3]*dt;
    dustPos[i*3+1]+=dustVel[i*3+1]*dt;
    dustPos[i*3+2]+=dustVel[i*3+2]*dt;
    dustVel[i*3+1]-=2.2*dt;
    dustVel[i*3]*=0.985;dustVel[i*3+2]*=0.985;
  }
  dustGeo.attributes.position.needsUpdate=true;
}

/* ---------- animasi prosedural ---------- */
function animateDino(d,phase,speedNorm,t,opts){
  opts=opts||{};
  const run=clamp(speedNorm,0,1.4);
  if(d.hd){
    d.uni.uPhase.value=phase;
    d.uni.uAmp.value=lerp(d.uni.uAmp.value,clamp(run,0,1.15),0.12);
    d.uni.uTime.value=t;
    d.uni.uRoar.value=lerp(d.uni.uRoar.value,opts.roar?1:0,0.14);
    d.uni.uGraze.value=lerp(d.uni.uGraze.value,opts.graze||0,0.05);
    d.body.position.y=Math.abs(Math.cos(phase))*0.34*run+Math.sin(t*1.55)*0.05;
    d.body.rotation.z=Math.sin(phase)*0.045*run;
    d.body.rotation.y=Math.sin(phase)*0.04*run+(opts.headYaw||0)*0.35;
    d.body.rotation.x=(opts.charge?0.07:0)+(opts.roar?-0.05:0)
      +Math.sin(phase*2)*0.012*run;
    return;
  }
  const sw=Math.sin(phase),sw2=Math.sin(phase+Math.PI);
  if(d.kind==='trex'||d.kind==='raptor'){
    const amp=0.58*run+0.015;
    d.legs[0].hip.rotation.x=sw*amp;
    d.legs[1].hip.rotation.x=sw2*amp;
    d.legs[0].shin.rotation.x=Math.max(0,-Math.cos(phase))*0.92*run+0.05;
    d.legs[1].shin.rotation.x=Math.max(0,Math.cos(phase))*0.92*run+0.05;
    d.legs[0].foot.rotation.x=-sw*amp*0.5-0.04;
    d.legs[1].foot.rotation.x=-sw2*amp*0.5-0.04;
    d.body.position.y=Math.abs(Math.cos(phase))*0.3*run+Math.sin(t*1.6)*0.045;
    d.body.rotation.z=sw*0.05*run;
    d.body.rotation.y=sw*0.045*run;
    d.body.rotation.x=(opts.charge?0.1:0)+(opts.roar?-0.07:0)+Math.sin(phase*2)*0.014*run;
    d.head.rotation.x=(opts.roar?-0.42:0.06)+Math.sin(phase*2+1.1)*0.04*run+Math.sin(t*0.85)*0.025;
    d.head.rotation.y=(opts.headYaw||0)+Math.sin(t*0.5)*0.08*(1-run*0.65);
    const jawOpen=opts.roar?0.72:(0.05+Math.max(0,Math.sin(t*0.65))*0.045+run*0.09);
    d.jaw.rotation.x=lerp(d.jaw.rotation.x,jawOpen,0.2);
    d.arms.forEach((a,i)=>{
      a.arm.rotation.x=0.18+Math.sin(phase+(i?Math.PI:0))*0.34*run;
      a.fore.rotation.x=-0.32+Math.sin(phase+(i?0:Math.PI))*0.26*run;
    });
  }else if(d.kind==='brachio'){
    const amp=0.36*run+0.012,order=[0,Math.PI,Math.PI,0.4];
    d.legs.forEach((leg,i)=>{
      const s=Math.sin(phase+order[i]);
      leg.hip.rotation.x=s*amp;
      leg.shin.rotation.x=Math.max(0,-Math.cos(phase+order[i]))*0.34*run+0.025;
      leg.foot.rotation.x=-s*amp*0.45;
    });
    d.body.position.y=Math.abs(Math.cos(phase))*0.18*run+Math.sin(t*1.1)*0.04;
    d.body.rotation.z=sw*0.028*run;
    const graze=opts.graze||0;
    d.neck.rotation.x=graze*0.52+Math.sin(phase)*0.016*run;
    d.neck.rotation.y=Math.sin(t*0.36)*0.07;
    d.head.rotation.x=-graze*0.34+Math.sin(t*0.7)*0.045;
    d.head.rotation.y=Math.sin(t*0.44)*0.1;
  }else if(d.kind==='trike'){
    const amp=0.4*run+0.012,order=[0,Math.PI,Math.PI,0.35];
    d.legs.forEach((leg,i)=>{
      const s=Math.sin(phase+order[i]);
      leg.hip.rotation.x=s*amp;
      leg.shin.rotation.x=Math.max(0,-Math.cos(phase+order[i]))*0.42*run+0.03;
      leg.foot.rotation.x=-s*amp*0.45;
    });
    d.body.position.y=Math.abs(Math.cos(phase))*0.13*run;
    d.body.rotation.z=sw*0.03*run;
    const graze=opts.graze||0;
    d.head.rotation.x=graze*0.55+Math.sin(phase*2)*0.025*run;
    d.head.rotation.y=Math.sin(t*0.55)*0.09*(1-run*0.5);
  }
}

/* ---------- audio synth ---------- */
let AC=null;
function audio(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)();}catch(e){}}return AC;}
function tone(f0,f1,dur,type,gain){
  const ac=audio();if(!ac)return;
  const o=ac.createOscillator(),g=ac.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f0,ac.currentTime);
  o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),ac.currentTime+dur);
  g.gain.setValueAtTime(gain||0.16,ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+dur);
  o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+dur);
}
function noiseBurst(dur,freq,gain){
  const ac=audio();if(!ac)return;
  const len=ac.sampleRate*dur,buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const src=ac.createBufferSource();src.buffer=buf;
  const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;
  const g=ac.createGain();g.gain.value=gain;
  src.connect(f).connect(g).connect(ac.destination);src.start();
}
const sfx={
  roar(){tone(84,40,1.2,'sawtooth',0.3);tone(126,54,1.05,'square',0.13);noiseBurst(1.05,400,0.2);},
  step(big){noiseBurst(0.17,big?175:290,big?0.16:0.07);},
  pickup(){tone(660,990,0.18,'sine',0.16);setTimeout(()=>tone(990,1320,0.22,'sine',0.14),90);},
  deliver(){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,f,0.34,'triangle',0.17),i*110));},
  ring(){tone(880,1560,0.3,'sine',0.15);},
  charge(){noiseBurst(0.5,680,0.14);tone(146,86,0.45,'sawtooth',0.12);},
};

/* ---------- state & misi antar ---------- */
const G={
  started:false,amber:240,done:0,leg:0,
  hero:'trex',x:riverX(330)-54,z:330,heading:2.35,speed:0,phase:0,
  stamina:100,roarT:0,chargeT:0,chargeCd:0,camYaw:1.15+Math.PI,camPitch:0.26,camDist:36,
  cargo:{egg:0,dna:0},ringsHit:0,shake:0,time:0,headYaw:0,
};
const LEGS=[
  {from:1,to:2},{from:2,to:6},{from:6,to:4},{from:4,to:5},
  {from:5,to:3},{from:3,to:7},{from:7,to:1},{from:1,to:5},
];
let quest=null;
function toast(big,small){
  $('tBig').textContent=big;$('tSmall').textContent=small||'';
  $('toast').classList.add('show');
  clearTimeout(toast._t);toast._t=setTimeout(()=>$('toast').classList.remove('show'),2600);
  $('status').textContent=big+' '+(small||'');
}
function updateWallet(){
  $('wAmt').textContent=fmtPts(G.amber);
  $('wSub').textContent=G.done+' deliveries · rings '+G.ringsHit+'/4';
}
function updateCargo(){
  $('pip0').textContent='EGGS '+G.cargo.egg+'/3';
  $('pip0').classList.toggle('got',G.cargo.egg>0);
  $('pip1').textContent='DNA '+G.cargo.dna+'/2';
  $('pip1').classList.toggle('got',G.cargo.dna>0);
}
function startLeg(idx){
  const leg=LEGS[idx%LEGS.length];
  const from=LANDMARKS[leg.from],to=LANDMARKS[leg.to];
  const dist=Math.hypot(to.x-from.x,to.z-from.z);
  quest={from,to,dist,pay:Math.round(260+dist*0.95)};
  G.cargo={egg:0,dna:0};G.ringsHit=0;
  pickups.forEach(p=>scene.remove(p.g));pickups.length=0;
  for(let i=0;i<3;i++){
    const a=i/3*TAU+0.5;
    makePickup('egg',from.x+Math.cos(a)*21,from.z+Math.sin(a)*21);
  }
  for(let i=0;i<2;i++){
    const t=0.3+i*0.38;
    makePickup('dna',lerp(from.x,to.x,t)+rr(-28,28),lerp(from.z,to.z,t)+rr(-28,28));
  }
  beacon.position.set(to.x,groundH(to.x,to.z),to.z);
  spawnBonusRings(from,to);
  $('qTitle').textContent='Deliver to '+to.name;
  $('qBody').textContent='3 eggs + 2 DNA, deliver to '+to.name+'.';
  $('qPay').textContent='Reward: '+fmtPts(quest.pay)+' · rings 0/4';
  updateCargo();updateWallet();
}
function questTarget(){
  if(!quest)return null;
  if(G.cargo.egg<3||G.cargo.dna<2){
    let best=null,bd=1e9;
    pickups.forEach(p=>{
      if(p.taken)return;
      if(p.kind==='egg'&&G.cargo.egg>=3)return;
      if(p.kind==='dna'&&G.cargo.dna>=2)return;
      const d=Math.hypot(p.x-G.x,p.z-G.z);
      if(d<bd){bd=d;best=p;}
    });
    return best;
  }
  return quest.to;
}
function tryInteract(){
  const t=questTarget();if(!t)return false;
  const d=Math.hypot(t.x-G.x,t.z-G.z);
  if(t.kind==='egg'||t.kind==='dna'){
    if(d<14&&!t.taken){
      t.taken=true;t.g.visible=false;
      G.cargo[t.kind]++;
      sfx.pickup();updateCargo();
      toast(t.kind==='egg'?'DNA egg collected':'DNA collected',
        'Cargo: '+G.cargo.egg+'/3 eggs · '+G.cargo.dna+'/2 DNA');
      if(G.cargo.egg>=3&&G.cargo.dna>=2)
        $('qBody').textContent='Cargo full. Run to '+quest.to.name+' and press E to deliver.';
      return true;
    }
  }else if(d<18){
    const bonus=G.ringsHit*75;
    const total=quest.pay+bonus;
    G.amber+=total;G.done++;G.leg++;
    sfx.deliver();
    toast('Delivered to '+quest.to.name,'+'+fmtPts(total)+(bonus?' (incl. ring bonus '+fmtPts(bonus)+')':''));
    startLeg(G.leg);
    return true;
  }
  return false;
}

/* ---------- input ---------- */
const keys={};
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='Space')e.preventDefault();
  if(!G.started&&(e.code==='Enter'||e.code==='Space'))startGame();
  else if(G.started){
    if(e.code==='Space')doRoar();
    if(e.code==='KeyF')doCharge();
    if(e.code==='KeyE')tryInteract();
    if(e.code==='Digit1')setHero('trex');
    if(e.code==='Digit2')setHero('brachio');
  }
});
addEventListener('keyup',e=>keys[e.code]=false);
let dragging=false,lastMX=0,lastMY=0;
addEventListener('mousedown',e=>{dragging=true;lastMX=e.clientX;lastMY=e.clientY;audio();});
addEventListener('mouseup',()=>dragging=false);
addEventListener('mousemove',e=>{
  if(!dragging)return;
  G.camYaw-=(e.clientX-lastMX)*0.0052;
  G.camPitch=clamp(G.camPitch+(e.clientY-lastMY)*0.004,0.05,1.05);
  lastMX=e.clientX;lastMY=e.clientY;
});
addEventListener('wheel',e=>{G.camDist=clamp(G.camDist+e.deltaY*0.03,19,60);});
addEventListener('touchstart',()=>{if(!G.started)startGame();audio();},{passive:true});
function setHero(kind){
  if(G.hero===kind)return;
  G.hero=kind;
  heroTrex.root.visible=kind==='trex';
  heroBrachio.root.visible=kind==='brachio';
  $('gHero').textContent=kind==='trex'?'T-REX':'BRACHIOSAURUS';
  toast(kind==='trex'?'You are the T-Rex':'You are the Brachiosaurus',
    kind==='trex'?'Fast — your roar scatters raptors':'A calm giant, every step shakes the ground');
  G.shake=Math.max(G.shake,0.32);sfx.step(true);
}
function doRoar(){
  if(G.roarT>0.4)return;
  G.roarT=1.25;G.shake=Math.max(G.shake,0.5);sfx.roar();
  raptors.forEach(r=>{
    if(Math.hypot(r.x-G.x,r.z-G.z)<155){r.state='flee';r.stateT=rr(3.5,5.5);}
  });
  pteros.forEach(p=>{p.h=Math.min(215,p.h+26);});
}
function doCharge(){
  if(G.chargeCd>0||G.hero!=='trex')return;
  G.chargeT=0.85;G.chargeCd=2.6;G.shake=Math.max(G.shake,0.28);sfx.charge();
}
function startGame(){
  if(G.started)return;
  G.started=true;audio();
  $('cover').style.display='none';
  pickups.forEach(p=>{if(!p.taken)p.g.visible=true;});
  bonusRings.forEach(r=>r.g.visible=true);
  beacon.visible=true;
  $('hud').classList.add('on');
  toast('You are the T-Rex','Collect DNA eggs, deliver them nest to nest');
}

/* ---------- update aktor ---------- */
function moveNPC(n,dt,t){
  n.stateT-=dt;
  const dxP=G.x-n.x,dzP=G.z-n.z,distP=Math.hypot(dxP,dzP);
  let wantSpeed=0,wantHeading=n.heading,graze=0;
  if(n.mode==='pack'){
    if(n.state==='flee'){
      wantHeading=Math.atan2(n.x-G.x,n.z-G.z);wantSpeed=n.speed*1.65;
      if(n.stateT<=0)n.state='stalk';
    }else if(G.started&&distP<195){
      const orbitA=Math.atan2(dzP,dxP)+Math.PI/2+Math.sin(t*0.7+n.phase)*0.5;
      const tx=G.x+Math.cos(orbitA)*46,tz=G.z+Math.sin(orbitA)*46;
      wantHeading=Math.atan2(tx-n.x,tz-n.z);
      wantSpeed=distP>72?n.speed*1.25:n.speed*0.72;
      if(distP<27&&G.speed<4){wantHeading=Math.atan2(dxP,dzP);wantSpeed=n.speed*0.5;}
    }else{
      if(n.stateT<=0){n.stateT=rr(3,7);n.heading+=rr(-1.2,1.2);}
      wantSpeed=n.speed*0.4;
    }
    if(G.chargeT>0&&distP<25){n.state='flee';n.stateT=4;G.shake=Math.max(G.shake,0.38);}
  }else if(n.mode==='patrol'){
    if(G.started&&distP<125&&G.roarT>0){n.state='flee';n.stateT=3;}
    if(n.state==='flee'){
      wantHeading=Math.atan2(n.x-G.x,n.z-G.z);wantSpeed=n.speed*1.5;
      if(n.stateT<=0)n.state='graze';
    }else{
      if(n.stateT<=0){n.stateT=rr(4,9);n.heading+=rr(-1.6,1.6);}
      wantSpeed=n.speed*(0.55+0.45*Math.sin(t*0.23+n.phase));
      if(Math.hypot(n.x-n.homeX,n.z-n.homeZ)>n.homeR)
        wantHeading=Math.atan2(n.homeX-n.x,n.homeZ-n.z);
    }
  }else{
    const anchor=n.mode==='follow'
      ?{x:n.homeX+Math.sin(t*0.05+n.phase)*38,z:n.homeZ+Math.cos(t*0.04+n.phase)*38}
      :{x:n.homeX,z:n.homeZ};
    if(n.stateT<=0){
      n.stateT=rr(4,10);
      n.state=n.state==='graze'?'walk':'graze';
      n.heading=rnd()*TAU;
    }
    if(n.state==='graze'){graze=0.55+0.45*Math.sin(t*0.5+n.grazeT);wantSpeed=0;}
    else{
      wantSpeed=n.speed;
      if(Math.hypot(n.x-anchor.x,n.z-anchor.z)>n.homeR)
        wantHeading=Math.atan2(anchor.x-n.x,anchor.z-n.z);
    }
    if(distP<36){wantHeading=Math.atan2(n.x-G.x,n.z-G.z);wantSpeed=n.speed*1.7;graze=0;}
  }
  let dh=wantHeading-n.heading;
  while(dh>Math.PI)dh-=TAU;while(dh<-Math.PI)dh+=TAU;
  n.heading+=clamp(dh,-1.9*dt,1.9*dt);
  const curSpeed=Math.hypot(n.vx,n.vz);
  const spd=lerp(curSpeed,wantSpeed,1-Math.exp(-dt*2.2));
  n.vx=Math.sin(n.heading)*spd;n.vz=Math.cos(n.heading)*spd;
  n.x+=n.vx*dt;n.z+=n.vz*dt;
  const dc=Math.hypot(n.x,n.z);
  if(dc>WORLD_R-50){n.x*=(WORLD_R-50)/dc;n.z*=(WORLD_R-50)/dc;n.heading+=Math.PI*0.8;}
  if(groundH(n.x,n.z)<1.7){n.heading+=Math.PI*0.9;n.x-=n.vx*dt*2;n.z-=n.vz*dt*2;}
  const stride=n.d.kind==='brachio'?7.6:n.d.kind==='trike'?5.0:n.d.kind==='raptor'?3.4:6.6;
  n.phase+=spd*dt/stride*Math.PI;
  n.d.root.position.set(n.x,groundH(n.x,n.z),n.z);
  n.d.root.rotation.y=n.heading;
  animateDino(n.d,n.phase,spd/11,t+n.phase,{graze});
}
function heroGroundY(){return groundH(G.x,G.z);}
function updateHero(dt,t){
  let ix=0,iz=0;
  if(keys.KeyW||keys.ArrowUp)iz+=1;
  if(keys.KeyS||keys.ArrowDown)iz-=1;
  if(keys.KeyA||keys.ArrowLeft)ix+=1;
  if(keys.KeyD||keys.ArrowRight)ix-=1;
  if(AUTO&&G.started){
    const tgt=questTarget();
    if(tgt){
      const want=Math.atan2(tgt.x-G.x,tgt.z-G.z);
      let dh=want-G.heading;
      while(dh>Math.PI)dh-=TAU;while(dh<-Math.PI)dh+=TAU;
      G.heading+=clamp(dh,-2.4*dt,2.4*dt);
      iz=1;keys.ShiftLeft=true;
      tryInteract();
      if(Math.hypot(tgt.x-G.x,tgt.z-G.z)<60&&G.roarT<=0)doRoar();
    }
  }
  const sprint=(keys.ShiftLeft||keys.ShiftRight)&&G.stamina>1&&iz>0;
  const baseMax=G.hero==='trex'?17.5:11.5;
  const maxSpd=(sprint?baseMax*1.62:baseMax)*(G.chargeT>0?1.85:1);
  if(sprint)G.stamina=Math.max(0,G.stamina-dt*17);
  else G.stamina=Math.min(100,G.stamina+dt*11);
  if(ix!==0&&iz===0)G.heading+=ix*dt*1.55;
  else if(ix!==0)G.heading+=ix*dt*1.05*(iz>0?1:-1);
  const accel=iz!==0?15:11;
  const target=iz>0?maxSpd:(iz<0?-maxSpd*0.34:0);
  G.speed+=clamp(target-G.speed,-accel*dt,accel*dt);
  if(Math.abs(G.speed)<0.05&&iz===0)G.speed=0;
  G.x+=Math.sin(G.heading)*G.speed*dt;
  G.z+=Math.cos(G.heading)*G.speed*dt;
  const dc=Math.hypot(G.x,G.z);
  if(dc>WORLD_R-24){G.x*=(WORLD_R-24)/dc;G.z*=(WORLD_R-24)/dc;}
  if(groundH(G.x,G.z)<0.9){ /* air dalam: dorong balik ke tepian */
    G.x-=Math.sin(G.heading)*G.speed*dt*1.7;
    G.z-=Math.cos(G.heading)*G.speed*dt*1.7;
    G.speed*=0.42;
  }
  const stride=G.hero==='trex'?8.8:9.6;
  const prevPhase=G.phase;
  G.phase+=Math.abs(G.speed)*dt/stride*Math.PI;
  if(Math.floor(prevPhase/Math.PI)!==Math.floor(G.phase/Math.PI)&&Math.abs(G.speed)>3){
    sfx.step(G.hero==='brachio'||Math.abs(G.speed)>20);
    const gy=heroGroundY();
    spawnDust(G.x,gy+0.4,G.z,G.hero==='brachio'?3.2:2.2,Math.abs(G.speed)>20?3.4:2.0);
    if(Math.abs(G.speed)>24)G.shake=Math.max(G.shake,0.11);
  }
  const hero=G.hero==='trex'?heroTrex:heroBrachio;
  hero.root.position.set(G.x,heroGroundY()-0.17,G.z);
  hero.root.rotation.y=G.heading;
  const slope=(groundH(G.x+Math.sin(G.heading)*9,G.z+Math.cos(G.heading)*9)
              -groundH(G.x-Math.sin(G.heading)*9,G.z-Math.cos(G.heading)*9))/18;
  hero.root.rotation.x=clamp(-Math.atan(slope)*0.5,-0.28,0.28);
  animateDino(hero,G.phase,Math.abs(G.speed)/17,t,
    {roar:G.roarT>0.25,charge:G.chargeT>0,graze:0,headYaw:G.headYaw});
  if(G.roarT>0)G.roarT-=dt;
  if(G.chargeT>0)G.chargeT-=dt;
  if(G.chargeCd>0)G.chargeCd-=dt;
  bonusRings.forEach(r=>{
    if(r.hit)return;
    r.ring.rotation.z+=dt*0.8;
    if(Math.hypot(r.x-G.x,r.z-G.z)<10.5){
      r.hit=true;G.ringsHit++;r.ring.material.color.set(0xffc783);
      r.ring.material.emissive.set(0xcc8a34);
      sfx.ring();toast('DNA ring '+G.ringsHit+'/4','Bonus +75 Amber on delivery');
      $('qPay').textContent='Reward: '+fmtPts(quest.pay)+' · rings '+G.ringsHit+'/4';
      updateWallet();
    }
  });
  pickups.forEach(p=>{
    if(!p.taken&&Math.hypot(p.x-G.x,p.z-G.z)<9)tryInteract();
  });
  /* prompt kontekstual */
  const tgt=questTarget();
  const pr=$('prompt');
  if(tgt){
    const d=Math.hypot(tgt.x-G.x,tgt.z-G.z);
    if((tgt.kind==='egg'||tgt.kind==='dna')&&d<20){
      pr.innerHTML='<b>E</b> COLLECT '+(tgt.kind==='egg'?'DNA EGG':'DNA');
      pr.classList.add('on');
    }else if(!tgt.kind&&d<26){
      pr.innerHTML='<b>E</b> DELIVER TO '+quest.to.name.toUpperCase();
      pr.classList.add('on');
    }else pr.classList.remove('on');
  }else pr.classList.remove('on');
}

/* ---------- HUD & minimap ---------- */
const mapCtx=$('map').getContext('2d');
function drawMinimap(){
  const S=104,c=S/2,sc=c/(WORLD_R+30);
  mapCtx.clearRect(0,0,S,S);
  const gr=mapCtx.createRadialGradient(c,c,6,c,c,c);
  gr.addColorStop(0,'rgba(83,96,64,0.92)');gr.addColorStop(0.8,'rgba(81,68,58,0.92)');
  gr.addColorStop(0.93,'rgba(160,138,104,0.92)');gr.addColorStop(1,'rgba(83,107,105,0.95)');
  mapCtx.fillStyle=gr;mapCtx.beginPath();mapCtx.arc(c,c,c-1,0,TAU);mapCtx.fill();
  mapCtx.strokeStyle='rgba(150,190,184,0.95)';mapCtx.lineWidth=3.4;
  mapCtx.beginPath();
  for(let z=-640;z<=640;z+=32){
    const px=c+riverX(z)*sc,py=c+z*sc;
    if(z===-640)mapCtx.moveTo(px,py);else mapCtx.lineTo(px,py);
  }
  mapCtx.stroke();
  mapCtx.fillStyle='rgba(73,76,73,0.95)';
  mapCtx.beginPath();mapCtx.arc(c+VOLC.x*sc,c+VOLC.z*sc,13,0,TAU);mapCtx.fill();
  mapCtx.fillStyle='rgba(216,78,18,0.95)';
  mapCtx.beginPath();mapCtx.arc(c+VOLC.x*sc,c+VOLC.z*sc,4,0,TAU);mapCtx.fill();
  LANDMARKS.forEach(L=>{
    mapCtx.fillStyle='#ffc783';
    mapCtx.beginPath();mapCtx.arc(c+L.x*sc,c+L.z*sc,2.2,0,TAU);mapCtx.fill();
  });
  pickups.forEach(p=>{
    if(p.taken)return;
    mapCtx.fillStyle=p.kind==='egg'?'#ffc783':'#6fd8b8';
    mapCtx.beginPath();mapCtx.arc(c+p.x*sc,c+p.z*sc,2.6,0,TAU);mapCtx.fill();
  });
  if(quest){
    const pulse=4+Math.sin(G.time*5)*1.4;
    mapCtx.strokeStyle='#ffc783';mapCtx.lineWidth=2;
    mapCtx.beginPath();mapCtx.arc(c+quest.to.x*sc,c+quest.to.z*sc,pulse+2.5,0,TAU);mapCtx.stroke();
  }
  mapCtx.save();
  mapCtx.translate(c+G.x*sc,c+G.z*sc);mapCtx.rotate(-G.heading+Math.PI);
  mapCtx.fillStyle='#ffffff';mapCtx.strokeStyle='#51443a';mapCtx.lineWidth=1.2;
  mapCtx.beginPath();mapCtx.moveTo(0,-6);mapCtx.lineTo(4,4.4);mapCtx.lineTo(-4,4.4);mapCtx.closePath();
  mapCtx.fill();mapCtx.stroke();mapCtx.restore();
  mapCtx.fillStyle='#ffc783';mapCtx.font='800 9px sans-serif';mapCtx.textAlign='center';
  mapCtx.fillText('N',c,10);
}
const DIRS=['NORTH','NORTHEAST','EAST','SOUTHEAST','SOUTH','SOUTHWEST','WEST','NORTHWEST'];
function updateHUD(){
  $('gSpd').innerHTML=Math.round(Math.abs(G.speed)*1.9)+' <small>KM/H</small>';
  $('stfill').style.width=G.stamina+'%';
  const deg=((Math.atan2(Math.sin(G.heading),-Math.cos(G.heading))*180/Math.PI)+360)%360;
  const idx=Math.round(deg/45)%8;
  $('compassIn').innerHTML=DIRS[(idx+7)%8]+'&nbsp;&nbsp;·&nbsp;&nbsp;<b>'+DIRS[idx]+'</b>&nbsp;&nbsp;·&nbsp;&nbsp;'+DIRS[(idx+1)%8];
  drawMinimap();
}

/* ---------- kamera ---------- */
const camPos=V3(0,30,420),camLook=V3(0,14,300);
function updateCamera(dt,t){
  let wantPos,wantLook;
  const gy=heroGroundY();
  if(!G.started){
    /* cover: belakang-kiri hero, badan sepertiga kiri, sungai S ke brachio kanan */
    const a=G.heading-1.98+Math.sin(t*0.11)*0.035;
    wantPos=V3(G.x+Math.sin(a)*31,gy+3.9+Math.sin(t*0.19)*0.35,G.z+Math.cos(a)*31);
    wantLook=V3(G.x+Math.sin(G.heading)*15,gy+8.3,G.z+Math.cos(G.heading)*15);
  }else{
    if(!dragging&&Math.abs(G.speed)>2){
      let dh=(G.heading+Math.PI)-G.camYaw;
      while(dh>Math.PI)dh-=TAU;while(dh<-Math.PI)dh+=TAU;
      G.camYaw+=dh*Math.min(1,dt*1.7);
    }
    const dist=G.camDist*(G.hero==='brachio'?1.5:1);
    const cx=G.x+Math.sin(G.camYaw)*Math.cos(G.camPitch)*dist;
    const cz=G.z+Math.cos(G.camYaw)*Math.cos(G.camPitch)*dist;
    let cy=gy+(G.hero==='brachio'?16:10.5)+Math.sin(G.camPitch)*dist;
    cy=Math.max(cy,groundH(cx,cz)+4.2);
    wantPos=V3(cx,cy,cz);
    wantLook=V3(G.x+Math.sin(G.heading)*7,gy+(G.hero==='brachio'?18:9.2),G.z+Math.cos(G.heading)*7);
  }
  const k=G.started?1-Math.exp(-dt*4.2):1-Math.exp(-dt*2.6);
  camPos.lerp(wantPos,k);camLook.lerp(wantLook,1-Math.exp(-dt*5.5));
  camera.position.copy(camPos);
  if(G.shake>0.003){
    camera.position.x+=(Math.random()-0.5)*G.shake*1.5;
    camera.position.y+=(Math.random()-0.5)*G.shake*1.1;
    G.shake*=Math.exp(-dt*3.4);
  }
  camera.lookAt(camLook);
  /* bayangan fokus mengikuti pemain */
  sun.position.set(G.x+sunDir.x*300,gy+sunDir.y*300,G.z+sunDir.z*300);
  sun.target.position.set(G.x,gy,G.z);
  fill.position.set(camera.position.x+40,gy+70,camera.position.z+24);
  fill.target.position.set(G.x,gy+7,G.z);
}

/* ---------- loop ---------- */
let lastT=performance.now();
const FREEZE_MS=parseInt(params.get('freeze')||'0',10);
const bootT=performance.now();
function frame(now){
  requestAnimationFrame(frame);
  window.__frames=(window.__frames||0)+1;
  const frozen=FREEZE_MS&&now-bootT>FREEZE_MS;
  if(frozen)window.__frozen=true;
  const dt=frozen?0:clamp((now-lastT)/1000,0,0.05);lastT=now;
  G.time+=dt;const t=G.time;
  if(G.started)updateHero(dt,t);
  else{
    heroTrex.root.position.set(G.x,heroGroundY()-0.17,G.z);
    heroTrex.root.rotation.y=G.heading+Math.sin(t*0.24)*0.03;
    G.headYaw=-0.4+Math.sin(t*0.4)*0.06; /* kepala menoleh ke kamera/brachio */
    /* stance diam berbobot: fase tetap, kaki terpisah, bukan jalan di tempat */
    animateDino(heroTrex,1.25+Math.sin(t*0.5)*0.05,0.3,t,{roar:(t%9)>7.6,headYaw:G.headYaw});
  }
  npcs.forEach(n=>moveNPC(n,dt,t));
  npcs.forEach((n,i)=>{const b=npcBlobs[i];
    b.position.set(n.x,groundH(n.x,n.z)+0.11,n.z);b.rotation.z=-n.heading;});
  windUni.value=t;
  pteros.forEach(p=>{
    p.a+=p.speed*dt*3.2;p.flap+=dt*5.0;
    const x=p.cx+Math.cos(p.a)*p.r,z=p.cz+Math.sin(p.a)*p.r;
    const y=groundH(x,z)+p.h+Math.sin(t*0.7+p.flap)*4;
    p.d.root.position.set(x,y,z);
    p.d.root.rotation.y=-p.a+(p.speed>0?0:Math.PI);
    p.d.root.rotation.z=p.speed>0?-0.26:0.26;
    const flap=Math.sin(p.flap)*0.6;
    p.d.wings[0].rotation.z=flap;p.d.wings[1].rotation.z=-flap;
  });
  pickups.forEach(p=>{
    if(p.taken)return;
    p.g.position.y=groundH(p.x,p.z);
    p.g.rotation.y=t*0.9+p.phase;
    if(p.g.userData.ring){
      const s=1+Math.sin(t*3.4+p.phase)*0.12;
      p.g.userData.ring.scale.set(s,s,1);
    }
    if(p.g.userData.helix){p.g.userData.helix.rotation.y=t*2.4;p.g.userData.helix.position.y=3.7+Math.sin(t*2.1+p.phase)*0.32;}
  });
  bonusRings.forEach(r=>{if(!r.hit)r.ring.position.y=7.2+Math.sin(t*1.8+r.x)*0.8;});
  if(beacon.userData.ring){
    const s=1+Math.sin(t*2.6)*0.06;
    beacon.userData.ring.scale.set(s,s,1);
  }
  flames.forEach((f,i)=>{
    f.scale.set(1+Math.sin(t*11+i*2.4)*0.15,1+Math.sin(t*13.7+i)*0.22,1);
    f.rotation.y=t*2+i;
  });
  smokePuffs.forEach((s,i)=>{
    s.userData.t+=dt*0.04;
    if(s.userData.t>1)s.userData.t=0;
    const u=s.userData.t,vy=groundH(VOLC.x,VOLC.z);
    s.position.set(VOLC.x+u*120+Math.sin(i*7.3)*14,vy+24+u*140,VOLC.z+u*36+Math.cos(i*5.1)*14);
    const sc=36+u*145;s.scale.set(sc,sc*0.6,1);
    s.material.opacity=0.42*(1-u);
  });
  mists.forEach((m,i)=>{m.position.x+=Math.sin(t*0.07+i)*dt*1.6;});
  waterMats.forEach(m=>{if(m.userData.uTime)m.userData.uTime.value=t;});
  if(fallsMat)fallsMat.map.offset.y=-t*0.5;
  updateDust(dt);
  contactShadow.position.set(G.x,heroGroundY()+0.09,G.z);
  contactShadow.rotation.z=-G.heading;
  const cs=G.hero==='brachio'?1.65:1;
  contactShadow.scale.set(cs,cs,1);
  contactCore.position.set(G.x+Math.sin(G.heading)*1.5,heroGroundY()+0.13,G.z+Math.cos(G.heading)*1.5);
  contactCore.rotation.z=-G.heading;
  contactCore.scale.set(cs,cs,1);
  {
    const fx=Math.sin(G.heading),fz=Math.cos(G.heading);
    const rx=fz,rz=-fx;
    const offs=G.hero==='brachio'
      ?[[-3.4,5.6],[3.4,5.6],[-3.8,-5.6],[3.8,-5.6]]
      :[[-2.0,0.8],[2.0,0.8]];
    footBlobs.forEach((fb,i)=>{
      if(i>=offs.length){fb.visible=false;return;}
      fb.visible=true;
      const px=G.x+rx*offs[i][0]+fx*offs[i][1];
      const pz=G.z+rz*offs[i][0]+fz*offs[i][1];
      fb.position.set(px,groundH(px,pz)+0.16,pz);
      fb.rotation.z=-G.heading;
      const fs=G.hero==='brachio'?1.35:1;
      fb.scale.set(fs,fs,1);
    });
  }
  updateCamera(dt,t);
  if(G.started)updateHUD();
  if(frozen&&now-(frame._lastRender||0)<450)return;
  frame._lastRender=now;
  renderer.render(scene,camera);
}

/* ---------- penyiapan shot ---------- */
function placeHero(x,z,heading,hero,camOff){
  G.x=x;G.z=z;G.heading=heading;G.camYaw=heading+Math.PI+(camOff||0);
  if(hero&&hero!==G.hero)setHero(hero);
  const h=G.hero==='trex'?heroTrex:heroBrachio;
  h.root.position.set(x,groundH(x,z),z);h.root.rotation.y=heading;
  const dist=G.camDist*(G.hero==='brachio'?1.5:1);
  camPos.set(x+Math.sin(G.camYaw)*dist*0.92,groundH(x,z)+13,z+Math.cos(G.camYaw)*dist*0.92);
  camLook.set(x,groundH(x,z)+9,z);
}
startLeg(0);
updateWallet();
{ /* tanam bukit timur cover + detail foreground shot: rng lokal saja */
  const R=localRng(31337),rq=(a,b)=>a+R()*(b-a);
  const hillPts=[];let guard=9000;
  while(hillPts.length<135&&guard-->0){
    const x=rq(148,385),z=rq(66,385);
    if(riverDist(x,z)<95)continue;
    if(groundH(x,z)<6||groundH(x,z)>58)continue;
    if(Math.hypot(x-138,z-148)<44||Math.hypot(x-172,z-196)<40||Math.hypot(x-152,z-172)<38)continue;
    if(hillPts.some(p=>Math.hypot(p[0]-x,p[1]-z)<11.5))continue;
    hillPts.push([x,z]);
  }
  plantArchetypes(hillPts,[broadleafArchetype(9401),broadleafArchetype(9511),broadleafArchetype(9623)],
    canopyMat2,i=>0.72+((i*29)%10)/11,10.5);
  plantArchetypes(hillPts.filter(pt=>groundH(pt[0],pt[1])>17),
    [coniferArchetype(7411),coniferArchetype(7529)],needleMat,i=>0.66+((i*31)%10)/13,7.5);
  const centers=[[riverX(330)-54,330],[riverX(205)-50,205],[riverX(60)+82,60],[NEST_A.x+23,NEST_A.z+27]];
  const tuft=(count,rMin,rMax)=>{
    const pts=[];let g2=count*30;
    while(pts.length<count&&g2-->0){
      const c=centers[Math.floor(R()*centers.length)];
      const a=R()*TAU,d=rq(rMin,rMax),x=c[0]+Math.cos(a)*d,z=c[1]+Math.sin(a)*d;
      if(riverDist(x,z)<42||groundH(x,z)<3.4)continue;
      pts.push([x,z,rq(0.3,0.66),R()*TAU]);
    }return pts;
  };
  const gPts=tuft(1750,9,80);
  instanced(crossGeo(1.55,1.05,3,0.88),grassMat,gPts,(x,z,i)=>{
    dummy.position.set(x,groundH(x,z)-0.08,z);
    dummy.rotation.set(0,gPts[i][3],0);dummy.scale.set(gPts[i][2],gPts[i][2]*1.05,gPts[i][2]);
  },false,true);
  const fPts=tuft(820,10,74);
  instanced(crossGeo(2.15,1.4,3,0.9),fernMat,fPts,(x,z,i)=>{
    dummy.position.set(x,groundH(x,z)-0.1,z);
    dummy.rotation.set(0,fPts[i][3],0);dummy.scale.set(fPts[i][2],fPts[i][2]*0.95,fPts[i][2]);
  },false,true);
  const rPts=tuft(300,10,70);
  const fgRockGeo=new THREE.DodecahedronGeometry(1.1,0);weldNormals(fgRockGeo);
  const fgRockMat=new THREE.MeshStandardMaterial({map:TEX.cliff,normalMap:TEX.cliffNor,
    color:0x5d564c,roughness:0.92,envMapIntensity:0.18});
  instanced(fgRockGeo,fgRockMat,rPts,(x,z,i)=>{
    const sc=rPts[i][2]*0.55;
    dummy.position.set(x,groundH(x,z)+sc*0.24,z);
    dummy.rotation.set(rPts[i][3],rPts[i][3]*1.7,0);
    dummy.scale.set(sc,sc*0.62,sc*0.85);
  },true,true);
}
/* posisi cover: tepian lumpur barat, brachio seberang sungai kanan */
G.x=riverX(330)-54;G.z=330;G.heading=2.18;
herdBrachio[0].x=138;herdBrachio[0].z=148;herdBrachio[0].heading=-2.4;
herdBrachio[1].x=172;herdBrachio[1].z=196;herdBrachio[1].heading=-2.65;
herdBrachio[2].x=152;herdBrachio[2].z=172;herdBrachio[2].heading=-2.5;
herdBrachio.forEach(n=>{n.homeX=n.x;n.homeZ=n.z;n.state='graze';n.stateT=30;});
if(SHOT==='cover'){
  G.time=1.2;
  const gy=heroGroundY(),a=G.heading-1.98;
  camPos.set(G.x+Math.sin(a)*31,gy+3.9,G.z+Math.cos(a)*31);
  camLook.set(G.x+Math.sin(G.heading)*15,gy+8.3,G.z+Math.cos(G.heading)*15);
}else if(SHOT==='run'){
  startGame();bonusRings.forEach(r=>r.g.visible=false);
  const z=205;
  placeHero(riverX(z)-50,z,0.32,'trex',-2.55);
  G.speed=25;G.phase=1.15;G.camDist=27;G.camPitch=0.17;
  keys.KeyW=true;keys.ShiftLeft=true;
  G.cargo={egg:2,dna:1};updateCargo();
  spawnDust(G.x,heroGroundY()+0.4,G.z,2.4,3.2);
}else if(SHOT==='brachio'){
  startGame();bonusRings.forEach(r=>r.g.visible=false);
  placeHero(riverX(60)+82,60,Math.PI+0.5,'brachio',-1.95);
  $('toast').classList.remove('show');
  G.speed=9;G.phase=0.8;G.camDist=40;G.camPitch=0.08;
  keys.KeyW=true;
}else if(SHOT==='roar'){
  startGame();bonusRings.forEach(r=>r.g.visible=false);
  placeHero(NEST_A.x+23,NEST_A.z+27,Math.PI+0.5,'trex',-1.9);
  G.camDist=24.5;G.camPitch=0.18;G.roarT=1.1;G.shake=0;$('toast').classList.remove('show');
  raptors.forEach((r,i)=>{r.x=G.x-24+i*12;r.z=G.z-34-(i%2)*9;r.state='flee';r.stateT=4;});
}
if(AUTO){startGame();placeHero(NEST_A.x+36,NEST_A.z+32,Math.PI,'trex');}
window.__game={G,quest:()=>quest,pickups,raptors,herdBrachio,startGame,doRoar,doCharge,
  tryInteract,setHero,groundH,riverX,renderer,scene,camera,keys,placeHero};
requestAnimationFrame(frame);
