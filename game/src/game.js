'use strict';
/* ============================================================
   AETHERFALL — Duel of the Sky Isles
   A 3D card battler: procedural card art, Three.js arena,
   full rules engine + AI, synthesized sound. No assets.
   ============================================================ */

// ---------------- card pool (all original) ----------------
// kw: guard | swift | aegis | drain ; spell kinds: bolt/heal/draw/aoe
const POOL = [
  { id:'sprite',  name:'Gale Sprite',      cost:1, atk:2, hp:1, kw:['swift'],          rarity:'common',    hue:190, shape:'sprite',  text:'Swift. A laugh on the wind.' },
  { id:'squire',  name:'Sky Squire',       cost:1, atk:1, hp:3, kw:[],                 rarity:'common',    hue:215, shape:'knight',  text:'First to the ramparts.' },
  { id:'wolf',    name:'Cloud Wolf',       cost:2, atk:3, hp:2, kw:[],                 rarity:'common',    hue:225, shape:'wolf',    text:'It hunts in thunderheads.' },
  { id:'archer',  name:'Zephyr Archer',    cost:2, atk:2, hp:3, kw:[],                 rarity:'common',    hue:150, shape:'archer',  text:'Arrows ride the jet stream.' },
  { id:'golem',   name:'Crag Golem',       cost:3, atk:2, hp:6, kw:['guard'],          rarity:'common',    hue:32,  shape:'golem',   text:'Guard. The isle itself objects.' },
  { id:'drake',   name:'Ember Drake',      cost:3, atk:4, hp:3, kw:[],                 rarity:'rare',      hue:14,  shape:'dragon',  text:'Born in a falling star.' },
  { id:'warden',  name:'Aegis Warden',     cost:4, atk:3, hp:5, kw:['guard','aegis'],  rarity:'rare',      hue:46,  shape:'knight',  text:'Guard. Aegis. None shall pass.' },
  { id:'serpent', name:'Mist Serpent',     cost:4, atk:5, hp:4, kw:['drain'],          rarity:'rare',      hue:265, shape:'serpent', text:'Drain. It drinks the dawn.' },
  { id:'phoenix', name:'Dawn Phoenix',     cost:5, atk:5, hp:5, kw:['swift'],          rarity:'epic',      hue:36,  shape:'phoenix', text:'Swift. Death is a suggestion.' },
  { id:'titan',   name:'Isle Titan',       cost:6, atk:6, hp:8, kw:['guard'],          rarity:'epic',      hue:95,  shape:'titan',   text:'Guard. Mountains move aside.' },
  { id:'wyrm',    name:'Tempest Wyrm',     cost:7, atk:8, hp:7, kw:['swift','drain'],  rarity:'legendary', hue:280, shape:'dragon',  text:'Swift. Drain. The storm, named.' },
  { id:'colossus',name:'Aether Colossus',  cost:8, atk:9, hp:10,kw:['aegis'],          rarity:'legendary', hue:200, shape:'titan',   text:'Aegis. It holds up the sky.' },
  { id:'bolt',    name:'Skyfall Bolt',     cost:2, spell:'bolt', dmg:3,             rarity:'common',    hue:52,  shape:'bolt',    text:'Deal 3 damage to any target.' },
  { id:'mend',    name:'Sunmend',          cost:2, spell:'heal', dmg:6,             rarity:'common',    hue:120, shape:'heal',    text:'Restore 6 Health to your hero. Draw a card.' },
  { id:'insight', name:'Oracle Insight',   cost:3, spell:'draw', dmg:2,             rarity:'rare',      hue:300, shape:'draw',    text:'Draw 2 cards.' },
  { id:'nova',    name:'Aether Nova',      cost:5, spell:'aoe',  dmg:3,             rarity:'epic',      hue:330, shape:'nova',    text:'Deal 3 damage to all enemy creatures.' },
];
const BY_ID = {}; POOL.forEach(c => BY_ID[c.id] = c);
const DECK_LIST = ['sprite','sprite','squire','squire','wolf','wolf','archer','archer','golem','golem',
  'drake','drake','warden','serpent','bolt','bolt','mend','insight','phoenix','titan','wyrm','nova','colossus','archer'];
const RARITY = { common:'#9fb4c8', rare:'#3fa9f5', epic:'#b45cff', legendary:'#ffb340' };
const KW_LABEL = { guard:'🛡 Guard', swift:'⚡ Swift', aegis:'✦ Aegis', drain:'🩸 Drain' };

// ---------------- tiny synth audio ----------------
const AudioSys = {
  ctx:null, muted:false,
  ensure(){ if(!this.ctx){ try{ this.ctx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} }
    if(this.ctx && this.ctx.state==='suspended') this.ctx.resume(); },
  tone(f, d, type, vol, slideTo, delay){
    if(!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + (delay||0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type||'sine'; o.frequency.setValueAtTime(f, t);
    if(slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo), t+d);
    g.gain.setValueAtTime(vol||0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t+d);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t+d+0.02);
  },
  noise(d, vol, freq, delay){
    if(!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + (delay||0);
    const len = Math.floor(this.ctx.sampleRate*d);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for(let i=0;i<len;i++) ch[i] = (Math.random()*2-1) * (1-i/len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value = freq||900;
    const g = this.ctx.createGain(); g.gain.value = vol||0.2;
    src.connect(f).connect(g).connect(this.ctx.destination); src.start(t);
  },
  play(){ this.tone(520,.16,'triangle',.14,880); this.noise(.12,.05,2400); },
  draw(){ this.noise(.14,.07,3200); },
  attack(){ this.noise(.2,.16,600); this.tone(180,.18,'sawtooth',.07,70); },
  hit(){ this.tone(120,.22,'square',.15,55); this.noise(.18,.18,400); },
  death(){ this.tone(340,.5,'triangle',.15,60); this.noise(.4,.1,500); },
  spell(){ this.tone(880,.35,'sine',.14,1760); this.tone(1320,.3,'sine',.08,2200,.06); },
  heal(){ [523,659,784].forEach((f,i)=>this.tone(f,.3,'sine',.11,null,i*.09)); },
  turn(){ this.tone(440,.14,'triangle',.1); this.tone(660,.18,'triangle',.1,null,.1); },
  select(){ this.tone(740,.07,'sine',.07); },
  error(){ this.tone(160,.16,'square',.08,120); },
  win(){ [523,659,784,1046,1318].forEach((f,i)=>this.tone(f,.42,'triangle',.15,null,i*.13)); },
  lose(){ [392,330,262,196].forEach((f,i)=>this.tone(f,.5,'triangle',.14,null,i*.18)); },
};

// ---------------- procedural card faces ----------------
function rr(ctx,x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }


function wrapText(ctx, text, x, y, maxW, lh){
  const words = text.split(' '); let line = '', yy = y;
  for(const w of words){
    const test = line ? line+' '+w : w;
    if(ctx.measureText(test).width > maxW && line){ ctx.fillText(line,x,yy); line=w; yy+=lh; }
    else line = test;
  }
  ctx.fillText(line,x,yy); return yy;
}

// Renders a full card face; dynamic atk/hp drawn from live values.
function cardFaceCanvas(card, atk, hp, hurt){
  const W=512,H=720, cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  const ctx=cv.getContext('2d'); const hue=card.hue, rar=RARITY[card.rarity];
  ctx.clearRect(0,0,W,H);
  // metallic rarity frame with bevel + corner ornaments
  const fg=ctx.createLinearGradient(0,0,W,H);
  fg.addColorStop(0,`hsl(${hue},58%,36%)`); fg.addColorStop(.45,`hsl(${hue},62%,18%)`);
  fg.addColorStop(.72,`hsl(${hue},58%,27%)`); fg.addColorStop(1,`hsl(${hue},55%,15%)`);
  rr(ctx,4,4,W-8,H-8,42); ctx.fillStyle=fg; ctx.fill();
  const border=ctx.createLinearGradient(0,0,0,H);
  border.addColorStop(0,'#fff3c8'); border.addColorStop(.35,rar);
  border.addColorStop(.75,rar); border.addColorStop(1,'#7a4a12');
  rr(ctx,4,4,W-8,H-8,42); ctx.lineWidth=11; ctx.strokeStyle=border; ctx.stroke();
  rr(ctx,19,19,W-38,H-38,33); ctx.lineWidth=2.5; ctx.strokeStyle='rgba(255,240,200,.6)'; ctx.stroke();
  // filigree corner gems
  [[30,30],[W-30,30],[30,H-30],[W-30,H-30]].forEach(p=>{
    ctx.save(); ctx.translate(p[0],p[1]); ctx.rotate(Math.PI/4);
    ctx.fillStyle=rar; ctx.fillRect(-9,-9,18,18);
    ctx.lineWidth=2.4; ctx.strokeStyle='#fff3c8'; ctx.strokeRect(-9,-9,18,18);
    ctx.restore();
  });
  // art window: painted mini-scene + rich creature illustration
  ctx.save(); rr(ctx,34,86,W-68,366,24); ctx.clip();
  ArtKit.drawScene(ctx, card, 34, 86, W-68, 366);
  ArtKit.drawCreature(ctx, card, W/2, 278, 1.24);
  ctx.restore();
  rr(ctx,34,86,W-68,366,24); ctx.lineWidth=5; ctx.strokeStyle='rgba(255,220,150,.95)'; ctx.stroke();
  rr(ctx,40,92,W-80,354,20); ctx.lineWidth=1.8; ctx.strokeStyle='rgba(20,10,40,.5)'; ctx.stroke();
  // name banner
  const ng=ctx.createLinearGradient(0,22,0,84);
  ng.addColorStop(0,'rgba(24,14,52,.96)'); ng.addColorStop(1,'rgba(52,32,96,.96)');
  rr(ctx,58,24,W-116,58,18); ctx.fillStyle=ng; ctx.fill();
  ctx.lineWidth=3; ctx.strokeStyle=rar; ctx.stroke();
  ctx.fillStyle='#fff6dd'; ctx.textAlign='center'; ctx.textBaseline='middle';
  let fs=37; ctx.font=`900 ${fs}px Georgia,serif`;
  while(ctx.measureText(card.name).width > W-150 && fs>22){ fs-=2; ctx.font=`900 ${fs}px Georgia,serif`; }
  ctx.shadowColor='rgba(0,0,0,.8)'; ctx.shadowBlur=5;
  ctx.fillText(card.name, W/2+14, 55); ctx.shadowBlur=0;
  // cost gem
  const cg=ctx.createRadialGradient(52,44,6,64,58,44);
  cg.addColorStop(0,'#d8fbff'); cg.addColorStop(.45,'#38c8f5'); cg.addColorStop(1,'#0d5fa8');
  ctx.beginPath(); ctx.arc(64,58,40,0,7); ctx.fillStyle=cg; ctx.fill();
  ctx.lineWidth=5; ctx.strokeStyle='#eafcff'; ctx.stroke();
  ctx.fillStyle='#fff'; ctx.font='900 46px Georgia,serif';
  ctx.shadowColor='rgba(0,40,80,.9)'; ctx.shadowBlur=6;
  ctx.fillText(String(card.cost),64,60); ctx.shadowBlur=0;
  // rarity gem
  ctx.save(); ctx.translate(W-58,58); ctx.rotate(Math.PI/4);
  ctx.fillStyle=rar; ctx.fillRect(-15,-15,30,30);
  ctx.lineWidth=3; ctx.strokeStyle='#fff3c8'; ctx.strokeRect(-15,-15,30,30); ctx.restore();
  // text box with keyword pills
  const tg=ctx.createLinearGradient(0,468,0,636);
  tg.addColorStop(0,'rgba(34,22,72,.96)'); tg.addColorStop(1,'rgba(13,8,36,.97)');
  rr(ctx,34,468,W-68,168,20); ctx.fillStyle=tg; ctx.fill();
  ctx.lineWidth=3; ctx.strokeStyle='rgba(255,220,150,.7)'; ctx.stroke();
  rr(ctx,41,475,W-82,154,16); ctx.lineWidth=1.6; ctx.strokeStyle='rgba(255,240,200,.28)'; ctx.stroke();
  const pills = card.spell ? ['✦ SPELL'] : card.kw.map(k=>KW_LABEL[k]);
  ctx.font='800 25px "Trebuchet MS",sans-serif';
  const widths = pills.map(p=>ctx.measureText(p).width+34);
  let px = W/2 - (widths.reduce((a,b)=>a+b,0) + (pills.length-1)*12)/2;
  pills.forEach((p,i)=>{
    const pg=ctx.createLinearGradient(0,480,0,518);
    pg.addColorStop(0,'rgba(255,215,130,.34)'); pg.addColorStop(1,'rgba(255,160,60,.14)');
    rr(ctx,px,480,widths[i],38,19); ctx.fillStyle=pg; ctx.fill();
    ctx.lineWidth=2.2; ctx.strokeStyle='rgba(255,215,130,.85)'; ctx.stroke();
    ctx.fillStyle='#ffe9a8'; ctx.fillText(p, px+widths[i]/2, 500);
    px += widths[i]+12;
  });
  ctx.fillStyle='#f4efff'; ctx.font='600 29px "Trebuchet MS",sans-serif';
  wrapText(ctx, card.text, W/2, pills.length?552:524, W-116, 36);
  // atk / hp badges
  if(!card.spell){
    const badge=(x,label,val,color,icon)=>{
      const g=ctx.createRadialGradient(x-12,H-78,8,x,H-64,52);
      g.addColorStop(0,'#fff6dd'); g.addColorStop(.35,color); g.addColorStop(1,'rgba(20,8,30,.95)');
      ctx.beginPath(); ctx.arc(x,H-64,50,0,7); ctx.fillStyle=g; ctx.fill();
      ctx.lineWidth=5; ctx.strokeStyle='#fff0c0'; ctx.stroke();
      ctx.fillStyle='#fff'; ctx.font='900 52px Georgia,serif';
      ctx.shadowColor='rgba(0,0,0,.9)'; ctx.shadowBlur=7;
      ctx.fillText(String(val),x,H-62); ctx.shadowBlur=0;
      ctx.font='20px sans-serif'; ctx.fillText(icon,x,H-112);
    };
    badge(66,'atk',atk,'#e07f13','⚔');
    badge(W-66,'hp',hp, hurt?'#e02b4a':'#c21847','♥');
  } else {
    ctx.fillStyle='#ffd76e'; ctx.font='900 30px Georgia,serif';
    ctx.fillText(card.spell==='aoe' ? '✦ ✦ ✦' : '✦', W/2, H-58);
  }
  return cv;
}

function cardBackCanvas(){
  const W=512,H=720, cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  const ctx=cv.getContext('2d');
  const g=ctx.createRadialGradient(W/2,H/2,40,W/2,H/2,470);
  g.addColorStop(0,'#4a2a8f'); g.addColorStop(.6,'#241254'); g.addColorStop(1,'#12082e');
  rr(ctx,4,4,W-8,H-8,42); ctx.fillStyle=g; ctx.fill();
  ctx.lineWidth=10; ctx.strokeStyle='#ffb340'; ctx.stroke();
  rr(ctx,26,26,W-52,H-52,30); ctx.lineWidth=3; ctx.strokeStyle='rgba(255,215,130,.7)'; ctx.stroke();
  // rune ring
  ctx.save(); ctx.translate(W/2,H/2);
  ctx.strokeStyle='rgba(255,215,130,.85)'; ctx.lineWidth=4;
  ctx.beginPath(); ctx.arc(0,0,158,0,7); ctx.stroke();
  ctx.beginPath(); ctx.arc(0,0,128,0,7); ctx.stroke();
  ctx.fillStyle='#ffd76e'; ctx.font='900 30px Georgia,serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  const runes='✦◆✧▲●✦◆✧▲●✦◆';
  for(let i=0;i<runes.length;i++){ const a=i/runes.length*Math.PI*2;
    ctx.save(); ctx.rotate(a); ctx.translate(0,-143); ctx.fillText(runes[i],0,0); ctx.restore(); }
  // winged gem emblem
  const wg=ctx.createLinearGradient(-170,0,170,0);
  wg.addColorStop(0,'rgba(255,180,60,0)'); wg.addColorStop(.5,'#ffd76e'); wg.addColorStop(1,'rgba(255,180,60,0)');
  ctx.fillStyle=wg;
  [-1,1].forEach(s=>{ ctx.beginPath();
    ctx.moveTo(s*26,-6); ctx.quadraticCurveTo(s*130,-78,s*196,-34);
    ctx.quadraticCurveTo(s*128,-8,s*196,20); ctx.quadraticCurveTo(s*110,26,s*26,34);
    ctx.closePath(); ctx.fill(); });
  const gem=ctx.createRadialGradient(-14,-24,6,0,0,74);
  gem.addColorStop(0,'#e6fbff'); gem.addColorStop(.45,'#4fd2ff'); gem.addColorStop(1,'#1256b8');
  ctx.beginPath(); ctx.moveTo(0,-84); ctx.lineTo(52,-18); ctx.lineTo(0,96); ctx.lineTo(-52,-18);
  ctx.closePath(); ctx.fillStyle=gem; ctx.fill();
  ctx.lineWidth=4; ctx.strokeStyle='#eafcff'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-52,-18); ctx.lineTo(52,-18); ctx.moveTo(0,-84); ctx.lineTo(0,96);
  ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=2.5; ctx.stroke();
  ctx.restore();
  ctx.fillStyle='#ffe9a8'; ctx.font='900 40px Georgia,serif'; ctx.textAlign='center';
  ctx.fillText('AETHERFALL', W/2, H-72);
  return cv;
}
const faceCache = {};
function faceTexture(card, atk, hp, hurt){
  const key = card.id+'|'+atk+'|'+hp+'|'+(hurt?1:0);
  if(!faceCache[key]){
    const tex = new THREE.CanvasTexture(cardFaceCanvas(card, atk, hp, hurt));
    tex.anisotropy = 8; tex.encoding = THREE.sRGBEncoding;
    faceCache[key] = tex;
  }
  return faceCache[key];
}
let backTexture = null;
function getBackTexture(){
  if(!backTexture){ backTexture = new THREE.CanvasTexture(cardBackCanvas());
    backTexture.anisotropy = 8; backTexture.encoding = THREE.sRGBEncoding; }
  return backTexture;
}

// ---------------- 3D arena ----------------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x5d3f85, 30, 68);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
const CAM_BASE = new THREE.Vector3(0, 9.9, 15.4);
camera.position.copy(CAM_BASE);

function resize(){
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

// sky dome (golden-hour gradient shader)
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(90, 24, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite:false, fog:false,
    vertexShader:'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader:`varying vec3 vP;
      void main(){
        float h = normalize(vP).y;
        vec3 top = vec3(0.04,0.03,0.22);
        vec3 mid = vec3(0.30,0.14,0.50);
        vec3 hor = vec3(0.99,0.50,0.24);
        vec3 col = h > 0.04 ? mix(mid, top, smoothstep(0.04,0.55,h))
                            : mix(hor, mid, smoothstep(-0.28,0.04,h));
        vec3 sunDir = normalize(vec3(-0.55,0.28,-0.8));
        float s = max(dot(normalize(vP), sunDir), 0.0);
        col += vec3(1.0,0.72,0.38) * (pow(s,90.0)*0.95 + pow(s,7.0)*0.34);
        gl_FragColor = vec4(col,1.0);
      }`
  }));
scene.add(sky);

// lights
scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x5a3a6e, 0.85));
const sun = new THREE.DirectionalLight(0xffd9a0, 1.55);
sun.position.set(-11, 15, -7); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left=-13; sun.shadow.camera.right=13;
sun.shadow.camera.top=13; sun.shadow.camera.bottom=-13;
sun.shadow.bias = -0.0004;
scene.add(sun);
const fill = new THREE.PointLight(0x7ab8ff, 0.55, 40); fill.position.set(7,6,10); scene.add(fill);
const emberLight = new THREE.PointLight(0xff9d4d, 0.7, 26); emberLight.position.set(0,2.4,-4); scene.add(emberLight);

// island platform
const island = new THREE.Group(); scene.add(island);
function stoneTexture(){
  const cv=document.createElement('canvas'); cv.width=cv.height=512;
  const ctx=cv.getContext('2d');
  const g=ctx.createRadialGradient(256,256,30,256,256,256);
  g.addColorStop(0,'#6d5a8f'); g.addColorStop(.7,'#4a3a6e'); g.addColorStop(1,'#33254f');
  ctx.fillStyle=g; ctx.fillRect(0,0,512,512);
  for(let i=0;i<2600;i++){ ctx.fillStyle=`rgba(${200+Math.random()*55|0},${180+Math.random()*50|0},255,${Math.random()*.14})`;
    ctx.fillRect(Math.random()*512, Math.random()*512, 2.4, 2.4); }
  ctx.strokeStyle='rgba(255,215,140,.5)'; ctx.lineWidth=3;
  [118,182,238].forEach(r=>{ ctx.beginPath(); ctx.arc(256,256,r,0,7); ctx.stroke(); });
  ctx.strokeStyle='rgba(20,10,40,.45)'; ctx.lineWidth=2;
  for(let i=0;i<12;i++){ const a=i/12*Math.PI*2; ctx.beginPath();
    ctx.moveTo(256+Math.cos(a)*60,256+Math.sin(a)*60);
    ctx.lineTo(256+Math.cos(a)*250,256+Math.sin(a)*250); ctx.stroke(); }
  const t=new THREE.CanvasTexture(cv); t.encoding=THREE.sRGBEncoding; return t;
}
const deck = new THREE.Mesh(
  new THREE.CylinderGeometry(8.4, 7.6, 0.9, 48),
  [ new THREE.MeshStandardMaterial({ color:0x4a3566, roughness:.9 }),
    new THREE.MeshStandardMaterial({ map:stoneTexture(), roughness:.82 }),
    new THREE.MeshStandardMaterial({ color:0x33254f, roughness:1 }) ]);
deck.position.y = -0.45; deck.receiveShadow = true; island.add(deck);
const rim = new THREE.Mesh(new THREE.TorusGeometry(8.4, 0.13, 12, 72),
  new THREE.MeshStandardMaterial({ color:0xffc45e, metalness:.85, roughness:.28, emissive:0x6e3c00 }));
rim.rotation.x = Math.PI/2; rim.position.y = 0.02; island.add(rim);
const underRock = new THREE.Mesh(new THREE.ConeGeometry(6.4, 7.5, 9),
  new THREE.MeshStandardMaterial({ color:0x4c3866, roughness:1, flatShading:true }));
underRock.rotation.x = Math.PI; underRock.position.y = -4.6; island.add(underRock);
const underRock2 = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5, 7),
  new THREE.MeshStandardMaterial({ color:0x5d4678, roughness:1, flatShading:true }));
underRock2.rotation.x = Math.PI; underRock2.rotation.y = .7;
underRock2.position.set(2.6,-3.6,1.4); island.add(underRock2);

// board zones + slot rings
function zone(z, color){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 3.1),
    new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.11, depthWrite:false }));
  m.rotation.x = -Math.PI/2; m.position.set(0, 0.02, z); island.add(m);
  const edge = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.1, 40),
    new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.0, side:THREE.DoubleSide, depthWrite:false }));
  edge.rotation.x = -Math.PI/2; edge.position.set(0,0.035,z); island.add(edge);
  return edge;
}
const enemyZoneGlow = zone(-2.05, 0xff5d7a);
const playerZoneGlow = zone(1.75, 0x54d8ff);
const slotRings = [];
for(let s=0;s<2;s++) for(let i=0;i<5;i++){
  const r = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.94, 36),
    new THREE.MeshBasicMaterial({ color: s?0x54d8ff:0xff8fa5, transparent:true, opacity:.34,
      side:THREE.DoubleSide, depthWrite:false }));
  r.rotation.x = -Math.PI/2;
  r.position.set((i-2)*2.35, 0.03, s?1.75:-2.05);
  island.add(r); slotRings.push(r);
}
// center rune divider
const divider = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 0.09),
  new THREE.MeshBasicMaterial({ color:0xffd76e, transparent:true, opacity:.75, depthWrite:false }));
divider.rotation.x = -Math.PI/2; divider.position.set(0,0.03,-0.15); island.add(divider);

// hero crystal totems
function heroCrystal(color, x, z){
  const g = new THREE.Group();
  const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.62),
    new THREE.MeshStandardMaterial({ color, metalness:.2, roughness:.12,
      emissive:color, emissiveIntensity:.55, transparent:true, opacity:.94 }));
  crys.scale.y = 1.7; crys.position.y = 1.65; crys.castShadow = true; g.add(crys);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.06, 10, 40),
    new THREE.MeshStandardMaterial({ color:0xffc45e, metalness:.9, roughness:.25, emissive:0x5e3400 }));
  ring.rotation.x = Math.PI/2.4; ring.position.y = 1.6; g.add(ring);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.72, 0.5, 8),
    new THREE.MeshStandardMaterial({ color:0x3d2c56, roughness:.9, flatShading:true }));
  base.position.y = 0.28; base.castShadow = true; g.add(base);
  g.position.set(x, 0, z); island.add(g);
  return { group:g, crys, ring };
}
const enemyTotem = heroCrystal(0xff4d7a, 6.6, -3.1);
const playerTotem = heroCrystal(0x38c8f5, -6.6, 3.0);

// floating rocks + distant isles
const floaters = [];
for(let i=0;i<26;i++){
  const s = 0.3 + Math.random()*0.95;
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0),
    new THREE.MeshStandardMaterial({ color:new THREE.Color().setHSL(.75,.34,.22+Math.random()*.14),
      roughness:1, flatShading:true }));
  const a = Math.random()*Math.PI*2, rad = 16 + Math.random()*16;
  rock.position.set(Math.cos(a)*rad, -3.5+Math.random()*9, Math.sin(a)*rad - 4);
  rock.rotation.set(Math.random()*3, Math.random()*3, Math.random()*3);
  scene.add(rock);
  floaters.push({ m:rock, y:rock.position.y, ph:Math.random()*7, sp:.25+Math.random()*.5, rs:(Math.random()-.5)*.16 });
}
// clouds (soft sprite blobs)
function cloudTexture(){
  const cv=document.createElement('canvas'); cv.width=256; cv.height=128;
  const ctx=cv.getContext('2d');
  for(let i=0;i<16;i++){ const x=40+Math.random()*176, y=48+Math.random()*36, r=22+Math.random()*34;
    const g=ctx.createRadialGradient(x,y,2,x,y,r);
    g.addColorStop(0,'rgba(255,240,230,.75)'); g.addColorStop(1,'rgba(255,240,230,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fill(); }
  return new THREE.CanvasTexture(cv);
}
const cloudTex = cloudTexture(); const clouds = [];
for(let i=0;i<20;i++){
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:cloudTex, transparent:true,
    opacity:.20+Math.random()*.22, depthWrite:false, fog:false }));
  const sc = 9+Math.random()*15; sp.scale.set(sc, sc*.42, 1);
  sp.position.set(-34+Math.random()*68, -4+Math.random()*13, -30+Math.random()*26);
  scene.add(sp); clouds.push({ sp, v:.14+Math.random()*.3 });
}
// stars in the upper sky + rim crystals around the island edge
{
  const N=520, pos=new Float32Array(N*3);
  for(let i=0;i<N;i++){
    const th=Math.random()*Math.PI*2, ph=Math.random()*Math.PI*.46;
    const r=78;
    pos[i*3]=Math.sin(ph)*Math.cos(th)*r;
    pos[i*3+1]=Math.cos(ph)*r*.62+4;
    pos[i*3+2]=Math.sin(ph)*Math.sin(th)*r-8;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color:0xfff3d8, size:.5,
    transparent:true, opacity:.85, depthWrite:false, fog:false })));
}
for(let i=0;i<14;i++){
  const a=i/14*Math.PI*2+.22;
  if(Math.sin(a)>.42) continue; // keep the camera side clear
  const hgt=.34+((i*37)%10)/10*.55;
  const crys=new THREE.Mesh(new THREE.OctahedronGeometry(.15),
    new THREE.MeshStandardMaterial({ color:i%2?0x54d8ff:0xffb8ec, roughness:.15, metalness:.2,
      emissive:i%2?0x1e6e9e:0x9e2e7a, emissiveIntensity:.85, transparent:true, opacity:.95 }));
  crys.scale.y=hgt*2.6;
  crys.position.set(Math.cos(a)*8.05, hgt*.5, Math.sin(a)*8.05);
  crys.rotation.z=Math.cos(a)*.24; crys.rotation.x=-Math.sin(a)*.24;
  island.add(crys);
  floaters.push({ m:crys, y:crys.position.y, ph:i*1.7, sp:.9, rs:.25 });
}
// distant silhouette isles on the horizon
[[-38,-52,5.5],[34,-56,7],[-8,-64,8],[-58,-30,4.5],[56,-34,5]].forEach(p=>{
  const g=new THREE.Group();
  const top=new THREE.Mesh(new THREE.CylinderGeometry(p[2],p[2]*.82,.9,9),
    new THREE.MeshStandardMaterial({ color:0x4a3566, roughness:1, flatShading:true }));
  const under=new THREE.Mesh(new THREE.ConeGeometry(p[2]*.78,p[2]*1.15,8),
    new THREE.MeshStandardMaterial({ color:0x3a2a54, roughness:1, flatShading:true }));
  under.rotation.x=Math.PI; under.position.y=-p[2]*.62;
  const spire=new THREE.Mesh(new THREE.OctahedronGeometry(p[2]*.17),
    new THREE.MeshStandardMaterial({ color:0xffd9a0, emissive:0x8a5210, emissiveIntensity:.7, roughness:.3 }));
  spire.scale.y=2.4; spire.position.y=p[2]*.42;
  g.add(top,under,spire);
  g.position.set(p[0],-4.5+Math.random()*2.5,p[1]);
  scene.add(g);
  floaters.push({ m:g, y:g.position.y, ph:Math.random()*7, sp:.16, rs:.01 });
});

// aether motes
const MOTES = 420, motePos = new Float32Array(MOTES*3);
for(let i=0;i<MOTES;i++){ motePos[i*3]=(Math.random()-.5)*30; motePos[i*3+1]=Math.random()*11-2; motePos[i*3+2]=(Math.random()-.5)*24; }
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos,3));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color:0xffd9a0, size:.085,
  transparent:true, opacity:.85, depthWrite:false, blending:THREE.AdditiveBlending }));
scene.add(motes);

// burst particles (impacts, deaths, spells)
const bursts = [];
function burst(pos, color, n, speed, size, life, gravity){
  const cnt = n||46, posArr = new Float32Array(cnt*3), vel = [];
  for(let i=0;i<cnt;i++){
    posArr[i*3]=pos.x; posArr[i*3+1]=pos.y; posArr[i*3+2]=pos.z;
    const th=Math.random()*Math.PI*2, ph=Math.acos(2*Math.random()-1), sp=(speed||3.4)*(.35+Math.random()*.85);
    vel.push([Math.sin(ph)*Math.cos(th)*sp, Math.cos(ph)*sp + 1.2, Math.sin(ph)*Math.sin(th)*sp]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr,3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size:size||.13,
    transparent:true, opacity:1, depthWrite:false, blending:THREE.AdditiveBlending }));
  scene.add(pts);
  bursts.push({ pts, vel, t:0, life:life||.75, gravity:gravity===undefined?-4.5:gravity });
}
function updateBursts(dt){
  for(let i=bursts.length-1;i>=0;i--){ const b=bursts[i]; b.t+=dt;
    const arr=b.pts.geometry.attributes.position.array;
    for(let j=0;j<b.vel.length;j++){
      b.vel[j][1] += b.gravity*dt;
      arr[j*3]+=b.vel[j][0]*dt; arr[j*3+1]+=b.vel[j][1]*dt; arr[j*3+2]+=b.vel[j][2]*dt;
    }
    b.pts.geometry.attributes.position.needsUpdate = true;
    b.pts.material.opacity = Math.max(0, 1-b.t/b.life);
    if(b.t>=b.life){ scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(i,1); }
  }
}
// expanding shockwave rings
const rings = [];
function shockwave(pos, color, maxR){
  const m = new THREE.Mesh(new THREE.RingGeometry(.86,1,44),
    new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.9, side:THREE.DoubleSide, depthWrite:false }));
  m.rotation.x = -Math.PI/2; m.position.copy(pos); m.position.y = Math.max(.06, pos.y-0.9);
  scene.add(m); rings.push({ m, t:0, maxR:maxR||2.6 });
}
function updateRings(dt){
  for(let i=rings.length-1;i>=0;i--){ const r=rings[i]; r.t+=dt*1.7;
    const s = .3 + r.t*r.maxR; r.m.scale.set(s,s,s);
    r.m.material.opacity = Math.max(0,.9*(1-r.t));
    if(r.t>=1){ scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i,1); }
  }
}

// impact flash sprite (additive, scales up and fades)
function flashAt(pos, color, scale){
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({ map:getGlowTex(), color,
    transparent:true, opacity:.95, depthWrite:false, blending:THREE.AdditiveBlending }));
  sp.position.copy(pos); sp.scale.setScalar((scale||2.4)*.4);
  scene.add(sp);
  tween(.38,k=>{ sp.scale.setScalar((scale||2.4)*(.4+k*1.15));
    sp.material.opacity=.95*(1-k); },
    ()=>{ scene.remove(sp); sp.material.dispose(); });
}
// summoning: double rune ring + rising aether motes + flash
function summonFx(pos, hue){
  const col=new THREE.Color().setHSL(hue/360,.92,.66);
  shockwave(pos, 0xffd76e, 2.5);
  setTimeout(()=>shockwave(pos, col.getHex(), 1.7), 130);
  const base=pos.clone(); base.y-=.95;
  burst(base, col, 46, 1.5, .13, 1.05, 3.4);       // motes rise
  burst(base, 0xffe9a8, 26, 2.4, .11, .8, 2.2);
  flashAt(pos.clone().add(new THREE.Vector3(0,.25,0)), col.getHex(), 3.1);
}
// death: card shatters into spinning shards
function shardBurst(pos, hue){
  const col=new THREE.Color().setHSL(hue/360,.8,.6);
  for(let i=0;i<16;i++){
    const m=new THREE.Mesh(new THREE.TetrahedronGeometry(.13+Math.random()*.15),
      new THREE.MeshBasicMaterial({ color:i%3?col.getHex():0xffd76e,
        transparent:true, opacity:.96 }));
    m.position.copy(pos);
    scene.add(m);
    const vx=(Math.random()-.5)*5.4, vy=2.2+Math.random()*3.2, vz=(Math.random()-.5)*5.4;
    const rx=(Math.random()-.5)*11, rz=(Math.random()-.5)*11;
    const p0=pos.clone();
    tween(.95,k=>{
      m.position.set(p0.x+vx*k, p0.y+vy*k-4.6*k*k, p0.z+vz*k);
      m.rotation.x=rx*k; m.rotation.z=rz*k;
      m.material.opacity=.96*(1-k*k);
    },()=>{ scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
  }
}
// victory confetti (DOM pieces raining over the arena)
function confettiRain(){
  const colors=['#ffd76e','#54d8ff','#ff8fd2','#8dffb0','#c45cff','#fff3c8'];
  for(let i=0;i<90;i++){
    const el=document.createElement('div');
    el.className='confetti';
    el.style.left=(Math.random()*100)+'vw';
    el.style.background=colors[i%colors.length];
    el.style.animationDelay=(Math.random()*1.6)+'s';
    el.style.animationDuration=(2.6+Math.random()*1.8)+'s';
    el.style.transform=`rotate(${Math.random()*360}deg)`;
    document.body.appendChild(el);
    setTimeout(()=>el.remove(), 5200);
  }
}

// ---------------- card meshes ----------------
const CARD_W = 1.62, CARD_H = 2.28;
const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H);
const glowGeo = new THREE.PlaneGeometry(CARD_W*1.34, CARD_H*1.28);
let glowTex = null;
function getGlowTex(){
  if(glowTex) return glowTex;
  const cv=document.createElement('canvas'); cv.width=cv.height=256;
  const ctx=cv.getContext('2d');
  const g=ctx.createRadialGradient(128,128,30,128,128,128);
  g.addColorStop(0,'rgba(255,255,255,.95)'); g.addColorStop(.62,'rgba(255,255,255,.42)');
  g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g; ctx.fillRect(0,0,256,256);
  glowTex=new THREE.CanvasTexture(cv); return glowTex;
}
function makeCardMesh(card, faceUp){
  const g = new THREE.Group();
  const glow = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ color:0xffd76e, map:getGlowTex(),
    transparent:true, opacity:0, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide }));
  glow.position.z = -0.03; g.add(glow);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(CARD_W, CARD_H, 0.055),
    new THREE.MeshStandardMaterial({ color:0x2a1a4a, roughness:.55, metalness:.35 }));
  edge.castShadow = true; g.add(edge);
  const front = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({
    map:faceTexture(card, card.atk||0, card.hp||0, false), transparent:true }));
  front.position.z = 0.031; g.add(front);
  const back = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ map:getBackTexture(), transparent:true }));
  back.position.z = -0.031; back.rotation.y = Math.PI; g.add(back);
  const aegisRing = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.032, 10, 44),
    new THREE.MeshBasicMaterial({ color:0xaef2ff, transparent:true, opacity:0, depthWrite:false }));
  aegisRing.position.z = 0.06; g.add(aegisRing);
  g.userData = { glow, front, back, aegisRing, edge };
  if(!faceUp) g.rotation.y = Math.PI;
  scene.add(g);
  return g;
}
function refreshFace(ent){
  ent.mesh.userData.front.material.map =
    faceTexture(ent.card, ent.atk, Math.max(0,ent.hp), ent.hp < ent.maxHp);
  ent.mesh.userData.front.material.needsUpdate = true;
  ent.mesh.userData.aegisRing.material.opacity = ent.aegis ? .6 : 0;
}

// tweens: {obj fields via fn(t)} simple list
const tweens = [];
function tween(dur, fn, done, ease){
  tweens.push({ t:0, dur, fn, done, ease:ease||(x=>1-Math.pow(1-x,3)) });
}
function updateTweens(dt){
  for(let i=tweens.length-1;i>=0;i--){ const tw=tweens[i]; tw.t+=dt;
    const k=Math.min(1, tw.t/tw.dur); tw.fn(tw.ease(k));
    if(k>=1){ tweens.splice(i,1); if(tw.done) tw.done(); } }
}
function moveMesh(mesh, to, dur, done, arc){
  const from = mesh.position.clone(), fromR = mesh.rotation.clone();
  tween(dur||.55, k=>{
    mesh.position.lerpVectors(from, to.pos, k);
    if(arc) mesh.position.y += Math.sin(k*Math.PI)*arc;
    mesh.rotation.x = fromR.x + (to.rot.x-fromR.x)*k;
    mesh.rotation.y = fromR.y + (to.rot.y-fromR.y)*k;
    mesh.rotation.z = fromR.z + (to.rot.z-fromR.z)*k;
    const s = (to.scale||1); const fs = mesh.userData.fromScale||1;
    mesh.scale.setScalar(fs + (s-fs)*k);
  }, done);
  mesh.userData.fromScale = mesh.scale.x;
}

// ---------------- game state ----------------
const S = {
  screen:'title', turn:1, active:'player', busy:false, over:false,
  player:null, enemy:null, selected:null, spellPending:null, hover:null,
  stats:{ damage:0 }, fatigue:{ player:0, enemy:0 },
};
function newSide(isPlayer){
  return { isPlayer, hp:30, maxHp:30, mana:0, maxMana:0, deck:[], hand:[], board:[] };
}
let uid = 1;
function makeEnt(card, owner){
  return { uid:uid++, card, owner, atk:card.atk||0, hp:card.hp||0, maxHp:card.hp||0,
    kw:new Set(card.kw||[]), aegis:(card.kw||[]).includes('aegis'),
    ready:false, attacked:false, mesh:null, zone:'deck', dead:false };
}
function shuffled(arr){ const a=arr.slice();
  for(let i=a.length-1;i>0;i--){ const j=Math.random()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a; }

const $ = id => document.getElementById(id);
const logLines = [];
function log(html){
  let icon='◆', cls='lgInfo';
  if(/falls|fatigue|strikes|clashes|scorches/.test(html)){ icon='⚔'; cls='lgHit'; }
  else if(/restores|heals/.test(html)){ icon='✚'; cls='lgHeal'; }
  else if(/plays|play|swoops|guards/.test(html)){ icon='✦'; cls='lgPlay'; }
  else if(/draw/.test(html)){ icon='🂠'; cls='lgDraw'; }
  logLines.unshift(`<span class="lgRow ${cls}"><i>${icon}</i>${html}</span>`);
  if(logLines.length>6) logLines.pop();
  $('logLines').innerHTML = logLines.join('');
}
let toastTimer = null;
function toast(msg){
  const t=$('toast'); t.textContent=msg; t.style.opacity=1;
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.style.opacity=0, 2100);
}
function banner(msg){
  const b=$('banner');
  b.innerHTML=`<span class="bannerRibbon">${msg}</span>`;
  b.classList.toggle('enemy', msg==='ENEMY TURN');
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  setTimeout(()=>b.classList.remove('show'), 1350);
}
function floatText(worldPos, text, color, size){
  const v = worldPos.clone().project(camera);
  const x = (v.x*.5+.5)*window.innerWidth, y = (-v.y*.5+.5)*window.innerHeight;
  const el = document.createElement('div');
  el.className='floatTxt'; el.textContent=text;
  el.style.left=x+'px'; el.style.top=y+'px';
  el.style.color=color||'#fff'; el.style.fontSize=(size||40)+'px';
  document.body.appendChild(el);
  setTimeout(()=>el.remove(), 1200);
}
let shake = 0;
function updateHud(){
  const p=S.player, e=S.enemy; if(!p) return;
  $('playerHp').textContent = Math.max(0,p.hp);
  $('enemyHp').textContent = Math.max(0,e.hp);
  const hpBar=(id,side)=>{
    const el=$(id), frac=Math.max(0,side.hp)/side.maxHp;
    el.style.width=(frac*100)+'%';
    el.className='hpFill'+(frac<=.25?' crit':frac<=.5?' low':'');
  };
  hpBar('playerHpFill',p); hpBar('enemyHpFill',e);
  $('playerHandCount').textContent = 'Hand '+p.hand.length;
  $('enemyHandCount').textContent = 'Hand '+e.hand.length;
  $('playerDeckCount').textContent = 'Deck '+p.deck.length;
  $('enemyDeckCount').textContent = 'Deck '+e.deck.length;
  $('turnInfo').textContent = 'TURN '+S.turn+(S.active==='player'?' · YOUR MOVE':' · ENEMY');
  let cry='';
  for(let i=0;i<Math.max(1,p.maxMana);i++)
    cry += `<span class="${i<p.mana?'cryOn':'cryOff'}">◆</span>`;
  $('manaCrystals').innerHTML = cry;
  $('manaNum').textContent = p.mana+' / '+p.maxMana;
  const myTurn = S.screen==='battle' && S.active==='player' && !S.busy && !S.over;
  $('endTurn').classList.toggle('disabled', !myTurn);
  // pulse END TURN when nothing affordable / no attacks remain
  const nothingLeft = myTurn && !S.selected && !S.spellPending &&
    !p.hand.some(c=>c.card.cost<=p.mana && (c.card.spell || p.board.length<5)) &&
    !p.board.some(canAttack);
  $('endTurn').classList.toggle('pulse', nothingLeft);
  const targeting = !!(S.selected || S.spellPending);
  $('enemyPortrait').classList.toggle('targetable', targeting && canTargetHero('enemy'));
  $('playerPortrait').classList.toggle('targetable', !!(S.spellPending && S.spellPending.card.spell==='bolt'));
}

// ---------------- layout ----------------
function boardSlot(side, i, count){
  const spacing = count>4 ? 2.05 : 2.35;
  return { pos:new THREE.Vector3((i-(count-1)/2)*spacing, 1.32, side.isPlayer?1.75:-2.05),
           rot:new THREE.Euler(-0.30, 0, 0), scale:1.17 };
}
function handSlot(side, i, count){
  if(side.isPlayer){
    const spread = Math.min(1.55, 7.6/Math.max(1,count));
    const x = (i-(count-1)/2)*spread;
    return { pos:new THREE.Vector3(x+0.55, 1.28+Math.abs(i-(count-1)/2)*-0.05, 6.15-Math.abs(i-(count-1)/2)*0.16),
             rot:new THREE.Euler(-0.50, 0, (i-(count-1)/2)*-0.055), scale:1.06 };
  }
  const spread = Math.min(1.05, 5.6/Math.max(1,count));
  const x = (i-(count-1)/2)*spread;
  return { pos:new THREE.Vector3(x, 2.05, -6.1), rot:new THREE.Euler(0.42, Math.PI, (i-(count-1)/2)*0.05), scale:.82 };
}
function layoutSide(side, animate){
  side.board.forEach((ent,i)=>{
    const slot = boardSlot(side,i,side.board.length);
    ent.home = slot;
    if(animate===false){ ent.mesh.position.copy(slot.pos); ent.mesh.rotation.set(slot.rot.x,slot.rot.y,slot.rot.z); ent.mesh.scale.setScalar(slot.scale||1); }
    else moveMesh(ent.mesh, slot, .5);
  });
  side.hand.forEach((ent,i)=>{
    const slot = handSlot(side,i,side.hand.length);
    ent.home = slot;
    if(animate===false){ ent.mesh.position.copy(slot.pos); ent.mesh.rotation.set(slot.rot.x,slot.rot.y,slot.rot.z); ent.mesh.scale.setScalar(slot.scale); }
    else moveMesh(ent.mesh, slot, .5, null, .35);
  });
}
function layoutAll(animate){ layoutSide(S.player,animate); layoutSide(S.enemy,animate); refreshGlows(); }

function playable(ent){
  return S.screen==='battle' && S.active==='player' && !S.busy && !S.over &&
    ent.owner==='player' && ent.zone==='hand' && ent.card.cost<=S.player.mana &&
    (ent.card.spell || S.player.board.length<5);
}
function canAttack(ent){
  return ent.zone==='board' && ent.ready && !ent.attacked && ent.atk>0;
}
function refreshGlows(){
  if(!S.player) return;
  const all=[...S.player.hand,...S.player.board,...S.enemy.board];
  for(const ent of all){
    const g=ent.mesh.userData.glow; let op=0, col=0xffd76e;
    if(S.selected===ent){ op=.8; col=0xffe27a; }
    else if(S.hover===ent){ op=.62; col=0xfff3c8; }
    else if(playable(ent)){ op=.42+.2*Math.sin(performance.now()/260); col=0x54d8ff; }
    else if(S.active==='player' && ent.owner==='player' && canAttack(ent) && !S.busy){ op=.42; col=0x8dffb0; }
    else if((S.selected||S.spellPending) && isValidTarget(ent)){ op=.72; col=0xff5d5d; }
    g.material.opacity=op; g.material.color.setHex(col);
  }
}

// ---------------- rules engine ----------------
function clearEntities(){
  for(const side of [S.player,S.enemy]) if(side)
    for(const ent of [...side.hand,...side.board]) if(ent.mesh) scene.remove(ent.mesh);
}
function setupGame(staged){
  clearEntities();
  S.player=newSide(true); S.enemy=newSide(false);
  S.turn=1; S.active='player'; S.busy=false; S.over=false;
  S.selected=null; S.spellPending=null; S.stats={damage:0};
  S.fatigue={player:0,enemy:0}; logLines.length=0;
  for(const side of [S.player,S.enemy]){
    side.deck = shuffled(DECK_LIST).map(id=>makeEnt(BY_ID[id], side.isPlayer?'player':'enemy'));
    side.maxMana = 1; side.mana = 1;
  }
  for(let i=0;i<4;i++){ drawCard(S.player,true); drawCard(S.enemy,true); }
  if(staged) stageBattle();
  layoutAll(false); updateHud();
}
function drawCard(side, silent){
  if(!side.deck.length){
    const who = side.isPlayer?'player':'enemy';
    S.fatigue[who]++;
    damageHero(side, S.fatigue[who], 'Fatigue');
    log(`<b>${side.isPlayer?'You':'Seraphine'}</b> take ${S.fatigue[who]} fatigue damage!`);
    return null;
  }
  const ent = side.deck.pop();
  ent.zone='hand';
  ent.mesh = makeCardMesh(ent.card, side.isPlayer);
  const from = side.isPlayer ? new THREE.Vector3(-6.9,1.7,3.3) : new THREE.Vector3(6.9,1.7,-3.4);
  ent.mesh.position.copy(from);
  ent.mesh.rotation.set(-.5, side.isPlayer?0:Math.PI, .4);
  ent.mesh.scale.setScalar(.4);
  side.hand.push(ent);
  if(!silent){
    AudioSys.draw(); layoutSide(side);
    // card spins out of the deck crystal with a sparkle trail
    const m=ent.mesh, y0=m.rotation.y;
    tween(.55,k=>{ m.rotation.y=y0+Math.sin(k*Math.PI)*1.5; });
    const tt=setInterval(()=>burst(m.position,0xaee6ff,2,.4,.09,.4,0),40);
    setTimeout(()=>clearInterval(tt),560);
    flashAt(from, side.isPlayer?0x54d8ff:0xff5d7a, 1.9);
  }
  updateHud();
  return ent;
}
function removeFrom(arr, ent){ const i=arr.indexOf(ent); if(i>=0) arr.splice(i,1); }

function playCreature(side, ent, done){
  side.mana -= ent.card.cost;
  removeFrom(side.hand, ent);
  ent.zone='board';
  ent.ready = ent.kw.has('swift');
  side.board.push(ent);
  if(!side.isPlayer){ // flip face up
    const r=ent.mesh.rotation.y;
    tween(.45,k=>{ ent.mesh.rotation.y = r + (0-r)*k; });
  }
  refreshFace(ent);
  AudioSys.play();
  // summoning circle ignites where the creature lands
  const slot=boardSlot(side, side.board.length-1, side.board.length);
  summonFx(slot.pos.clone(), ent.card.hue);
  setTimeout(()=>summonFx(ent.mesh.position.clone(), ent.card.hue), 300);
  log(`<b>${side.isPlayer?'You play':'Seraphine plays'}</b> ${ent.card.name}.`);
  layoutAll();
  updateHud();
  setTimeout(()=>done&&done(), 560);
}
function castSpell(side, ent, target, done){
  side.mana -= ent.card.cost;
  removeFrom(side.hand, ent);
  ent.zone='gone';
  const foe = side.isPlayer?S.enemy:S.player;
  const finish=()=>{
    burst(ent.mesh.position, 0xffd76e, 60, 4.4, .14, .8);
    scene.remove(ent.mesh); layoutAll(); updateHud(); checkWin();
    setTimeout(()=>done&&done(), 420);
  };
  // card flies to center and flashes
  const center={ pos:new THREE.Vector3(0,3.1,side.isPlayer?1.2:-1.6),
    rot:new THREE.Euler(-.25,0,0), scale:1.35 };
  if(!side.isPlayer) tween(.45,k=>{ ent.mesh.rotation.y = Math.PI*(1-k); });
  moveMesh(ent.mesh, center, .5, ()=>{
    AudioSys.spell();
    const sp=ent.card.spell;
    if(sp==='bolt' && target){
      projectile(ent.mesh.position, targetPos(target), 0xffd76e, ()=>{
        if(target==='enemyHero'||target==='playerHero') damageHero(target==='enemyHero'?S.enemy:S.player, ent.card.dmg, ent.card.name);
        else damageCreature(target, ent.card.dmg, ent.card.name);
        finish();
      });
    } else if(sp==='heal'){
      healHero(side, ent.card.dmg);
      burst(heroPos(side), 0x8dffb0, 60, 3, .14, 1, 2.5);
      AudioSys.heal(); drawCard(side);
      log(`<b>${ent.card.name}</b> restores ${ent.card.dmg} Health.`);
      finish();
    } else if(sp==='draw'){
      drawCard(side); setTimeout(()=>drawCard(side),180);
      log(`<b>${ent.card.name}</b> — ${side.isPlayer?'you draw':'Seraphine draws'} 2 cards.`);
      finish();
    } else if(sp==='aoe'){
      shockwave(new THREE.Vector3(0,1.2,foe.isPlayer?1.75:-2.05), 0xff5dd2, 6.5);
      burst(new THREE.Vector3(0,2,foe.isPlayer?1.75:-2.05), 0xff5dd2, 110, 6, .15, .9);
      shake=Math.max(shake,.35); AudioSys.hit();
      [...foe.board].forEach(c=>damageCreature(c, ent.card.dmg, ent.card.name));
      log(`<b>${ent.card.name}</b> scorches the enemy line!`);
      finish();
    } else finish();
  }, 1.1);
  layoutSide(side); updateHud();
}
function heroPos(side){ return side.isPlayer ? new THREE.Vector3(-6.9,1.9,3.3) : new THREE.Vector3(6.9,1.9,-3.4); }
function targetPos(t){
  if(t==='enemyHero') return heroPos(S.enemy);
  if(t==='playerHero') return heroPos(S.player);
  return t.mesh.position.clone().add(new THREE.Vector3(0,.3,0));
}
function projectile(from, to, color, done){
  const orb=new THREE.Mesh(new THREE.SphereGeometry(.17,14,14),
    new THREE.MeshBasicMaterial({ color }));
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({ map:getGlowTex(), color,
    transparent:true, opacity:.9, depthWrite:false, blending:THREE.AdditiveBlending }));
  glow.scale.setScalar(1.5); orb.add(glow);
  orb.position.copy(from); scene.add(orb);
  const mid=from.clone().add(to).multiplyScalar(.5); mid.y+=1.6;
  tween(.42,k=>{
    const a=from.clone().lerp(mid,k), b=mid.clone().lerp(to,k);
    orb.position.copy(a.lerp(b,k));
    burst(orb.position, color, 3, .55, .11, .45, 0);
  },()=>{ scene.remove(orb); flashAt(to,color,3); burst(to,color,52,3.9,.14,.65);
    shockwave(to,color,2.1); done&&done(); },
  x=>x*x*(3-2*x));
}
function damageHero(side, dmg, source){
  if(dmg<=0 || S.over) return;
  side.hp-=dmg;
  const flash=$('hurtFlash');
  flash.style.background = side.isPlayer
    ? 'radial-gradient(ellipse at center, transparent 42%, rgba(255,30,50,.62) 100%)'
    : 'radial-gradient(ellipse at center, transparent 48%, rgba(255,180,60,.5) 100%)';
  flash.style.opacity=1;
  setTimeout(()=>flash.style.opacity=0,150);
  const bar=$(side.isPlayer?'playerBar':'enemyBar');
  bar.classList.remove('hitShake'); void bar.offsetWidth; bar.classList.add('hitShake');
  if(!side.isPlayer) S.stats.damage+=dmg;
  floatText(heroPos(side), '-'+dmg, '#ff5d6d', 46);
  burst(heroPos(side), 0xff5d6d, 42, 3.4, .13, .7);
  shake=Math.max(shake,.28); AudioSys.hit();
  updateHud(); checkWin();
}
function healHero(side, amt){
  const real=Math.min(amt, side.maxHp-side.hp);
  side.hp+=real;
  floatText(heroPos(side), '+'+real, '#8dffb0', 42);
  updateHud();
}
function damageCreature(ent, dmg, source){
  if(ent.dead || dmg<=0) return;
  if(ent.aegis){
    ent.aegis=false; refreshFace(ent);
    floatText(ent.mesh.position.clone().add(new THREE.Vector3(0,1,0)), 'AEGIS!', '#aef2ff', 34);
    burst(ent.mesh.position, 0xaef2ff, 36, 3, .12, .6);
    AudioSys.spell(); return;
  }
  ent.hp-=dmg; refreshFace(ent);
  floatText(ent.mesh.position.clone().add(new THREE.Vector3(0,1.05,0)), '-'+dmg, '#ffb340', 42);
  burst(ent.mesh.position, 0xff8a4d, 34, 3.2, .12, .6);
  // hit flash
  const m=ent.mesh; tween(.3,k=>{ const s=1+Math.sin(k*Math.PI)*.09; m.scale.setScalar(s); },
    ()=>m.scale.setScalar(1));
  if(ent.hp<=0) killCreature(ent);
}
function killCreature(ent){
  ent.dead=true;
  const side = ent.owner==='player'?S.player:S.enemy;
  removeFrom(side.board, ent); ent.zone='gone';
  if(S.selected===ent) S.selected=null;
  AudioSys.death();
  flashAt(ent.mesh.position, 0xffffff, 2.9);
  shardBurst(ent.mesh.position.clone(), ent.card.hue);
  burst(ent.mesh.position, new THREE.Color().setHSL(ent.card.hue/360,.85,.65), 80, 4.6, .15, 1);
  shockwave(ent.mesh.position, 0xffffff, 2.4);
  log(`<b>${ent.card.name}</b> falls from the sky.`);
  const m=ent.mesh, y0=m.position.y;
  tween(.65,k=>{ m.position.y=y0-k*2.6; m.rotation.x=-.3-k*1.5; m.scale.setScalar(1-k*.55); },
    ()=>scene.remove(m));
  setTimeout(()=>layoutAll(), 240);
}
function guardsOf(side){ return side.board.filter(c=>c.kw.has('guard') && !c.dead); }
function canTargetHero(who){
  const side = who==='enemy'?S.enemy:S.player;
  if(S.spellPending) return S.spellPending.card.spell==='bolt';
  if(S.selected) return guardsOf(side).length===0;
  return false;
}
function isValidTarget(ent){
  if(ent.zone!=='board' || ent.dead) return false;
  if(S.spellPending) return S.spellPending.card.spell==='bolt';
  if(S.selected){
    if(ent.owner==='player') return false;
    const g=guardsOf(S.enemy);
    return g.length===0 || g.includes(ent);
  }
  return false;
}
function attack(attacker, target, done){
  attacker.attacked=true;
  const home=attacker.home.pos.clone();
  const tp=targetPos(target);
  const dir=tp.clone().sub(home); dir.y=0; dir.normalize();
  const lunge=tp.clone().sub(dir.multiplyScalar(1.15)); lunge.y=home.y+.35;
  AudioSys.attack();
  const trailCol=new THREE.Color().setHSL(attacker.card.hue/360,.92,.68);
  const trailTimer=setInterval(()=>
    burst(attacker.mesh.position, trailCol, 3, .45, .15, .42, 0), 26);
  moveMesh(attacker.mesh, {pos:lunge, rot:attacker.home.rot, scale:1.16}, .30, ()=>{
    clearInterval(trailTimer);
    shake=Math.max(shake,.34);
    flashAt(tp, 0xffe9a8, 3.4);
    burst(tp, 0xffd76e, 64, 4.6, .15, .7);
    burst(tp, trailCol, 34, 3.2, .13, .6);
    shockwave(tp, 0xffb340, 2.7);
    if(target==='enemyHero'||target==='playerHero'){
      damageHero(target==='enemyHero'?S.enemy:S.player, attacker.atk, attacker.card.name);
      log(`<b>${attacker.card.name}</b> strikes ${target==='enemyHero'?'Seraphine':'you'} for ${attacker.atk}!`);
    } else {
      log(`<b>${attacker.card.name}</b> clashes with <b>${target.card.name}</b>.`);
      const retaliation=target.atk;
      damageCreature(target, attacker.atk, attacker.card.name);
      if(retaliation>0) damageCreature(attacker, retaliation, target.card.name);
    }
    if(attacker.kw.has('drain') && attacker.atk>0 && !attacker.dead)
      healHero(attacker.owner==='player'?S.player:S.enemy, attacker.atk);
    moveMesh(attacker.mesh, attacker.home, .42, ()=>{ layoutAll(); updateHud(); done&&done(); }, .8);
  }, .55);
  refreshGlows(); updateHud();
}
function checkWin(){
  if(S.over || S.screen!=='battle') return;
  if(S.enemy.hp<=0) endGame(true);
  else if(S.player.hp<=0) endGame(false);
}
function endGame(won){
  S.over=true; S.busy=true; S.selected=null; S.spellPending=null;
  setTimeout(()=>{
    S.screen='end';
    $('winTitle').classList.toggle('hidden', !won);
    $('loseTitle').classList.toggle('hidden', won);
    $('endSub').textContent = won
      ? "The Storm Sovereign's crown shatters over the isles. The sky is yours."
      : 'Seraphine keeps her throne... this time. The isles still believe in you.';
    $('statTurns').textContent=S.turn;
    $('statDamage').textContent=S.stats.damage;
    $('statHp').textContent=Math.max(0,S.player.hp);
    $('endScreen').classList.remove('hidden');
    $('endScreen').classList.toggle('defeat', !won);
    $('endCrown').textContent = won ? '🏆' : '👑';
    if(won){ AudioSys.win(); confettiRain();
      for(let i=0;i<11;i++) setTimeout(()=>{
        const pos=new THREE.Vector3((Math.random()-.5)*13, 4.2+Math.random()*3.4, -2.5+Math.random()*4.5);
        const col=[0xffd76e,0x54d8ff,0xff8fd2,0x8dffb0,0xc45cff][i%5];
        flashAt(pos, col, 4.2);
        burst(pos, col, 110, 5.6, .16, 1.35, -2.6);
        burst(pos, 0xfff3c8, 40, 3.4, .12, 1.1, -2.2);
      }, i*260);
    } else { AudioSys.lose();
      document.body.classList.add('darkened');
      setTimeout(()=>document.body.classList.remove('darkened'), 2600);
    }
    updateHud();
  }, 900);
}
function startTurn(side){
  side.maxMana=Math.min(10, side.maxMana+1);
  side.mana=side.maxMana;
  side.board.forEach(c=>{ c.ready=true; c.attacked=false; });
  drawCard(side);
  layoutAll(); updateHud();
}
function endPlayerTurn(){
  if(S.screen!=='battle'||S.active!=='player'||S.busy||S.over) return;
  S.selected=null; S.spellPending=null; S.active='enemy'; S.busy=true;
  banner('ENEMY TURN'); AudioSys.turn(); updateHud(); refreshGlows();
  setTimeout(aiTurn, 1050);
}
const wait = ms => new Promise(r=>setTimeout(r,ms));
async function aiTurn(){
  const ai=S.enemy;
  startTurn(ai);
  await wait(450);
  // play phase: greedy, spells with judgement
  let guard=0;
  while(!S.over && guard++<8){
    const options=ai.hand.filter(c=>c.card.cost<=ai.mana &&
      (c.card.spell || ai.board.length<5));
    if(!options.length) break;
    options.sort((a,b)=>b.card.cost-a.card.cost);
    let pick=null, target=null;
    for(const c of options){
      if(!c.card.spell){ pick=c; break; }
      if(c.card.spell==='aoe' && S.player.board.length>=2){ pick=c; break; }
      if(c.card.spell==='bolt'){
        const killable=S.player.board.filter(x=>x.hp<=c.card.dmg)
          .sort((a,b)=>b.atk-a.atk)[0];
        if(killable){ pick=c; target=killable; break; }
        if(S.player.hp<=c.card.dmg+2){ pick=c; target='playerHero'; break; }
      }
      if(c.card.spell==='heal' && ai.hp<=18){ pick=c; break; }
      if(c.card.spell==='draw' && ai.hand.length<=4){ pick=c; break; }
    }
    if(!pick) break;
    await new Promise(res=> pick.card.spell ? castSpell(ai,pick,target,res) : playCreature(ai,pick,res));
    await wait(220);
  }
  // attack phase
  guard=0;
  while(!S.over && guard++<8){
    const attackers=ai.board.filter(canAttack).sort((a,b)=>b.atk-a.atk);
    if(!attackers.length) break;
    const atk=attackers[0];
    const guards=guardsOf(S.player);
    let target;
    if(guards.length) target=guards.sort((a,b)=>a.hp-b.hp)[0];
    else {
      const trade=S.player.board.filter(c=>c.hp<=atk.atk && c.atk>=3)
        .sort((a,b)=>b.atk-a.atk)[0];
      target = (trade && Math.random()<.75) ? trade : 'playerHero';
    }
    await new Promise(res=>attack(atk,target,res));
    await wait(220);
  }
  if(S.over) return;
  S.turn++; S.active='player'; S.busy=false;
  banner('YOUR TURN'); AudioSys.turn();
  startTurn(S.player);
  toast('Your turn — play cards, then attack!');
  refreshGlows(); updateHud();
}

// ---------------- input ----------------
const raycaster=new THREE.Raycaster();
const pointer=new THREE.Vector2();
let mouseX=0, mouseY=0;
function pickEnt(ev){
  pointer.x=(ev.clientX/window.innerWidth)*2-1;
  pointer.y=-(ev.clientY/window.innerHeight)*2+1;
  raycaster.setFromCamera(pointer,camera);
  const meshes=[];
  for(const side of [S.player,S.enemy]) if(side)
    for(const ent of [...side.hand,...side.board]){
      ent.mesh.traverse(o=>{ if(o.isMesh){ o.userData.ent=ent; meshes.push(o); } });
    }
  const hits=raycaster.intersectObjects(meshes,false);
  return hits.length?hits[0].object.userData.ent:null;
}
canvas.addEventListener('pointermove', ev=>{
  mouseX=(ev.clientX/window.innerWidth)*2-1;
  mouseY=(ev.clientY/window.innerHeight)*2-1;
  if(S.screen!=='battle') return;
  const ent=pickEnt(ev);
  if(ent!==S.hover){
    if(S.hover && S.hover.zone==='hand' && S.hover.owner==='player' && S.hover.home)
      moveMesh(S.hover.mesh, S.hover.home, .28);
    S.hover=ent;
    if(ent && ent.zone==='hand' && ent.owner==='player'){
      const h=ent.home;
      moveMesh(ent.mesh, { pos:new THREE.Vector3(h.pos.x, h.pos.y+.62, h.pos.z-.55),
        rot:new THREE.Euler(-.34,0,0), scale:1.34 }, .26);
      AudioSys.ensure(); AudioSys.select();
    }
    canvas.style.cursor = ent ? 'pointer' : 'default';
  }
});
function tryPlayFromHand(ent){
  if(!playable(ent)){
    if(ent.card.cost>S.player.mana) toast('Not enough Aether!');
    else if(!ent.card.spell && S.player.board.length>=5) toast('Your board is full!');
    AudioSys.error(); return;
  }
  S.hover=null;
  if(ent.card.spell==='bolt'){
    S.spellPending=ent; S.selected=null;
    toast('Choose a target for Skyfall Bolt'); AudioSys.select();
    refreshGlows(); updateHud(); return;
  }
  S.busy=true; updateHud();
  const done=()=>{ S.busy=false; refreshGlows(); updateHud(); };
  if(ent.card.spell) castSpell(S.player, ent, null, done);
  else playCreature(S.player, ent, done);
}
canvas.addEventListener('pointerdown', ev=>{
  AudioSys.ensure();
  if(S.screen!=='battle' || S.active!=='player' || S.busy || S.over) return;
  const ent=pickEnt(ev);
  // resolve pending spell / attack target first
  if(S.spellPending){
    if(ent && isValidTarget(ent)){
      const sp=S.spellPending; S.spellPending=null; S.busy=true; updateHud();
      castSpell(S.player, sp, ent, ()=>{ S.busy=false; refreshGlows(); updateHud(); });
    } else if(!ent){ S.spellPending=null; toast('Spell cancelled'); refreshGlows(); updateHud(); }
    return;
  }
  if(S.selected){
    if(ent && isValidTarget(ent)){
      const atk=S.selected; S.selected=null; S.busy=true; updateHud();
      attack(atk, ent, ()=>{ S.busy=false; refreshGlows(); updateHud(); });
      return;
    }
    if(ent===S.selected){ S.selected=null; refreshGlows(); updateHud(); return; }
    if(ent && ent.owner==='player' && ent.zone==='board' && canAttack(ent)){
      S.selected=ent; AudioSys.select(); refreshGlows(); updateHud(); return;
    }
    if(guardsOf(S.enemy).length) toast('A Guard creature blocks the way!');
    S.selected=null; refreshGlows(); updateHud(); return;
  }
  if(!ent) return;
  if(ent.owner==='player' && ent.zone==='hand') tryPlayFromHand(ent);
  else if(ent.owner==='player' && ent.zone==='board'){
    if(canAttack(ent)){ S.selected=ent; AudioSys.select();
      toast(ent.card.name+' ready — choose a target!'); }
    else if(!ent.ready) toast(ent.card.name+' is still gathering strength (next turn).');
    else toast(ent.card.name+' has already attacked.');
    refreshGlows(); updateHud();
  }
});
$('enemyPortrait').addEventListener('click', ()=>{
  AudioSys.ensure();
  if(S.screen!=='battle'||S.active!=='player'||S.busy||S.over) return;
  if(S.spellPending && S.spellPending.card.spell==='bolt'){
    const sp=S.spellPending; S.spellPending=null; S.busy=true; updateHud();
    castSpell(S.player, sp, 'enemyHero', ()=>{ S.busy=false; refreshGlows(); updateHud(); });
  } else if(S.selected){
    if(guardsOf(S.enemy).length){ toast('A Guard creature blocks the way!'); AudioSys.error(); return; }
    const atk=S.selected; S.selected=null; S.busy=true; updateHud();
    attack(atk,'enemyHero',()=>{ S.busy=false; refreshGlows(); updateHud(); });
  }
});
$('playerPortrait').addEventListener('click', ()=>{
  if(S.spellPending && S.spellPending.card.spell==='bolt'){
    const sp=S.spellPending; S.spellPending=null; S.busy=true; updateHud();
    castSpell(S.player, sp, 'playerHero', ()=>{ S.busy=false; refreshGlows(); updateHud(); });
  }
});
$('endTurn').addEventListener('click', ()=>{ AudioSys.ensure(); endPlayerTurn(); });
$('muteBtn').addEventListener('click', toggleMute);
function toggleMute(){
  AudioSys.muted=!AudioSys.muted;
  $('muteBtn').textContent=AudioSys.muted?'✕':'♪';
}
window.addEventListener('keydown', ev=>{
  if(ev.code==='Space' || ev.code==='Enter'){ ev.preventDefault(); AudioSys.ensure(); endPlayerTurn(); }
  else if(ev.code==='Escape'){ S.selected=null; S.spellPending=null; refreshGlows(); updateHud(); }
  else if(ev.code==='KeyM') toggleMute();
});

// ---------------- screens & staged scenes ----------------
function startBattle(){
  $('titleScreen').classList.add('hidden');
  $('helpScreen').classList.add('hidden');
  $('endScreen').classList.add('hidden');
  S.screen='battle';
  setupGame(false);
  banner('YOUR TURN');
  log('The duel begins. <b>Good luck, Skywarden!</b>');
  toast('Click a glowing card to play it!');
}
$('playBtn').addEventListener('click', ()=>{ AudioSys.ensure(); AudioSys.turn(); startBattle(); });
$('helpBtn').addEventListener('click', ()=>{
  $('titleScreen').classList.add('hidden'); $('helpScreen').classList.remove('hidden'); });
$('helpBackBtn').addEventListener('click', ()=>{
  $('helpScreen').classList.add('hidden'); $('titleScreen').classList.remove('hidden'); });
$('againBtn').addEventListener('click', ()=>{ AudioSys.ensure(); startBattle(); });
$('menuBtn').addEventListener('click', ()=>{
  $('endScreen').classList.add('hidden'); $('titleScreen').classList.remove('hidden');
  S.screen='title'; setupGame(true); S.screen='title'; updateHud();
});
function giveCard(side, id, zone, ready){
  const ent=makeEnt(BY_ID[id], side.isPlayer?'player':'enemy');
  ent.zone=zone; ent.ready=!!ready;
  ent.mesh=makeCardMesh(ent.card, side.isPlayer || zone==='board');
  refreshFace(ent);
  side[zone].push(ent);
  return ent;
}
function stageBattle(){
  // deterministic mid-game tableau for title backdrop + screenshots
  for(const side of [S.player,S.enemy]){
    for(const ent of side.hand) scene.remove(ent.mesh);
    side.hand=[]; side.board=[];
  }
  S.player.hp=24; S.enemy.hp=21;
  S.player.maxMana=6; S.player.mana=4; S.enemy.maxMana=6; S.enemy.mana=2;
  S.turn=7; S.stats.damage=13;
  giveCard(S.enemy,'golem','board',true);
  giveCard(S.enemy,'drake','board',true);
  const serp=giveCard(S.enemy,'serpent','board',true); serp.hp=3; refreshFace(serp);
  giveCard(S.enemy,'wolf','hand'); giveCard(S.enemy,'bolt','hand');
  giveCard(S.enemy,'archer','hand'); giveCard(S.enemy,'sprite','hand');
  giveCard(S.player,'warden','board',true);
  giveCard(S.player,'phoenix','board',true);
  const wolf=giveCard(S.player,'wolf','board',true); wolf.hp=1; refreshFace(wolf);
  giveCard(S.player,'wyrm','hand'); giveCard(S.player,'bolt','hand');
  giveCard(S.player,'nova','hand'); giveCard(S.player,'archer','hand');
  giveCard(S.player,'mend','hand');
  logLines.length=0;
  log('<b>Dawn Phoenix</b> swoops onto the field!');
  log('<b>Crag Golem</b> guards the Queen.');
  log('Turn 7 — the isles hold their breath.');
}

// ---------------- main loop ----------------
const clock=new THREE.Clock();
let elapsed=0;
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(), .05); elapsed+=dt;
  updateTweens(dt); updateBursts(dt); updateRings(dt);
  // camera sway + parallax + shake
  shake=Math.max(0, shake-dt*1.6);
  const shx=(Math.random()-.5)*shake*.5, shy=(Math.random()-.5)*shake*.4;
  camera.position.set(
    CAM_BASE.x + mouseX*1.15 + Math.sin(elapsed*.24)*.22 + shx,
    CAM_BASE.y - mouseY*.55 + Math.sin(elapsed*.31)*.14 + shy,
    CAM_BASE.z);
  camera.lookAt(0, .4, -.4);
  island.position.y=Math.sin(elapsed*.5)*.09;
  island.rotation.y=Math.sin(elapsed*.07)*.012;
  for(const f of floaters){ f.m.position.y=f.y+Math.sin(elapsed*f.sp+f.ph)*.55; f.m.rotation.y+=f.rs*dt; }
  for(const c of clouds){ c.sp.position.x+=c.v*dt; if(c.sp.position.x>40) c.sp.position.x=-40; }
  const mp=moteGeo.attributes.position.array;
  for(let i=0;i<MOTES;i++){ mp[i*3+1]+=dt*.34; mp[i*3]+=Math.sin(elapsed+i)*dt*.12;
    if(mp[i*3+1]>10) mp[i*3+1]=-2; }
  moteGeo.attributes.position.needsUpdate=true;
  for(const t of [enemyTotem,playerTotem]){
    t.crys.rotation.y+=dt*1.1; t.crys.position.y=1.65+Math.sin(elapsed*1.6)*.13;
    t.ring.rotation.z+=dt*.7;
  }
  slotRings.forEach((r,i)=>{ r.material.opacity=.24+.16*Math.sin(elapsed*2.2+i); });
  const targeting=!!(S.selected||S.spellPending);
  enemyZoneGlow.material.opacity += ((targeting?.4:0)-enemyZoneGlow.material.opacity)*dt*8;
  playerZoneGlow.material.opacity += (((S.active==='player'&&S.screen==='battle')?.16:0)-playerZoneGlow.material.opacity)*dt*8;
  if(S.screen==='battle' && !S.busy) refreshGlows();
  renderer.render(scene,camera);
}

// ---------------- boot / screenshot staging ----------------
const params=new URLSearchParams(location.search);
const shot=params.get('shot');
setupGame(true);
if(shot==='battle'){
  $('titleScreen').classList.add('hidden');
  S.screen='battle'; S.active='player'; S.busy=false;
  banner('YOUR TURN');
} else if(shot==='win' || shot==='lose'){
  $('titleScreen').classList.add('hidden');
  S.screen='battle';
  if(shot==='win'){ S.enemy.hp=0; S.player.hp=12; S.stats.damage=34; }
  else { S.player.hp=0; S.enemy.hp=9; S.stats.damage=21; }
  S.turn=11; updateHud();
  endGame(shot==='win');
} else {
  S.screen='title';
}
updateHud();
animate();
window.__aetherfall={ S, startBattle, endPlayerTurn, POOL };
