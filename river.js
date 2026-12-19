(function(){
  'use strict';
  const {sin,PI}=Math;
  const unit=x=>Math.max(0,Math.min(1,x));
  const ease=x=>unit(x)**2*(3-2*unit(x));
  // Coordinates are in painted pixels. Reflections stop below the load-bearing edge.
  const waters={
    'art-defense':[[804,277,141,30],[538,348,176,31],[732,329,78,42],[329,586,156,58],[507,537,100,65]],
    'round-itinerary':[[272,452,255,27],[725,427,303,28],[365,539,295,25]],
    title:[[624,506,320,30],[633,535,163,185],[540,600,92,120]],
    crossing:[[555,555,295,165],[850,610,430,110]],
    early:[[614,337,253,110],[872,392,177,66]],
    quay:[[0,516,766,204],[766,571,514,149],[328,356,492,31]],
    arches:[[277,422,258,46],[588,417,149,50],[894,424,286,44]],
    school:[[0,589,1280,130]],altar:[[223,449,922,47],[0,663,1280,57],[382,609,460,54]],
    shipyard:[[180,356,312,106],[303,580,106,40],[570,578,372,79]],
    vault:[[0,641,1280,79],[167,597,351,44],[633,597,409,44]],
    teahouse:[[0,626,1280,94],[960,456,113,43]],grainstreet:[[0,636,886,84]],
    sunkenstreet:[[0,420,1280,299]],waterchamber:[[310,681,719,39],[627,615,407,66],[178,329,77,16],[235,391,179,13]],
    ringaltar:[[215,194,860,28],[307,222,117,19],[895,222,86,19]],
    choicealtar:[[1069,314,119,42],[145,320,47,41]],
    bell:[[879,578,233,41],[154,572,163,36],[449,383,271,17]],
    bridgebelly:[[201,524,896,196]],reedbank:[[0,565,1280,155],[161,304,257,39],[480,311,290,31],
      [114,473,305,92],[481,472,328,93],[888,474,286,91]],
    grainpier:[[0,565,1280,155]],dawnpier:[[0,593,1280,127],[707,326,573,67]],
    terraces:[[0,651,1280,69]],canal:[[0,647,1280,73],[550,421,390,73],[947,454,172,38]],beacons:[[703,362,396,30]],
    daybreak:[[644,423,203,45]],
    'round-summer':[[20,605,1240,115],[705,321,566,68],[198,558,240,47],[503,558,204,47],[783,558,153,47],[990,558,158,47]],
    'round-winter':[[819,448,277,31]]
  };
  function ripples(r,bg,[x,y,w,h],t,rough=false,top=y,height=h){
    const c=r.c;
    for(let j=0;j<height;j+=2){
      const fade=unit(Math.min(j,height-j)/12);
      const dx=(sin(t*2.8+j*.21)*2.6+sin(t*4.6-j*.49)*1.25)*fade*(rough?1.55:1);
      const row=Math.min(2,height-j);
      c.drawImage(bg,x+dx,y+j*h/height,w,row*h/height,x,top+j,w,row);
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
      // Keep the hull rigid between its sheer and waterline. Only the narrow
      // strips behind it and its reflection stretch to meet the fixed quay.
      for(const [x,w,top,edge] of [[766,82,429,435],[848,432,432,447]]){
        c.drawImage(bg,x,top,w,edge-top,x,top,w,edge-top+dy);
        c.drawImage(bg,x,edge,w,537-edge,x,edge+dy,w,537-edge);
      }
      ripples(r,bg,[766,537,514,34],r.time,false,537+dy,34-dy);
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
    for(let y=27;y<343;y+=2){
      const sway=(343-y)/316*(11*YuEnvironment.wind(t-y*.002)+3.5*sin(t*3.2-y*.016));
      c.drawImage(bg,874-sway,y,420,2,874,y,420,2);
    }
    c.restore();
    const f=g.fight;
    const hit=f?.state==='hit'?f.clock:f?.state==='rest'?.18+f.clock:Infinity;
    const pull=g.motion?.id==='moor'?g.motion.time/g.motion.duration:0;
    const impulse=hit<1?Math.exp(-hit*6)*sin(hit*31)*5:
      6*ease((pull-.27)/.18)-10*ease((pull-.45)/.16)+4*ease((pull-.65)/.25);
    for(let x=468;x<834;x+=2){
      const u=(x-468)/366;
      const sag=sin(PI*u)*(1.7+1.5*sin(t*2.2-u*2)+.65*sin(4*t+u*5)+impulse);
      c.drawImage(bg,x,281-sag,2,28,x,281,2,28);
    }
    if(pull>.24&&pull<.85){
      const u=ease((pull-.24)/.17)*(1-ease((pull-.7)/.15));
      const x=855-(5+13*ease((pull-.47)/.09))*u,y=294-18*u;
      c.save();c.translate(855,294);c.rotate(Math.atan2(y-294,x-855));
      c.drawImage(bg,520,293,33,9,0,-4,Math.hypot(y-294,x-855),8);
      c.restore();
    }
  }
  function breakwater(r,bg,t){
    const c=r.c;
    c.save();
    clip(c,[[480,516],[817,516],[832,536],[852,549],[857,567],[882,574],[887,610],[842,616],[830,640],[905,644],[889,678],[953,682],[987,720],[422,720],[414,671],[374,656],[403,619],[408,578],[418,561],[439,552],[462,548]]);
    ripples(r,bg,[325,514,678,206],t,false);
    c.restore();
  }
  function draw(r,g,bg){
    const c=r.c,id=g.area.art,s=g.step,t=g.lowMotion?0:r.time;
    const u=g.lowMotion?1:ease(g.timer*1.5);
    const time=r.time;
    r.time=t;
    if(!g.lowMotion){
      for(const rect of waters[id]||[]){
        const zone=g.room==='F06'?[704,362,437,30]:rect;
        ripples(r,bg,zone,t,id==='bridgebelly');
      }
    }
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
        if(!g.lowMotion)breakwater(r,bg,t);
        board(r,g,bg);break;
      }
      case 'vault':
        if(!g.lowMotion){
          // Flow through the gaps between the gate chains without moving the links.
          for(const [l,h] of [[248,277],[287,306],[318,328],[339,346],[358,377],[389,399],
            [531,569],[581,611],[624,638],[651,664],[676,702],[717,747],[875,887],[900,917],
            [930,954],[970,985],[1001,1007]]){
            for(let j=0;j<125;j+=3){
              const dy=sin(j*.18-t*7.7+l)*4*sin(PI*j/125);
              c.drawImage(bg,l,315+j-dy,h-l,3,l,315+j,h-l,3);
            }
          }
        }
        wheel(r,bg,1138,339,49,t*.25,18);break;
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
        if(!g.lowMotion)ripples(r,bg,[0,551,1280,169],t,false,level,720-level);
        r.prop('wood_dock',838,437,76,1,380);
        r.prop('ladder',687,485,121);
        if(s)r.glow(316,279,94,'255,207,99',.82);
        break;
      }
      case 'school':r.prop('old_contract',870,533,56);break;
      case 'bell':{
        if(!g.lowMotion){
          const kick=s?sin(g.timer*5)*Math.exp(-g.timer*.76):0;
          for(let j=0;j<352;j+=2){
            const k=j/352;
            const dx=sin(k*PI/2)*(.88*YuEnvironment.wind(t)+15*k*k*kick);
            c.drawImage(bg,421-dx,20+j,302,2,421,20+j,302,2);
          }
          for(let j=0;j<342;j+=2){
            const k=j/342;
            const dx=(5*sin(k*3+t*2.3)*(1-g.progress)-16*g.progress)*k;
            c.drawImage(bg,728-dx,72+j,47,2,728,72+j,47,2);
          }
        }
        break;
      }
      case 'shipyard':{
        const k=g.progress;
        if(k){
          wheel(r,bg,679,365,12,-k*10);
          for(let j=0;j<48;j+=2){
            const shift=sin(PI*j/48)*sin(k*PI*9-j*.17)*2.6;
            c.drawImage(bg,732,341+j+shift,51,2,732,341+j,51,2);
          }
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
  window.RiverScene={draw,foreground};
})();
