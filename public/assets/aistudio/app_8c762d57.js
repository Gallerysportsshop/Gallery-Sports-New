(() => {
'use strict';
const $=id=>document.getElementById(id);
const stages=[
 {name:"Preparing your order",summary:"Preparing your order",description:"Your gear is being checked and carefully placed in its parcel.",ms:4600},
 {name:"Sealing the parcel",summary:"Packing your order",description:"Your Gallery Sports parcel is being sealed and labeled.",ms:4000},
 {name:"Ready for pickup",summary:"Ready for pickup",description:"Your parcel is moving through our dispatch line.",ms:4900},
 {name:"Rider collecting parcel",summary:"Rider collecting parcel",description:"The delivery rider is collecting your parcel from our fulfillment hub.",ms:6000},
 {name:"Out for delivery",summary:"Your delivery is on its way!",description:"Your rider is on the road. Your delivery will stay in progress until it is completed.",ms:Infinity},
 {name:"Delivered",summary:"Delivered successfully",description:"Your parcel has been handed to you. Enjoy your new Gallery Sports gear!",ms:Infinity}
];
let stage=0,t=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,advance=true,last=performance.now(),actualMode=false;
const pauseSvg='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5v7m4-7v7"/></svg>';
const playSvg='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/></svg>';
function ui(){let s=stages[stage];$('description').textContent=s.description;$('summaryText').textContent=s.summary;$('motion').innerHTML=paused?playSvg:pauseSvg;$('motion').setAttribute('aria-label',paused?'Play animation':'Pause animation');$('motion').title=paused?'Play animation':'Pause animation';$('complete').hidden=stage!==4||actualMode;$('playAll').hidden=actualMode;$('steps').innerHTML=stages.map((s,i)=>'<button class="step '+(i===stage?'active':i<stage?'done':'')+'" data-stage="'+i+'" '+((i===5&&stage<5)||actualMode?'disabled ':'')+(i===stage?'aria-current="step"':'')+'><span class="step-dot">'+(i<stage?'✓':i===stage?'●':'')+'</span><span>'+s.name+'</span><span class="step-state">'+(i===stage?'Current':i<stage?'Complete':'Pending')+'</span></button>').join('')}
function select(i,auto=advance){let previous=stage;stage=Math.min(5,Math.max(0,i));t=0;advance=auto;ui();if(previous!==stage&&!(previous===0&&stage===1)&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&$('scene').animate)$('scene').animate([{opacity:.45},{opacity:1}],{duration:210,easing:'ease-out'})}
$('statusBtn').onclick=()=>{let open=$('statusPanel').hidden;$('statusPanel').hidden=!open;$('statusBtn').setAttribute('aria-expanded',String(open));$('statusBtn').childNodes[0].nodeValue=open?'Hide status ':'View status '};
$('motion').onclick=()=>{paused=!paused;ui()};
$('playAll').onclick=()=>{if(actualMode)return;paused=false;select(0,true)};
$('steps').onclick=e=>{let b=e.target.closest('[data-stage]');if(!b||actualMode||(+b.dataset.stage===5&&stage<5))return;paused=false;select(+b.dataset.stage,false)};
$('complete').onclick=()=>{paused=false;select(5,false);$('statusPanel').hidden=true;$('statusBtn').setAttribute('aria-expanded','false');$('statusBtn').childNodes[0].nodeValue='View status '};
// Integration point: call only after a verified fulfillment status is received from the real backend.
window.GallerySportsTracking={setOrderStatus(status){const map={confirmed:0,preparing:0,packing:1,packed:2,ready_for_pickup:2,picked_up:3,out_for_delivery:4,delivered:5};if(!(status in map))return false;actualMode=true;paused=false;select(map[status],false);return true},getOrderStatus(){return stages[stage].name}};
const canvas=$('scene');let gl=null;try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false})}catch{}const ctx=gl?null:canvas.getContext('2d');
const vsrc=`attribute vec3 aPosition;attribute vec3 aNormal;uniform mat4 uVP,uModel;uniform mat3 uNormal;varying vec3 vNormal,vWorld,vLocal;void main(){vec4 world=uModel*vec4(aPosition,1.0);vWorld=world.xyz;vNormal=normalize(uNormal*aNormal);vLocal=aPosition;gl_Position=uVP*world;}`;
const fsrc=`precision mediump float;uniform vec3 uColor,uEye;uniform float uShadow,uAlpha;varying vec3 vNormal,vWorld,vLocal;void main(){if(uShadow>0.5){float d=length(vLocal.xz)*2.0;float a=pow(max(0.0,1.0-d),2.0)*uAlpha;gl_FragColor=vec4(0.23,0.25,0.27,a);return;}vec3 n=normalize(vNormal);vec3 l=normalize(vec3(-0.65,1.0,0.72));float diff=max(dot(n,l),0.0);float fill=max(dot(n,normalize(vec3(0.8,0.35,-0.4))),0.0)*0.14;float hemi=0.61+0.13*max(n.y,0.0);vec3 eye=normalize(uEye-vWorld);vec3 halfv=normalize(eye+l);float spec=pow(max(dot(n,halfv),0.0),35.0)*0.19;vec3 c=uColor*(hemi+diff*0.35+fill)+vec3(spec);gl_FragColor=vec4(clamp(c,0.0,1.0),uAlpha);}`;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
let prog,attr={},un={};if(gl){prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vsrc));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fsrc));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);attr={pos:gl.getAttribLocation(prog,'aPosition'),norm:gl.getAttribLocation(prog,'aNormal')};for(let x of ['uVP','uModel','uNormal','uColor','uEye','uShadow','uAlpha'])un[x]=gl.getUniformLocation(prog,x);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);}
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),norm=a=>mul(a,1/(len(a)||1)),mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),clamp=x=>Math.max(0,Math.min(1,x)),ease=(a,b,x)=>{let k=clamp((x-a)/(b-a));return k*k*(3-2*k)};
function matmul(a,b){let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let q=0;q<4;q++)o[c*4+r]+=a[q*4+r]*b[c*4+q];return o}
function lookAt(eye,center){let z=norm(sub(eye,center)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function ortho(w,h){return new Float32Array([1/w,0,0,0,0,1/h,0,0,0,0,-2/80,0,0,0,-(80+.1)/(80-.1),1])}
function build(vertices,indices){let v=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);let i=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);return {v,i,n:indices.length}}
function roundedBox(r=.075){let vs=[],is=[],grid=[-.5,-.48,-.44,-.40,0,.40,.44,.48,.5];for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){let offset=vs.length/6;for(let a of grid)for(let b of grid){let p=[0,0,0];p[axis]=sign*.5;p[(axis+1)%3]=a;p[(axis+2)%3]=b;let inner=p.map(x=>Math.max(-.5+r,Math.min(.5-r,x))),n=norm(sub(p,inner)),q=add(inner,mul(n,r));vs.push(...q,...n)}let k=grid.length;for(let u=0;u<k-1;u++)for(let v=0;v<k-1;v++){let i=offset+u*k+v;is.push(i,i+k,i+1,i+1,i+k,i+k+1)}}return build(vs,is)}
function sphere(n=24,m=16){let v=[],i=[];for(let a=0;a<=m;a++){let phi=Math.PI*a/m;for(let b=0;b<=n;b++){let th=2*Math.PI*b/n;let p=[Math.sin(phi)*Math.cos(th),Math.cos(phi),Math.sin(phi)*Math.sin(th)];v.push(...mul(p,.5),...p)}}for(let a=0;a<m;a++)for(let b=0;b<n;b++){let k=a*(n+1)+b;i.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}return build(v,i)}
function cylinder(n=28){let v=[],i=[];for(let j=0;j<=n;j++){let a=j/n*Math.PI*2,x=Math.cos(a),z=Math.sin(a);v.push(x*.5,-.5,z*.5,x,0,z,x*.5,.5,z*.5,x,0,z)}for(let j=0;j<n;j++){let k=j*2;i.push(k,k+1,k+2,k+1,k+3,k+2)}for(let s of [-1,1]){let base=v.length/6;v.push(0,s*.5,0,0,s,0);for(let j=0;j<=n;j++){let a=j/n*Math.PI*2;v.push(.5*Math.cos(a),s*.5,.5*Math.sin(a),0,s,0)}for(let j=1;j<=n;j++)i.push(base,base+j,base+j+1)}return build(v,i)}
function torus(){let v=[],i=[],N=44,M=14;for(let a=0;a<=N;a++){let p=2*Math.PI*a/N;for(let b=0;b<=M;b++){let q=2*Math.PI*b/M,n=[Math.cos(p)*Math.cos(q),Math.sin(q),Math.sin(p)*Math.cos(q)],r=.39;v.push((r+.11*Math.cos(q))*Math.cos(p),.11*Math.sin(q),(r+.11*Math.cos(q))*Math.sin(p),...n)}}for(let a=0;a<N;a++)for(let b=0;b<M;b++){let k=a*(M+1)+b;i.push(k,k+M+1,k+1,k+1,k+M+1,k+M+2)}return build(v,i)}
const meshes=gl?{box:roundedBox(.052),round:roundedBox(.13),sphere:sphere(),cyl:cylinder(),torus:torus(),shadow:build([-.5,0,-.5,0,1,0,.5,0,-.5,0,1,0,.5,0,.5,0,1,0,-.5,0,.5,0,1,0],[0,1,2,0,2,3])}:{};
const C={white:'#fafafa',soft:'#e6e7e7',edge:'#bdc2c4',silver:'#b1b6b8',gray:'#858b8e',lightGray:'#d4d7d7',char:'#353b3f',black:'#23282b',yellow:'#fffe54',yellowDark:'#c4bc28',skin:'#c9ab91',hair:'#554c43',glass:'#899ba3',road:'#d0d3d4',ink:'#50595b'};
const colors={};function rgb(hex){if(!colors[hex]){let n=parseInt(hex.replace('#',''),16);colors[hex]=[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}return colors[hex]}
const I=[[1,0,0],[0,1,0],[0,0,1]];let lastMesh=null;
function drawMesh(key,p,s,color,basis=I,alpha=1,shadow=0){if(!gl){cpuMesh(key,p,s,color,basis,alpha,shadow);return}let m=meshes[key];if(lastMesh!==m){gl.bindBuffer(gl.ARRAY_BUFFER,m.v);gl.enableVertexAttribArray(attr.pos);gl.vertexAttribPointer(attr.pos,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(attr.norm);gl.vertexAttribPointer(attr.norm,3,gl.FLOAT,false,24,12);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);lastMesh=m}let a=mul(basis[0],s[0]),b=mul(basis[1],s[1]),c=mul(basis[2],s[2]);gl.uniformMatrix4fv(un.uModel,false,new Float32Array([...a,0,...b,0,...c,0,...p,1]));gl.uniformMatrix3fv(un.uNormal,false,new Float32Array([...mul(basis[0],1/(s[0]||1)),...mul(basis[1],1/(s[1]||1)),...mul(basis[2],1/(s[2]||1))]));gl.uniform3fv(un.uColor,rgb(color));gl.uniform1f(un.uAlpha,alpha);gl.uniform1f(un.uShadow,shadow);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0)}
const box=(p,s,c=C.white,b=I)=>drawMesh('box',p,s,c,b),round=(p,s,c=C.white,b=I)=>drawMesh('round',p,s,c,b),ball=(p,s,c)=>drawMesh('sphere',p,typeof s==='number'?[s,s,s]:s,c);
function basisY(y){let n=norm(y),ref=Math.abs(n[1])>.9?[1,0,0]:[0,1,0],x=norm(cross(n,ref)),z=cross(x,n);return [x,n,z]}
function cylinderBetween(a,b,r,c){const d=sub(b,a);drawMesh('cyl',mix(a,b,.5),[2*r,len(d),2*r],c,basisY(d))}
function limb(a,b,r,c){cylinderBetween(a,b,r,c);ball(a,r*2,c);ball(b,r*2,c)}
function shad(p,w,d,a=.32){if(gl)gl.depthMask(false);drawMesh('shadow',p,[w,1,d],C.gray,I,a,1);if(gl)gl.depthMask(true)}
function floorShadow(x,z,w,d){shad([x,.011,z],w,d,.30)}
function slab(x,z,w,d){box([x,-.052,z],[w,.1,d],C.soft);shad([x,.002,z],w*.94,d*.85,.11)}
function stripeParcel(x,y,z,w=.73,h=.67,d=.65,tape=1){box([x,y+h/2,z],[w,h,d],C.white);box([x,y+h+.009,z],[w*.205,.017,d*.994],C.yellow);box([x,y+h/2,z+d/2+.007],[w*.205,h*.995,.014],C.yellow);box([x-w*.29,y+h*.46,z+d/2+.009],[w*.19,h*.20,.018],C.soft);for(let i=0;i<4;i++)box([x-w*.35+i*w*.04,y+h*.46,z+d/2+.02],[.012,h*.12,.009],C.gray)}
function packageWalls(x,y,z,w=.90,h=.58,d=.76){let th=.043;box([x,y+th/2,z],[w,th,d],C.soft);box([x-w/2+th/2,y+h/2,z],[th,h,d],C.white);box([x+w/2-th/2,y+h/2,z],[th,h,d],C.white);box([x,y+h/2,z+d/2-th/2],[w,h,th],C.white);box([x,y+h/2,z-d/2+th/2],[w,h,th],C.white)}
function flaps(x,y,z,w=.90,h=.58,d=.76,tX=0,tZ=0){const Y=y+h;for(let s of [-1,1]){let a=Math.PI*tX,dir=[s*Math.cos(a),Math.sin(a),0],normal=[-s*Math.sin(a),Math.cos(a),0];box(add([x+s*w/2,Y,z],mul(dir,w*.245)),[w*.49,.038,d*.95],C.white,[dir,normal,[0,0,s]])}
for(let s of [-1,1]){let a=Math.PI*tZ,dir=[0,Math.sin(a),s*Math.cos(a)],normal=[0,Math.cos(a),-s*Math.sin(a)];box(add([x,Y+.04,z+s*d/2],mul(dir,d*.245)),[w,.037,d*.49],C.white,[[s,0,0],normal,dir])}}
function folded(x,y,z){round([x,y+.06,z],[.67,.13,.53],C.char);round([x,y+.13,z],[.64,.065,.50],C.black);box([x,y+.167,z+.105],[.63,.011,.060],C.yellow);round([x-.18,y+.163,z-.08],[.23,.026,.24],C.gray);round([x+.18,y+.163,z-.08],[.23,.026,.24],C.gray);round([x,y+.173,z-.10],[.12,.012,.13],C.char)}
function table(x=0,w=2.15,d=1.18){floorShadow(x,0,w*.96,d*.8);for(let a of [-1,1])for(let q of [-1,1])round([x+a*(w/2-.11),.37,q*(d/2-.1)],[.08,.74,.08],C.silver);round([x,.785,0],[w,.095,d],C.white);round([x,.20,0],[w-.16,.055,d-.16],C.soft)}
function conveyor(x=0,w=3.75,top=.81){floorShadow(x,0,w,.8);for(let a of [-1,1])for(let z of [-1,1])round([x+a*(w/2-.16),top*.42,z*.43],[.07,top*.85,.07],C.silver);round([x,top-.13,0],[w,.15,.95],C.lightGray);for(let i=0;i<Math.floor(w/.17);i++){let xx=x-w/2+.09+i*.17;cylinderBetween([xx,top, -.435],[xx,top,.435],.075,C.white)}for(let z of [-1,1])round([x,top-.015,z*.465],[w+.04,.125,.055],C.white);for(let a of [-1,1])ball([x+a*(w/2-.055),top-.025,.495],.05,C.gray)}
function tickMark(x,y,z,amount=1){if(amount<.02)return;ball([x,y,z],[.30*amount,.30*amount,.12],C.yellow);limb([x-.07*amount,y+.003,z+.067],[x-.024*amount,y-.049*amount,z+.067],.012,C.char);limb([x-.024*amount,y-.049*amount,z+.067],[x+.075*amount,y+.06*amount,z+.067],.012,C.char)}
function wheel(x,y,z,spin){const tireB=[[1,0,0],[0,0,1],[0,-1,0]];drawMesh('torus',[x,y,z],[.70,.70,.70],C.char,tireB);cylinderBetween([x,y,z-.075],[x,y,z+.075],.235,C.silver);cylinderBetween([x,y,z-.081],[x,y,z+.081],.197,C.char);for(let k=0;k<6;k++){let a=spin+k*Math.PI/3;let dx=.195*Math.cos(a),dy=.195*Math.sin(a);cylinderBetween([x,y,z+.087],[x+dx,y+dy,z+.087],.020,C.silver)}cylinderBetween([x,y,z-.12],[x,y,z+.12],.065,C.lightGray)}

// Human characters use anatomical, smoothly shaded meshes rather than
// block-built robot limbs. The animation rigs retain their original poses.
function ell(p,s,c,b=I){drawMesh('sphere',p,s,c,b)}
function gentleLimb(a,b,width,depth,color){
 let d=sub(b,a),length=len(d);if(length<.001)return;ell(mix(a,b,.5),[width,length+width*.77,depth],color,basisY(d))
}
function handModel(wrist,elbow,color,glove=false){
 const f=norm(sub(wrist,elbow)),b=basisY(f),p=add(wrist,mul(f,.018));
 ell(p,[.092,.133,.064],color,b);ell(add(p,mul(f,.045)),[.080,.064,.055],color,b);
 // Thumb is visibly attached to the palm rather than a robotic ball joint.
 const thumb=add(add(p,mul(b[0],.033)),mul(f,-.010));ell(thumb,[.040,.070,.041],color,b)
}
function shoes(foot,forward,b,color,sole='#c8cacc'){
 let top=add(foot,add(mul(forward,.045),[0,-.015,0]));ell(top,[.235,.113,.145],color,b);
 let base=add(foot,add(mul(forward,.052),[0,-.058,0]));round(base,[.238,.036,.148],sole,b);
}
function naturalHead(center,b,kind,skin){
 const H=p=>add(center,add(add(mul(b[0],p[0]),mul(b[1],p[1])),mul(b[2],p[2]))),E=(p,s,c)=>ell(H(p),s,c,b);
 let helmet=kind==='rider',hair=kind==='customer'?'#382f2c':'#473b34';
 // Human head and jaw, neck, ears, eyes, nose and lips.
 E([-.018,-.012,0],[.237,.294,.228],skin);
 E([.026,-.073,0],[.205,.172,.192],skin);
 E([.004,-.166,0],[.110,.152,.108],skin);
 if(helmet){
  // Open-face helmet with a natural face visible; no square opaque robot visor.
  E([-.047,.055,0],[.281,.276,.296],C.white);
  E([.028,-.019,0],[.212,.245,.215],skin);
  E([-.036,.178,0],[.222,.043,.066],C.yellow);
  E([-.075,-.045,0],[.191,.190,.268],C.soft);
  for(let q of [-1,1]){
   E([-.037,-.015,q*.121],[.087,.136,.055],C.white);
   gentleLimb(H([-.009,-.050,q*.111]),H([.044,-.121,q*.070]),.024,.022,C.char);
  }
 }else{
  E([-.041,.082,0],[.248,.171,.247],hair);
  E([-.068,.026,0],[.188,.197,.242],hair);
  // Hairline and a softly swept fringe.
  E([.045,.105,-.033],[.148,.083,.177],hair);
  E([-.028,.135,.032],[.188,.066,.158],hair);
  for(let q of [-1,1])E([-.011,-.014,q*.112],[.062,.093,.046],skin);
 }
 // Small sculpted facial details remain visible in profile and three quarter views.
 E([.115,-.012,0],[.067,.071,.057],skin);
 E([.123,-.039,0],[.050,.043,.061],skin);
 for(let q of [-1,1]){
  E([.097,.031,q*.051],[.031,.024,.043],'#f1e9df');
  E([.112,.031,q*.052],[.017,.019,.019],'#3f3330');
  E([.094,.054,q*.051],[.020,.012,.041],hair);
 }
 E([.111,-.074,0],[.022,.014,.056],'#94685a');
 // A slightly lighter lower lip catches the studio lighting.
 E([.112,-.083,0],[.014,.009,.037],'#b48670');
}
function human(root,dir,kind,arms,walk=0,angle=null){
 const rider=kind==='rider',packer=kind==='packer',skin=rider?'#bd9373':packer?'#c7a180':'#b98c71';
 const shirt=rider?'#3a4144':packer?'#f0efec':'#dfdfdf',pants=rider?'#30373b':packer?'#656b70':'#73777b',shoe=rider?'#303638':'#55595c';
 let a=angle??(dir===-1?Math.PI:0),ca=Math.cos(a),sa=Math.sin(a),b=[[ca,0,sa],[0,1,0],[-sa,0,ca]];
 const M=p=>[root[0]+ca*p[0]-sa*p[2],root[1]+p[1],root[2]+sa*p[0]+ca*p[2]],E=(p,s,c)=>ell(M(p),s,c,b);
 const S=(u,v,w,d,c)=>gentleLimb(M(u),M(v),w,d,c);
 // Fitted shirt and rounded shoulders, waist and hips.
 E([-.010,1.115,0],[.275,.510,.401],shirt);
 E([-.004,.951,0],[.251,.281,.342],shirt);
 E([-.007,.848,0],[.265,.197,.342],pants);
 E([.004,1.352,0],[.126,.161,.132],skin);
 if(rider){
   for(let q of [-1,1])E([-.008,1.251,q*.182],[.211,.073,.038],C.yellow);
 }else if(packer){
   // Subtle small yellow accent on the Gallery Sports staff polo.
   E([.126,1.217,.075],[.018,.067,.071],C.yellow);
 }
 naturalHead(M([.002,1.530,0]),b,kind,skin);
 for(let i of [-1,1]){
  let phase=walk*2*Math.PI+(i===1?0:Math.PI),dx=walk?Math.sin(phase)*.132:0,dy=walk?Math.max(0,Math.sin(phase))*.081:0;
  let hip=[-.006,.842,i*.110],knee=[dx*.57,.465,i*.111],foot=[dx,.125+dy,i*.112];
  S(hip,knee,.183,.171,pants);S(knee,foot,.135,.124,pants);E(knee,[.138,.143,.133],pants);
  shoes(M(foot),b[0],b,shoe,rider?'#4a5053':'#dfdfdd');
  let shoulder=[.002,1.256,i*.184],wrist=arms?arms[i===-1?0:1]:[.018,.849,i*.206],elbow=[(shoulder[0]+wrist[0])*.5-.071,(shoulder[1]+wrist[1])*.5-.080,i*.223];
  E(shoulder,[.173,.207,.181],shirt);
  if(rider){
   S(shoulder,elbow,.147,.140,shirt);S(elbow,wrist,.119,.112,shirt);E(elbow,[.125,.126,.118],shirt);
  }else{
   let sleeveEnd=mix(shoulder,elbow,.51);S(shoulder,sleeveEnd,.149,.144,shirt);
   S(sleeveEnd,elbow,.113,.109,skin);S(elbow,wrist,.104,.100,skin);E(elbow,[.109,.108,.108],skin)
  }
  handModel(M(wrist),M(elbow),skin);
 }
}
// Original low-poly sportbike geometry: R15 V3-inspired full fairing, tank,
// twin-light nose, smoked screen, sharp tail and alloy wheels.
const sportModels={};
function sportShape(key,origin,vertices,faces,color){
 let model=sportModels[key];if(!model){
   let center=mul(vertices.reduce((a,b)=>add(a,b),[0,0,0]),1/vertices.length),info=[],verts=[],indices=[];
   for(let f of faces){let points=f.map(i=>vertices[i]),fn=norm(cross(sub(points[1],points[0]),sub(points[2],points[0]))),fc=mul(points.reduce((a,b)=>add(a,b),[0,0,0]),1/points.length);if(dot(fn,sub(fc,center))<0)fn=mul(fn,-1);info.push({points,n:fn});let base=verts.length/6;for(let v of points)verts.push(...v,...fn);for(let i=1;i<points.length-1;i++)indices.push(base,base+i,base+i+1)}
   model=sportModels[key]={info};if(gl)meshes[key]=build(verts,indices)
 }
 if(gl){drawMesh(key,origin,[1,1,1],color);return}
 for(let f of model.info){if(dot(f.n,CF)<.012)continue;let ps=f.points.map(v=>add(v,origin)),d=ps.map(project).reduce((a,b)=>a+b.d,0)/ps.length;poly(ps,bright(color,f.n),d,0,rgbShade(color,.84),.45)}
}
function loft(key,origin,sections,color){
 const vertices=[],faces=[];for(let [x,lo,hi,w] of sections){let h=hi-lo,mid=lo+h*.5;vertices.push([x,hi,0],[x,hi-h*.12,w*.68],[x,mid+h*.15,w],[x,lo+h*.14,w*.68],[x,lo,0],[x,lo+h*.14,-w*.68],[x,mid+h*.15,-w],[x,hi-h*.12,-w*.68])}
 for(let j=0;j<sections.length-1;j++)for(let k=0;k<8;k++){let a=j*8+k,b=j*8+(k+1)%8;faces.push([a,b,b+8,a+8])}faces.push([0,7,6,5,4,3,2,1]);let a=(sections.length-1)*8;faces.push([a,a+1,a+2,a+3,a+4,a+5,a+6,a+7]);sportShape(key,origin,vertices,faces,color)
}
function sportSurface(points,color,normal,depthBias=.035){
 if(gl){let a=points[0],xs=points.map(x=>sub(x,a)),key='decal_'+color+'_'+points.length+'_'+xs.map(v=>v.map(n=>n.toFixed(3)).join(',')).join(':');let cached=sportModels[key];if(!cached){let v=[],ix=[];for(let p of xs)v.push(...p,...normal);for(let i=1;i<xs.length-1;i++)ix.push(0,i,i+1);meshes[key]=build(v,ix);sportModels[key]={info:[]}}drawMesh(key,a,[1,1,1],color);return}if(dot(normal,CF)>.008){let d=points.map(project).reduce((a,b)=>a+b.d,0)/points.length;poly(points,bright(color,normal),d+depthBias,0,null,.3)}
}
function sportWheel(x,y,z,spin,rear=false){
 let D=rear?.73:.70,b=[[1,0,0],[0,0,1],[0,-1,0]],W=rear?.94:.68;
 drawMesh('torus',[x,y,z],[D,W,D],C.black,b);
 drawMesh('torus',[x,y,z],[D*.77,.45,D*.77],C.char,b);
 // Five sculpted alloy spokes with silver brake rotors, rotating along the road.
 for(let j=0;j<5;j++){let a=spin+j*Math.PI*2/5,a2=a+.32;for(let side of [-1,1]){let zz=z+side*.045;let p=[x+Math.cos(a)*.055,y+Math.sin(a)*.055,zz],q=[x+Math.cos(a2)*.248,y+Math.sin(a2)*.248,zz];cylinderBetween(p,q,.026,C.gray)}}
 cylinderBetween([x,y,z-.075],[x,y,z+.075],.068,C.silver);
 let rotorR=rear?.136:.202,zz=z+.087;drawMesh('torus',[x,y,zz],[rotorR*2,.035,rotorR*2],C.silver,b);
 for(let i=0;i<8;i++){let a=spin+i*Math.PI/4;cylinderBetween([x+.07*Math.cos(a),y+.07*Math.sin(a),zz],[x+rotorR*.78*Math.cos(a+.12),y+rotorR*.78*Math.sin(a+.12),zz],.010,C.silver)}
 if(!rear)round([x-.13,y+.11,z+.11],[.11,.135,.07],C.gray);
}
function bike(x,z,tm){
 let y=Math.sin(tm*8)*.012,spin=tm*7.5,p=(a,b,c)=>[x+a,b+y,z+c],o=p(0,0,0);
 const pearl='#f5f6f5',dark='#343b3f',smoke='#75858a',metal='#afb6b7',trim='#cdd1d2',yellow=C.yellow;
 floorShadow(x,z,2.5,1.22);
 sportWheel(x-.89,.37+y,z,spin,true);sportWheel(x+.88,.36+y,z,spin,false);
 // Sportbike diamond frame, monoshock, rear swingarm and inverted front forks.
 for(let q of [-1,1]){cylinderBetween(p(-.89,.37,q*.105),p(-.26,.70,q*.15),.044,metal);cylinderBetween(p(-.30,.73,q*.12),p(.44,1.01,q*.12),.037,dark);cylinderBetween(p(.88,.36,q*.12),p(.63,1.15,q*.12),.041,metal);cylinderBetween(p(.78,.64,q*.12),p(.63,1.15,q*.12),.051,C.gray)}
 cylinderBetween(p(-.58,.57,0),p(-.29,.91,0),.064,metal);round(p(-.12,.66,0),[.51,.32,.42],C.char);
 // Upswept exhaust and compact rear wheel hugger.
 cylinderBetween(p(-.49,.41,.26),p(-.91,.65,.26),.085,metal);cylinderBetween(p(-.91,.65,.26),p(-1.03,.71,.26),.071,dark);
 loft('r15_fender',o,[[.49,.66,.70,.13],[.67,.70,.77,.15],[.86,.75,.82,.16],[1.03,.70,.77,.15],[1.14,.63,.68,.11]],pearl);
 loft('r15_rear_hugger',o,[[-1.04,.68,.72,.13],[-.89,.73,.77,.16],[-.64,.65,.71,.13]],dark);
 // Main sculpted tank with pronounced shoulder and compact stepped rider seat.
 loft('r15_tank',o,[[-.34,.88,1.07,.15],[-.15,.88,1.25,.23],[.12,.91,1.31,.275],[.32,.94,1.24,.24],[.48,.97,1.13,.15]],pearl);
 loft('r15_tank_top',o,[[-.25,1.07,1.085,.11],[-.10,1.235,1.255,.155],[.12,1.29,1.31,.17],[.32,1.225,1.246,.14]],dark);
 loft('r15_central_dark',o,[[-.52,.61,.98,.15],[-.31,.55,1.04,.21],[.10,.48,.96,.23],[.45,.58,.95,.20]],dark);
 loft('r15_lower_fairing',o,[[-.35,.45,.75,.13],[-.10,.43,.91,.22],[.21,.45,1.00,.29],[.46,.57,1.06,.27],[.67,.79,1.08,.18]],pearl);
 // Distinct angular body panels and vent-like graphic sweep (small Gallery Sports yellow accent).
 for(let q of [-1,1]){
   sportSurface([p(-.29,.70,q*.177),p(-.05,.92,q*.255),p(.35,1.025,q*.27),p(.52,.91,q*.25),p(.10,.72,q*.297)],dark,[0,0,q],.045);
   sportSurface([p(-.15,.70,q*.21),p(.12,.79,q*.287),p(.48,.93,q*.264),p(.37,.866,q*.28),p(.00,.70,q*.26)],yellow,[0,0,q],.065);
   sportSurface([p(.30,.62,q*.286),p(.46,.77,q*.271),p(.28,.71,q*.292),p(.06,.53,q*.23)],trim,[0,0,q],.06);
 }
 // Angular twin-headlight front face, long clear windscreen and dark central intake.
 loft('r15_nose',o,[[.46,.91,1.21,.245],[.69,.95,1.20,.25],[.89,.97,1.15,.19],[1.08,.96,1.04,.065]],pearl);
 loft('r15_screen',o,[[.49,1.15,1.41,.15],[.66,1.14,1.34,.20],[.83,1.12,1.23,.18],[.96,1.075,1.12,.065]],smoke);
 for(let q of [-1,1]){
  // The narrow, slanted lights on either side of the nose.
  sportSurface([p(.84,1.112,q*.208),p(1.022,1.057,q*.116),p(1.056,1.018,q*.094),p(.89,1.035,q*.183)],dark,[.6,0,q*.8],.078);
  sportSurface([p(.88,1.088,q*.205),p(1.02,1.053,q*.121),p(1.030,1.033,q*.111),p(.91,1.052,q*.186)],'#f7fcf5',[.6,0,q*.8],.092);
  cylinderBetween(p(.61,1.25,q*.17),p(.58,1.37,q*.36),.017,dark);round(p(.56,1.38,q*.39),[.16,.075,.11],dark)
 }
 sportSurface([p(1.083,1.035,-.05),p(1.092,.982,-.035),p(1.092,.982,.035),p(1.083,1.035,.05)],dark,[1,0,0],.025);
 // Raised tail and pillion. Parcel is secured above the rear seat, not a truck-style box.
 loft('r15_tail',o,[[-1.17,1.03,1.18,.08],[-.99,.98,1.19,.20],[-.75,.91,1.16,.245],[-.44,.87,1.05,.19]],pearl);
 loft('r15_split_seat',o,[[-.88,1.14,1.192,.155],[-.67,1.11,1.164,.19],[-.49,.975,1.04,.20],[-.30,.98,1.048,.18]],dark);
 round(p(-1.15,1.125,0),[.075,.055,.17],C.gray);
 round(p(-.93,1.19,0),[.50,.044,.46],dark);stripeParcel(x-.93,1.215+y,z,.48,.44,.47);
 // Tether strap and clip-on bars.
 for(let q of [-1,1])cylinderBetween(p(-1.12,1.20,q*.18),p(-.74,1.20,q*.18),.014,C.gray);
 cylinderBetween(p(.50,1.13,-.29),p(.50,1.13,.29),.024,dark);

 // Human sport rider, same character as pickup and final handover.
 const hip=p(-.35,1.08,0),torso=p(.01,1.36,0),shoulderCenter=p(.09,1.47,0),headCenter=p(.27,1.71,0),shirt='#3a4144',pants='#30373b',skin='#bd9373';
 let spine=norm(sub(shoulderCenter,hip)),torsoBasis=[[spine[1],-spine[0],0],spine,[0,0,1]];
 ell(mix(hip,torso,.62),[.276,.497,.385],shirt,torsoBasis);
 ell(hip,[.270,.251,.338],pants,torsoBasis);
 gentleLimb(p(.14,1.51,0),p(.23,1.61,0),.121,.118,skin);
 naturalHead(headCenter,I,'rider',skin);
 for(let q of [-1,1]){
  let knee=p(.14,.83,q*.26),foot=p(-.24,.53,q*.25),shoulder=p(.09,1.455,q*.19),elbow=p(.31,1.27,q*.30),hand=p(.50,1.13,q*.28);
  ell(shoulder,[.172,.193,.178],shirt,torsoBasis);ell(add(shoulder,[0,.018,q*.077]),[.19,.060,.035],C.yellow,torsoBasis);
  gentleLimb(add(hip,[0,0,q*.115]),knee,.195,.179,pants);gentleLimb(knee,foot,.138,.127,pants);ell(knee,[.155,.160,.141],pants);
  shoes(foot,[1,0,0],I,'#32383a','#575d60');
  gentleLimb(shoulder,elbow,.142,.136,shirt);gentleLimb(elbow,hand,.117,.109,shirt);ell(elbow,[.120,.125,.115],shirt);handModel(hand,elbow,'#42474a',true);
 }

}
function tree(x,z){cylinderBetween([x,0,z],[x,.58,z],.037,C.silver);ball([x,.71,z],[.48,.52,.43],C.lightGray);ball([x+.13,.63,z],[.36,.40,.34],C.soft)}
function streetLamp(x,z){cylinderBetween([x,0,z],[x,1.56,z],.025,C.silver);cylinderBetween([x,1.56,z],[x,1.56,z-.32],.025,C.silver);round([x,1.52,z-.32],[.24,.08,.18],C.white)}
function house(x,z){round([x,.75,z],[1.32,1.5,.07],C.white);round([x,1.55,z],[1.5,.10,.14],C.lightGray);round([x,.64,z+.055],[.55,1.22,.04],C.soft);round([x,.65,z+.08],[.47,1.11,.024],C.white);ball([x+.16,.58,z+.11],.055,C.gray);round([x,.035,z+.23],[.76,.07,.5],C.lightGray)}

// Canvas fallback: the same model-space animation, projected onto a lightweight
// painter renderer. This also runs in browsers where WebGL is disabled.
let cp=[],CW=0,CH=0,CS=1,CE=[0,0,0],CR=[1,0,0],CU=[0,1,0],CF=[0,0,1],seq=0;
function cpuViewport(camera){let r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);CW=r.width;CH=r.height;let w=Math.round(CW*d),h=Math.round(CH*d);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,CW,CH);cp=[];seq=0;CE=camera.center;CF=norm(camera.eye);CR=norm(cross([0,1,0],CF));CU=cross(CF,CR);CS=CH/(camera.height*2)}
function project(p){let q=sub(p,CE);return {x:CW*.5+dot(q,CR)*CS,y:CH*.5-dot(q,CU)*CS,d:dot(p,CF)}}
function rgbShade(c,f){return 'rgb('+rgb(c).map(v=>Math.round(Math.min(255,Math.max(0,v*255*f)))).join(',')+')'}
function bright(c,n){let L=norm([-.65,1,.72]),D=Math.max(0,dot(n,L)),hemi=.65+.12*Math.max(n[1],0)+.10*Math.max(0,dot(n,norm([.8,.35,-.4])));return rgbShade(c,hemi+D*.37)}
function push(depth,layer,draw){cp.push({depth,layer,order:seq++,draw})}
function ellipseData(vectors){let xx=0,xy=0,yy=0;for(let a of vectors){let vx=dot(a,CR)*CS,vy=-dot(a,CU)*CS;xx+=vx*vx;xy+=vx*vy;yy+=vy*vy}let D=Math.sqrt((xx-yy)**2+4*xy*xy),r1=Math.sqrt(Math.max(.02,(xx+yy+D)/2)),r2=Math.sqrt(Math.max(.02,(xx+yy-D)/2)),angle=.5*Math.atan2(2*xy,xx-yy);return [r1,r2,angle]}
function ellipsePath(p,rx,ry,ang){ctx.beginPath();ctx.ellipse(p.x,p.y,rx,ry,ang,0,Math.PI*2)}
function drawElliptic(p,v,c,layer=0,shade=true,depthBias=0){let q=project(p),[rx,ry,a]=ellipseData(v);push(q.d+depthBias,layer,()=>{ctx.save();ctx.translate(q.x,q.y);ctx.rotate(a);ctx.scale(rx,ry);let g=ctx.createRadialGradient(-.35,-.40,.04,0,0,1.03);g.addColorStop(0,rgbShade(c,1.13));g.addColorStop(.62,rgbShade(c,.97));g.addColorStop(1,rgbShade(c,.73));ctx.fillStyle=shade?g:c;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore()})}
function poly(points,fill,depth,layer,stroke=null,rounded=0){let pp=points.map(project);push(depth??pp.reduce((a,b)=>a+b.d,0)/pp.length,layer,()=>{ctx.beginPath();if(rounded&&pp.length===4){for(let i=0;i<pp.length;i++){let p=pp[i],prev=pp[(i+pp.length-1)%pp.length],next=pp[(i+1)%pp.length];let d1=Math.hypot(prev.x-p.x,prev.y-p.y),d2=Math.hypot(next.x-p.x,next.y-p.y),r=Math.min(rounded,d1*.15,d2*.15);let a={x:p.x+(prev.x-p.x)*r/(d1||1),y:p.y+(prev.y-p.y)*r/(d1||1)},b={x:p.x+(next.x-p.x)*r/(d2||1),y:p.y+(next.y-p.y)*r/(d2||1)};i?ctx.lineTo(a.x,a.y):ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(p.x,p.y,b.x,b.y)}}else pp.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=.42;ctx.lineJoin='round';ctx.stroke()}})}
function cpuMesh(key,p,s,c,b,alpha,shadow){let axes=b.map((v,i)=>mul(v,s[i]/2)),layer=p[1]<.13&&s[1]<.17&&s[0]>.18?-3:0;let q=project(p);
 if(shadow){let e=ellipseData([axes[0],axes[2]]);push(q.d,-1,()=>{ctx.save();ctx.translate(q.x,q.y);ctx.rotate(e[2]);ctx.scale(e[0],e[1]);let g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(37,40,43,'+alpha+')');g.addColorStop(.55,'rgba(37,40,43,'+(alpha*.48)+')');g.addColorStop(1,'rgba(37,40,43,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore()});return}
 if(key==='box'||key==='round'){
  for(let a=0;a<3;a++)for(let sign of [-1,1]){let n=mul(b[a],sign);if(dot(n,CF)<.005)continue;let u=(a+1)%3,v=(a+2)%3,f=add(p,mul(axes[a],sign));let points=[add(add(f,axes[u]),axes[v]),add(sub(f,axes[u]),axes[v]),sub(sub(f,axes[u]),axes[v]),add(sub(f,axes[v]),axes[u])];let dep=project(f).d;let st=rgbShade(c,.78);if(layer===-3){let special=p[1]>0.015?-.8:p[1]>-.01?-2:-4;poly(points,bright(c,n),dep,special,st,key==='round'?1.45:.65)}else poly(points,bright(c,n),dep,0,st,key==='round'?1.7:.65)}
 }else if(key==='sphere'){drawElliptic(p,axes,c,layer,true)}
 else if(key==='cyl'){
  let a=sub(p,axes[1]),z=add(p,axes[1]),pa=project(a),pz=project(z),dx=pz.x-pa.x,dy=pz.y-pa.y,L=Math.hypot(dx,dy),E=ellipseData([axes[0],axes[2]]),radius=Math.max(.12,(len(axes[0])+len(axes[2]))*.5*CS),n=[-dy/(L||1),dx/(L||1)];
  if(L>.4){push(q.d,0,()=>{ctx.beginPath();ctx.moveTo(pa.x+n[0]*radius,pa.y+n[1]*radius);ctx.lineTo(pz.x+n[0]*radius,pz.y+n[1]*radius);ctx.lineTo(pz.x-n[0]*radius,pz.y-n[1]*radius);ctx.lineTo(pa.x-n[0]*radius,pa.y-n[1]*radius);ctx.closePath();let g=ctx.createLinearGradient(q.x+n[0]*radius,q.y+n[1]*radius,q.x-n[0]*radius,q.y-n[1]*radius);g.addColorStop(0,rgbShade(c,.73));g.addColorStop(.5,rgbShade(c,1.07));g.addColorStop(1,rgbShade(c,.83));ctx.fillStyle=g;ctx.fill()})}
  let end=dot(b[1],CF)>0?z:a;drawElliptic(end,[axes[0],axes[2]],c,0,true,.002)
 }else if(key==='torus'){let a=ellipseData([axes[0],axes[2]]);push(q.d,0,()=>{ctx.save();ctx.translate(q.x,q.y);ctx.rotate(a[2]);ctx.scale(a[0],a[1]);ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.arc(0,0,.61,0,Math.PI*2,true);let g=ctx.createLinearGradient(-.5,-1,.5,1);g.addColorStop(0,rgbShade(c,1.25));g.addColorStop(1,rgbShade(c,.75));ctx.fillStyle=g;ctx.fill('evenodd');ctx.restore()})}
}
function cpuFlush(){cp.sort((a,b)=>a.layer-b.layer||(a.layer<0?a.order-b.order:a.depth-b.depth));for(let i of cp)i.draw();cp=[]}

function viewport(camera){if(!gl){cpuViewport(camera);return}let rect=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.8),w=Math.round(rect.width*d),h=Math.round(rect.height*d);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);lastMesh=null;let center=camera.center,eye=add(center,camera.eye),vp=matmul(ortho(camera.height*w/h,camera.height),lookAt(eye,center));gl.uniformMatrix4fv(un.uVP,false,vp);gl.uniform3fv(un.uEye,eye)}
const camera=[
 {center:[0,.87,0],eye:[4.5,3.05,6.9],height:1.38},
 {center:[0,.87,0],eye:[4.5,3.05,6.9],height:1.38},
 {center:[0,.80,0],eye:[4.0,2.8,7.3],height:1.43},
 {center:[.08,.79,0],eye:[3.8,2.6,7.5],height:1.48},
 {center:[0,.84,0],eye:[3.5,2.45,8.0],height:1.52},
 {center:[.04,.85,0],eye:[3.2,2.25,7.5],height:1.39}
];
function render(tm){
 viewport(camera[stage]);
 // Each animated state is a view of the same parcel. Stages 0 and 1 share the same scene.
 if(stage===0){table(.35,1.65,1.18);packageWalls(.35,.835,0);flaps(.35,.835,0,.90,.58,.76,0,0);let drop=ease(.25,2.95,tm),py=.88+.81*(1-drop),rel=ease(2.96,3.65,tm);human([-.8,0,0],1,'packer',[[.88-.37*rel,Math.max(1.03,py+.08)+.16*rel,-.26],[.88-.37*rel,Math.max(1.03,py+.08)+.16*rel,.26]]);folded(.35,py,0)}
 else if(stage===1){table(.35,1.65,1.18);packageWalls(.35,.835,0);folded(.35,.88,0);let x=ease(.15,1.6,tm),z=ease(1.10,2.65,tm);human([-.8,0,0],1,'packer',[[.68+.12*z,1.43+.18*Math.sin(Math.PI*z),-.28],[.68+.12*z,1.43+.18*Math.sin(Math.PI*z),.28]]);flaps(.35,.835,0,.90,.58,.76,x,z);let p=ease(2.45,3.55,tm);if(p>.002){box([.35,1.478,-.38+.38*p],[.185,.019,.76*p],C.yellow);box([.35,1.415-.29*p,.39],[.185,.58*p,.014],C.yellow)}}
 else if(stage===2){conveyor();let u=ease(0,4.35,tm);stripeParcel(-1.41+2.79*u,.89,0,.72,.65,.60)}
 else if(stage===3){conveyor(-1.23,2.52,.81);let walkIn=ease(.1,1.4,tm),grab=ease(1.3,2.35,tm),lift=ease(2.24,3.1,tm),out=ease(3.2,5.65,tm);let rx=1.57-.72*walkIn+.81*out,rz=0;let handA=[.16+grab*.33,.97+lift*.14,-.24],handB=[.16+grab*.33,.97+lift*.14,.24];let hand=[handA,handB],turn=ease(3.05,3.85,tm),angle=Math.PI*(1-turn);floorShadow(rx,rz,.67,.51);human([rx,0,rz],-1,'rider',hand,(tm<1.4||tm>3.65)?tm*.82:0,angle);let cx=(rx+.49*Math.cos(angle))*lift,cz=.49*Math.sin(angle)*lift,by=.89+.03*lift;stripeParcel(cx,by,cz,.63,.56,.58)}
 else if(stage===4){
  // Infinite road loop. Only an explicit delivered status can advance to handover.
  slab(0,0,5.2,2.15);box([0,.002,0],[5.15,.035,1.54],C.road);
  box([0,.026,.82],[5.15,.038,.12],C.white);box([0,.026,-.82],[5.15,.038,.12],C.white);
  for(let i=0;i<8;i++){let x=-2.52+((i*.75-tm*1.05)%5.25+5.25)%5.25;if(x<2.48)box([x,.024,.02],[.29,.012,.032],C.white)}
  for(let i=0;i<4;i++){let x=-2.3+((i*1.6-tm*.53)%5.5+5.5)%5.5;if(x<2.3)tree(x,-1.01)}
  for(let i=0;i<3;i++){let x=-2.4+((i*2-tm*.63)%6+6)%6;if(x<2.3)streetLamp(x,-1.05)}
  bike(-.1,.26,tm)
 }
 else{
  slab(0,0,3.1,1.65);house(.66,-.62);let exchange=ease(.7,2.15,tm),release=ease(2.16,3.15,tm);
  floorShadow(-.74,.15,.81,.65);floorShadow(.80,.15,.81,.65);
  let rh=[.36+.26*exchange-.24*release,1.10-.21*release,-.235],rh2=[rh[0],rh[1],.235];let ch=[.18+.43*exchange-.16*release,1.01+.10*exchange,-.235],ch2=[ch[0],ch[1],.235];
  human([-.82,0,.16],1,'rider',[rh,rh2]);human([.82,0,.16],-1,'customer',[ch,ch2]);
  let px=-.29+.59*exchange+.07*release;stripeParcel(px,.95+.06*exchange,.16,.59,.50,.54);
  tickMark(.36,1.82,.35,ease(2.5,3.4,tm))
 }
 if(!gl)cpuFlush();
}
function animate(now){let delta=Math.min(600,Math.max(0,now-last));last=now;if(!paused){t+=delta;if(advance&&stage<4&&t>=stages[stage].ms){select(stage+1,true)}else if(!advance&&stage<4&&t>=stages[stage].ms+700)t=0;}let tm=stage===5?Math.min(t/1000,4):t/1000;render(tm);requestAnimationFrame(animate)}
ui();requestAnimationFrame(animate);
})();
