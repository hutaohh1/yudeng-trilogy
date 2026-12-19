(function(){
  'use strict';
  const {sin,PI}=Math;
  const unit=x=>Math.max(0,Math.min(1,x));
  const ease=x=>unit(x)**2*(3-2*unit(x));
  const fract=x=>x-Math.floor(x);
  // Coordinates are in painted pixels. Reflections stop below the load-bearing edge.
  const waters={
    'art-defense':[[804,277,141,30],[538,348,176,31],[732,329,78,42],[329,586,156,58],[507,537,100,65]],
    'round-itinerary':[[272,452,255,27],[725,427,303,28],[365,539,295,25]],
    title:[[624,506,320,30],[633,535,163,185],[540,600,92,120]],
    crossing:[[555,555,295,165],[850,610,430,110]],
    early:[[614,337,253,110],[872,392,177,66]],
    quay:[[0,516,766,204],[766,571,514,149],[328,356,492,31]],
    rainwalk:[[632,384,280,44],[445,577,140,31],[626,577,157,31],[847,577,192,30]],
    forge:[[39,423,118,27]],
    arches:[[277,422,258,46],[588,417,149,50],[894,424,286,44]],
    altar:[[223,449,922,47],[0,663,1280,57],[382,609,460,54]],
    shipyard:[[180,356,312,106],[303,580,106,40],[570,578,372,79]],
    vault:[[0,641,1280,79],[167,597,351,44],[633,597,409,44]],
    teahouse:[[0,626,1280,94],[960,456,113,43]],grainstreet:[[0,636,886,84]],
    sunkenstreet:[[0,420,1280,299]],waterchamber:[[310,681,719,39],[627,615,407,66],[178,329,77,16],[235,391,179,13]],
    ringaltar:[[215,194,860,28],[307,222,117,19],[895,222,86,19]],
    choicealtar:[[1069,314,119,42],[145,320,47,41]],
    bell:[[879,578,233,41],[154,572,163,36],[449,383,271,17]],
    bridgebelly:[[201,524,896,196]],reedbank:[[0,565,1280,155],[161,304,257,39],[480,311,290,31],
      [114,473,305,92],[481,472,328,93],[888,474,286,91]],
    grainpier:[[0,570,1280,150],[351,482,132,72],[1128,399,152,32]],
    dawnpier:[[0,640,1280,80],[707,357,573,58]],'art-breakfast':[[0,603,1280,117],[707,326,573,65]],
    terraces:[[0,651,1280,69]],canal:[[0,647,1280,73],[550,421,390,73],[947,454,172,38]],beacons:[[703,362,396,30]],
    daybreak:[[741,424,475,79]],
    'round-summer':[[20,605,1240,115],[705,321,566,68],[198,558,240,47],[503,558,204,47],[783,558,153,47],[990,558,158,47]],
    'round-winter':[[819,448,277,31]],
    S01:[[0,660,1280,60],[87,333,504,25],[0,372,139,52],[709,355,219,26]]
  };
  const piers={
    quay:[[153,505],[387,506],[611,508]],vault:[[99,635],[581,624],[1108,624]],
    grainpier:[[136,558],[325,557],[646,558],[825,557],[936,556]],
    altar:[[317,657],[913,657]],reedbank:[[79,555],[447,563],[856,561],[1224,555]],
    canal:[[44,640],[395,640],[612,637],[766,641],[1108,642]],
    dawnpier:[[160,637],[469,637],[746,637],[968,637],[1183,637]],
    'art-breakfast':[[160,601],[469,601],[746,601],[968,601],[1183,601]],
    'round-summer':[[161,600],[468,600],[745,600],[967,600],[1183,600]],
    S01:[[42,655],[216,649],[493,655],[793,656],[1074,651],[1172,659]]
  };
  function wake(r,x,y,width,speed,phase,opacity){
    for(let i=0;i<2;i++){
      const k=fract(phase+r.time*speed+i*.5),a=width*(.21+.79*k);
      const power=opacity*sin(PI*k)*(1-k*.72);
      r.ring(x+3*k,y,a,a*.145,'#ddf6f4',power,1.15,.18,2.88);
      r.ring(x+3*k+2,y,a+3,a*.145+2,'#bce1e1',power*.54,.8,1.08,2.32);
    }
  }
  // Transparent brushwork extracted from the ferry, sluice and bridge plates.
  function foam(r,tile,x,y,w,h,power){
    r.c.globalAlpha=power;
    r.c.drawImage(r.images['art-flow'],tile%2*192,Math.floor(tile/2)*96,192,96,x-w/2,y-h/2,w,h);
  }
  // Crests travel through fixed patches of water. The painting underneath
  // stays still, including at the banks. Neighbouring eddies break the crests.
  function ripples(r,[x,y,w,h],rough=false){
    const c=r.c,t=r.time,span=Math.min(rough?164:97,w*.56);
    const n=Math.ceil(w*h/2610+w/41);
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.lineCap='round';
    const bands=Math.ceil(w*h/(rough?5700:3900)+w/97);
    for(let i=0;i<bands;i++){
      const seed=i+x*.34+y*.17,depth=fract(seed*.819);
      const size=(.71+.58*depth)*Math.min(1,h/64+.39);
      const f=fract(seed*.319+t*(.19+.15*fract(seed*.434))*(rough?1.69:1));
      const swell=sin(f*PI),length=Math.min(w*.55,(rough?174:131)*size*(.64+.46*swell));
      const height=Math.min(h*.74,length*(rough?.63:.28));
      const u=x+length*.42+(w-span-length*.84)*fract(seed*.614)+span*f;
      const v=y+height*.48+depth*(h-height*.96)+(.55-swell)*height*.27+sin(t*2+i);
      const tile=rough?(i%2?8:5):(i%6<4?i%2:2+i%2);
      foam(r,tile,u,v,length,height,swell*swell*(rough?.69:.62));
    }
    for(let i=0;i<n;i++){
      const seed=i+17*y+x;
      const z=fract(seed*.61803),scale=.53+.47*z;
      const f=fract(seed*.3178+t*(.28+.22*fract(seed*.129))*(rough?1.7:1));
      const a=x+(w-span)*fract(seed*.75487)+span*f;
      const b=y+z*h+sin(seed+t*2.8)*Math.min(h*.08,2.1);
      const crest=sin(PI*f)**1.6;
      const length=(5+fract(seed*.391)*24)*scale*crest*(rough?1.65:1);
      const bend=sin(i*5.7+t*2)*scale*(rough?3.7:1.4);
      const alpha=crest*(.08+.22*fract(seed*.233));
      c.globalAlpha=alpha*.54;
      c.lineWidth=scale*2.3;c.strokeStyle='#15353d';
      c.beginPath();c.moveTo(a-length,b+2);c.quadraticCurveTo(a,b+bend+2,a+length*.34,b+1);c.stroke();
      c.globalAlpha=alpha;
      c.strokeStyle=i%4?'#d5f3ef':'#ffebbd';c.lineWidth=scale*(rough?2.3:1.42);
      c.beginPath();c.moveTo(a-length,b);
      c.quadraticCurveTo(a-length*.67,b+bend,a-length*.25,b+bend*.68);
      c.moveTo(a-length*.08,b+bend*.56);c.lineTo(a+length*.29,b-.6);
      c.stroke();
    }
    c.restore();
  }
  function surface(r,g){
    if(g.lowMotion)return;
    const id=g.room==='T12'?'art-breakfast':g.area.art;
    if(id==='daybreak'){
      r.c.save();
      clip(r.c,[[749,425],[936,439],[1213,455],[1213,468],[1112,469],[1112,488],
        [1084,497],[1083,484],[930,484],[930,501],[903,501],[891,483],[828,469],[813,441],[749,443]]);
    }
    for(const rect of waters[id]||[])ripples(r,g.room==='F06'?[704,362,437,30]:rect,['bridgebelly','arches'].includes(id));
    if(id==='daybreak')r.c.restore();
    for(const [x,y] of piers[id]||[])wake(r,x,y,55,.56,x*.013,.61);
  }
  // Mouth (x,y,width), landing (x,y,width), size of the splash. The
  // trajectory is parameterized by flight time rather than vertical distance.
  const streams={
    R02:[[900,208,3,903,413,5,16]],
    R07:[[329,316,159,329,440,159,0],[640,315,215,640,440,215,0],[942,316,137,942,440,137,0]],
    R09:[[141,362,51,127,407,63,26]],
    R11:[[519,387,23,514,447,33,46],[642,386,24,642,447,32,51],[764,387,23,769,447,32,46]],
    R16:[[801,410,7,797,427,13,9],[840,410,7,844,427,13,9]],
    R20:[[891,159,91,891,174,99,0],[215,312,33,243,427,47,0],
      [877,293,76,847,437,105,0],[697,579,61,651,669,145,57]],
    S07:[[250,326,9,258,450,72,27]],
    F07:[[645,452,6,648,500,9,15],[837,345,4,839,483,6,10]],
    'art-summit':[[781,440,12,780,489,22,0]]
  };
  function cascade(r,spec,flow){
    const [x0,y0,w0,x1,y1,w1,splash]=spec;
    const c=r.c,h=y1-y0,t=r.time,pace=Math.sqrt(146/h);
    const count=Math.ceil(7+w1*.34+h*.056);
    const path=(u,side)=>x0+(x1-x0)*u+side*(w0+(w1-w0)*u);
    c.save();c.lineCap='round';
    c.beginPath();
    c.moveTo(x0-w0/2,y0);c.lineTo(x0+w0/2,y0);
    c.quadraticCurveTo(x1+w1/2,y0+h*.28,x1+w1/2,y1);
    c.lineTo(x1-w1/2,y1);
    c.quadraticCurveTo(x1-w1/2,y0+h*.28,x0-w0/2,y0);c.clip();
    for(let i=0;i<Math.ceil(w1/11)+5;i++){
      const f=fract(i*.713+t*pace*(.74+.34*fract(i*.413)));
      const x=path(f,fract(i*.618)-.5),width=Math.min(48,w0+(w1-w0)*f);
      const tile=Math.abs(x1-x0)>12?7:6;
      foam(r,tile,x,y0+h*f*f,width,h*(.18+.55*f),.61*flow*sin(f*PI));
    }
    for(let i=0;i<count;i++){
      const seed=i+x0*.23,side=fract(seed*.618)-.5;
      const u=fract(seed*.409+t*pace*(.93+.42*fract(seed*.317)));
      const v=Math.max(0,u-.038-.042*fract(seed*.551));
      const x=path(u,side),y=y0+h*u*u;
      const power=flow*sin(PI*u)**.66;
      const dx=sin(seed*2.1+u*11)*Math.min(1.3,w0*.16);
      c.lineWidth=.65+fract(i*.37)*1.66;
      c.globalAlpha=power*(.24+.26*fract(i*.463));
      c.strokeStyle=i%3?'#c4edf2':'#e2f6f7';
      c.beginPath();c.moveTo(path(v,side),y0+h*v*v);
      c.quadraticCurveTo(x+dx,(y+y0+h*v*v)*.5,x,y);c.stroke();
      if(i%4===0&&w1>25){
        c.globalAlpha=power*.19;c.lineWidth=3.2;
        c.strokeStyle='#84d1d9';c.stroke();
      }
    }
    c.restore();
    if(!splash)return;
    const size=Math.min(1,splash/30);
    c.save();
    for(let i=0;i<3;i++){
      const f=fract(t*.97+i/3);
      foam(r,9,x1+(i-1)*w1*.25,y1-4*f*size,w1*.81+10,6+f*28*size,flow*.9*sin(f*PI));
    }
    c.restore();
    for(let i=0;i<14;i++){
      const f=fract(i*.419+t*(1.6+.97*fract(i*.618)));
      const x=x1+(fract(i*.714)*2-1)*(w1*.34+f*size*18);
      const y=y1-4*f*(1-f)*size*(3+11*fract(i*.354));
      r.line([[x,y],[x+.45,y+1.4]],'#e1fbff',1.55,flow*.76*sin(f*PI));
    }
    if(w1>19){
      const u=fract(t*.59+x1);
      r.mist(2,x1+sin(t*2)*4,y1-4-10*u,w1*1.45,26+28*u,flow*.37*sin(u*PI));
    }
    wake(r,x1,y1,splash,.9,x1*.11,.85*flow);
  }
  function falls(r,g,id){
    const paths=streams[id];
    if(!paths)return;
    const c=r.c;
    const flow=id==='F07'&&g.step<3?.37+.63*g.progress:1;
    c.save();
    if(id==='R07'){
      // Gaps between the chains, above the handrail.
      c.beginPath();
      for(const [l,h] of [[248,277],[287,306],[318,328],[339,346],[358,377],[389,399],
        [531,569],[581,611],[624,638],[651,664],[676,702],[717,747],[875,887],[900,917],
        [930,954],[970,985],[1001,1007]])c.rect(l,315,h-l,125);
      c.clip();
    }else if(id==='R20'){
      c.beginPath();
      c.rect(836,158,108,17);c.rect(192,311,77,32);c.rect(208,393,76,42);
      c.rect(778,293,137,146);c.rect(557,579,176,129);c.clip();
    }else if(id==='F07'){
      c.beginPath();c.rect(625,451,47,58);c.rect(826,344,27,95);c.rect(824,468,33,24);c.clip();
    }
    for(const path of paths)cascade(r,path,flow);
    c.restore();
    if(id==='S07')wake(r,214,473,21,.75,.18,.69);
    if(id==='R20'){
      c.save();clip(c,[[571,671],[724,667],[779,720],[522,720]]);
      for(let i=0;i<5;i++){
        const f=fract(i*.2+r.time*.92);
        foam(r,9,646+sin(i*4)*42,660+f*58,83+103*f,63,sin(PI*f)*.94);
      }
      c.restore();
    }
  }
  function wheel(r,bg,x,y,radius,angle,hole=0){
    const c=r.c;
    c.save();c.translate(x,y);c.beginPath();c.arc(0,0,radius,0,2*PI);
    if(hole){c.moveTo(hole,0);c.arc(0,0,hole,0,2*PI);}
    c.clip('evenodd');c.rotate(angle);
    c.drawImage(bg,x-radius,y-radius,2*radius,2*radius,-radius,-radius,2*radius,2*radius);
    c.restore();
  }
  function sluice(r,g,bg,t){
    const c=r.c,s=g.step;
    const turn=(s>=2?.57:.16)*t+1.82*(s>=4?1:s===3?g.progress:0);
    c.save();c.beginPath();c.rect(380,149,400,292);c.clip();
    for(const [x,y,rx,ry,u,angle] of [[518,319,118,160,0,turn],[708,303,50,69,248,-turn*2.32]]){
      c.save();c.translate(x,y);c.scale(rx/ry,1);c.rotate(angle);
      c.drawImage(r.images['art-sluice-wheels'],u,0,2*rx,2*ry,-ry,-ry,2*ry,2*ry);
      c.restore();
    }
    // The axle runs in front of both faces. The tie and the stanchions do not rotate.
    for(const shape of [
      [[479,357],[510,352],[510,335],[496,331],[498,303],[512,282],[551,278],[571,290],[671,290],
        [681,281],[698,284],[710,273],[729,280],[731,321],[715,336],[695,337],[695,411],[676,411],
        [677,321],[574,321],[570,340],[580,354],[617,354],[617,379],[602,379],[602,445],[584,445],
        [584,379],[554,379],[554,445],[534,445],[534,379],[510,379],[510,445],[489,445],[489,379],[479,379]],
      [[383,294],[467,257],[553,217],[646,169],[646,179],[555,226],[470,266],[383,304]],
      [[455,445],[455,433],[476,433],[476,445]]
    ]){
      c.save();clip(c,shape);c.drawImage(bg,0,0);c.restore();
    }
    c.restore();
  }
  function tower(r,g,t){
    const c=r.c,f=g.fight,stopped=g.step>=4;
    if(!r.towerArm){
      const a=document.createElement('canvas');
      a.width=1040;a.height=176;
      const ctx=a.getContext('2d');
      ctx.filter='saturate(.63) contrast(.975)';
      ctx.drawImage(r.images['art-tower-arm'],0,0);
      ctx.filter='none';ctx.globalCompositeOperation='screen';
      ctx.fillStyle='#16365638';ctx.fillRect(0,0,a.width,a.height);
      ctx.globalCompositeOperation='destination-in';ctx.drawImage(r.images['art-tower-arm'],0,0);
      r.towerArm=a;
    }
    const part=i=>c.drawImage(r.towerArm,208*i,0,208,176,520,200,208,176);
    const rotate=(x,y,a)=>{c.translate(x,y);c.rotate(a);c.translate(-x,-y);};
    const wind=f?.state==='wind'?unit(f.progress):0;
    const load=ease(wind/.71)*(1-ease((wind-.77)/.23));
    const snap=stopped?1:f?.state==='hit'?1:f?.state==='rest'?1-ease(f.clock/.57):ease((wind-.8)/.2);
    const idle=stopped?0:sin(t*1.84)*.048;
    const lift=idle+load*.23-snap*.18;
    const grasp=stopped?-.06:.065*sin(2.2*t+.9)+.14*load-.21*snap;
    part(0);
    c.save();rotate(637,252,lift);
    c.save();rotate(593,290,grasp);part(2);c.restore();
    c.save();rotate(627,299,-grasp);part(3);c.restore();
    part(1);c.restore();
    c.save();rotate(709,300,stopped?0:.19*sin(t*2.36-.6)+.31*load-.22*snap);
    part(4);c.restore();
  }
  function cord(r,x,y,length,t,pull=0){
    const swing=sin(2.7*t+x)*9*(1-pull),end=y+length+pull*45;
    const a=[[x,y],[x+swing*.35,y+length*.55],[x+swing,end]];
    r.line(a,'#361811',5);r.line(a,'#bf4831',2.5);
    r.ring(x+swing,end,5,6,'#ffca7a',1,2);
    for(let j=-3;j<=3;j++)r.line([[x+swing,end+6],[x+swing+j*2+sin(4*t+j*.5)*4,end+29-Math.abs(j)]],j?'#993226':'#ffaf59',2);
  }
  function board(r,g,bg){
    const {x,y,w}=g.board,c=r.c;
    // The two shackles under the painted gantry carry the travelling step.
    for(const [i,a] of [x+18,x+w-18].entries()){
      const pulley=i?829:482;
      r.line([[pulley,384],[a,y+6]],'#281e1a',4);
      r.line([[pulley,384],[a,y+6]],'#ceb486',1.2);
    }
    c.save();
    clip(c,[[x+11,y-5],[x+w-11,y-5],[x+w,y+9],[x+w,y+19],[x,y+19],[x,y+9]]);
    c.drawImage(bg,510,356,278,28,x,y-5,w,24);
    c.restore();
    for(const a of [x+18,x+w-18])c.drawImage(bg,475,370,15,20,a-7,y-2,15,20);
    r.prop('lever',309,557,67);
  }
  function clip(c,points){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.clip();
  }
  function boat(r,g,bg){
    const c=r.c,dy=g.heave;
    if(!g.lowMotion){
      // The hull, gangway and character feet share the same heave.
      for(const [x,w,top,edge] of [[766,82,429,435],[848,432,432,447]]){
        c.drawImage(bg,x,top,w,edge-top,x,top,w,edge-top+dy);
        c.drawImage(bg,x,edge,w,537-edge,x,edge+dy,w,537-edge);
      }
      c.drawImage(bg,766,537,514,34,766,537+dy,514,34-dy);
      ripples(r,[766,537+dy,514,34-dy]);
      // The upper end is fastened to the pier and the lower rests on the deck.
      c.save();
      clip(c,[[800,404],[850,404],[965,471+dy],[901,474+dy],[868,457+dy],[816,421]]);
      c.drawImage(bg,800,405,168,67,800,405,168,67+dy);
      c.restore();
      c.drawImage(bg,879,385,23,43,879,385,23,43);
    }
  }
  function foreground(r,g){
    const c=r.c,dy=g.heave,bg=YuEnvironment.source(r,YuEnvironment.art(g));
    c.save();c.translate(0,dy);
    clip(c,[[777,438],[822,455],[882,468],[952,476],[1034,481],[1171,484],[1280,484],
      [1280,502],[1040,495],[934,489],[863,480],[800,460]]);
    c.drawImage(bg,0,0);c.restore();
    if(g.room==='R01'&&!g.step){
      const k=g.motion?.id==='retrieve'?g.motion.time/g.motion.duration:0;
      if(k>=9/16)return;
      const bob=g.lowMotion?0:sin(r.time*2.7),pull=ease((k-.5)/.0625);
      const x=962-1.5*pull,y=470+dy+3-34*pull;
      c.save();c.translate(x,y);c.rotate((.21+.08*bob)*(1-pull));
      r.glow(0,19,47,'255,185,69',.42+.1*bob);
      c.drawImage(r.images['art-salvage'],-10,-2,20,31);
      c.restore();
    }
  }
  function reedbank(r,g,bg){
    if(g.lowMotion)return;
    const c=r.c,t=r.time;
    // A gust travels from the water to the tips; the roots end behind the planks.
    c.save();clip(c,[[985,27],[1280,27],[1280,343],[888,343],[914,233],[983,165]]);
    c.translate(1100,343);
    c.transform(1,0,-.038*YuEnvironment.wind(t-.65),1,0,0);
    c.drawImage(bg,-1100,-343);
    c.restore();
    const f=g.fight;
    const hit=f?.state==='hit'?f.clock:f?.state==='rest'?.18+f.clock:Infinity;
    const pull=g.motion?.id==='moor'?g.motion.time/g.motion.duration:0;
    const impulse=hit<1?Math.exp(-hit*6)*sin(hit*31)*5:
      6*ease((pull-.27)/.18)-10*ease((pull-.45)/.16)+4*ease((pull-.65)/.25);
    const sag=1.3+1.9*sin(t*2.2-1)+.65*sin(4*t+2.5)+impulse;
    for(const [x,sign] of [[468,1],[834,-1]]){
      c.save();c.beginPath();c.rect(Math.min(x,651),284,183,28);c.clip();
      c.translate(x,294);c.transform(1,sign*sag/183,0,1,0,0);
      c.drawImage(bg,-x,-294);c.restore();
    }
    if(pull>.24&&pull<.85){
      const u=ease((pull-.24)/.17)*(1-ease((pull-.7)/.15));
      const x=855-(5+13*ease((pull-.47)/.09))*u,y=294-18*u;
      c.save();c.translate(855,294);c.rotate(Math.atan2(y-294,x-855));
      c.drawImage(bg,520,293,33,9,0,-4,Math.hypot(y-294,x-855),8);
      c.restore();
    }
  }
  function breakwater(r){
    const c=r.c;
    c.save();
    clip(c,[[480,516],[817,516],[832,536],[852,549],[857,567],[882,574],[887,610],[842,616],[830,640],[905,644],[889,678],[953,682],[987,720],[422,720],[414,671],[374,656],[403,619],[408,578],[418,561],[439,552],[462,548]]);
    ripples(r,[325,514,678,206]);
    c.restore();
  }
  function draw(r,g,bg){
    const c=r.c,id=g.area.art,s=g.step,t=g.lowMotion?0:r.time;
    const u=g.lowMotion?1:ease(g.timer*1.5);
    const time=r.time;
    r.time=t;
    surface(r,g);
    if(g.area.hook&&!g.area.paintedLamp){
      if(g.area.home){
        const retract=s===0?0:s===1?unit(g.timer/.52):1;
        if(retract<1)cord(r,g.area.hook,211-179*retract*retract,139,t,0);
      }else r.prop('lantern_post',g.area.hook-34,g.area.y,212);
    }
    switch(id){
      case 'quay':boat(r,g,bg);break;
      case 'reedbank':reedbank(r,g,bg);break;
      case 'teahouse':{
        const lift=s>=2?1:s===1?g.progress:0;
        const edge=g.area.sill-4;
        // Only the bay changes perspective. Keep the eaves, drain and paving fixed.
        c.drawImage(bg,238,352,533,30,238,352,533,edge-352);
        c.drawImage(bg,238,382,533,117,238,edge,533,499-edge);
        const end=edge-1-lift*(edge-244);
        c.drawImage(bg,316,265,366,117,316,235,366,edge-235);
        c.drawImage(bg,316,183,366,84,316,235,366,end-235);
        if(lift>.02){
          r.line([[324,end],[349-25*lift,edge]],'#603e2a',6);
          r.line([[674,end],[627+46*lift,edge]],'#603e2a',6);
        }
        if(s===2)r.glow(612,edge-31,67,'255,216,138',.58);
        break;
      }
      case 'rainwalk':{
        if(!s||!g.record.kite){
          const sway=YuEnvironment.wind(t)*18;
          r.line([[1027,42],[1008,154],[968+sway,334]],'#29211a',3);
          r.line([[1027,42],[1008,154],[968+sway,334]],'#f3d9ac',1);
          c.save();c.translate(968+sway,337);c.rotate(.17*sin(t*2));
          c.drawImage(r.images['river-relics'],512,768,256,256,-57,-44,114,114);c.restore();
        }
        if(s)r.glow(231,362,116,'255,205,128',.61);
        break;
      }
      case 'grainstreet':{
        const timber=r.images['art-reed-pier'];
        for(const x of [846,1031]){
          r.shadow(x+8,484,23);
          c.drawImage(timber,433,423,27,116,x,384,19,101);
        }
        c.drawImage(timber,520,350,271,43,823,374,251,28);
        r.prop('old_contract',938,378,48);
        break;
      }
      case 'rear':{
        // The break in the paving shares its edges with collision geometry.
        if(!g.lowMotion)breakwater(r);
        board(r,g,bg);break;
      }
      case 'vault':wheel(r,bg,1138,339,49,t*.25,18);break;
      case 'waterchamber':
        for(let i=0;i<7;i++){
          const x=478+77.65*i;
          const k=s?unit(g.timer*3-i*.34):.06*sin(t*1.4+i);
          wheel(r,bg,x,305,22,k*PI/2);
          if(k>0)r.glow(x,305,56,'106,255,240',k*.69);
        }
        break;
      case 'bridgebelly':
        for(const [i,x] of [237,1019].entries()){
          const k=s>i?1:s===i?g.progress:0;
          const angle=(i?1:-1)*(1.5-1.08*ease(k));
          const foot=x+(i?-1:1)*33;
          r.shadow(foot,409,23);
          c.save();c.translate(foot,409);c.rotate(angle);
          c.drawImage(r.images['art-reed-pier'],429,423,33,114,-9,-51,18,51);
          c.restore();
        }
        break;
      case 'lowlane':{
        const level=Math.round(549-38*(Math.max(0,s-1)+(s?u:0)));
        c.drawImage(bg,0,551,1280,169,0,level,1280,720-level);
        if(!g.lowMotion)ripples(r,[0,level,1280,720-level]);
        r.prop('wood_dock',838,437,76,1,380);
        r.prop('ladder',687,485,121);
        if(s)r.glow(316,279,94,'255,207,99',.82);
        break;
      }
      case 'school':r.prop('old_contract',870,533,56);break;
      case 'bell':{
        if(!g.lowMotion){
          const kick=s?sin(g.timer*5)*Math.exp(-g.timer*.76):0;
          c.save();clip(c,[[505,39],[630,39],[692,129],[721,273],[736,379],[414,379],[451,182]]);
          c.translate(570,39);c.rotate(-.003*YuEnvironment.wind(t)-.04*kick);
          c.drawImage(bg,-570,-39);c.restore();
          c.save();c.beginPath();c.rect(725,72,54,343);c.clip();
          c.translate(756,72);c.rotate(.048*g.progress+.015*sin(t*2.3)*(1-g.progress));
          c.drawImage(bg,-756,-72);c.restore();
        }
        break;
      }
      case 'shipyard':{
        const k=g.progress;
        if(k){
          wheel(r,bg,679,365,12,-k*10);
          c.drawImage(bg,732,341+2.6*sin(k*PI*9),51,48,732,341,51,48);
        }
        break;
      }
      case 'sluice':sluice(r,g,bg,t);break;
      case 'shop':
        if(g.room==='T01')cord(r,652,218,219,t,s===2?1:g.progress);break;
      case 'collector':if(!g.lowMotion)tower(r,g,t);break;
      case 'spindle':
        if(g.relay)for(let i=0;i<3;i++){
          const x=[405,683,831][i],y=[268,246,224][i],k=unit((s-2*i-1)+g.progress);
          wheel(r,bg,x,y,18,(i%2?-1:1)*k*PI*2+sin(t*1.6)*.026);
          if(k)r.glow(x,y,74,'255,214,134',k*.49);
        }
        if(g.area.home){
          const {start,home:h,y}=g.area;
          const x=start+h.pace;
          for(let i=0;i<4;i++)r.line([[x+i*5,y-2],[x+3+i*5,y-3-i%2]],'#ca8856',2.6);
          if(g.home.furthest>=4){
            r.glow(h.meet,y-6,88,'255,179,69',.63,.24);
            for(let i=0;i<2;i++)r.ring(h.meet+i*8,y-1,3+i,1.15,'#57301a',.86,2.8);
          }
        }else if(!g.relay){
          r.prop('old_contract',835,484,50);
          r.glow(835,456,72,'255,226,155',.54);
        }
        break;
      case 'daybreak':
        if(g.room==='T11'){
          r.prop('lever',410,554,59,1,undefined,-.35+.67*(s>3?1:g.progress));
          if(s<4)r.line([[120,542],[411,542],[1080,542]],'#ffca6f',2,.9-.69*g.progress);
        }
        break;
    }
    r.time=time;
  }
  window.RiverScene={draw,foreground,surface,falls};
})();
