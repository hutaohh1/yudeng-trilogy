(function(){
  'use strict';
  const {sin,cos,PI}=Math;
  const unit=x=>Math.min(1,Math.max(0,x));
  const variants={R01:'art-ferry-deck',F01:'art-ferry-deck',R06:'art-inlet',R18:'art-reed-pier',
    T02:'art-twilight',T03:'art-north-quay',T07:'art-escort',T10:'art-still-spindle',T12:'art-breakfast',F06:'art-restored'};
  const towns=['F01','F02','F03','F04','F05'];
  const seasons=towns.flatMap((_,n)=>[1,2,3].map(i=>`town-${n+1}-${i}`));
  const art=g=>g.patrol?.season&&towns.includes(g.room)?`town-${towns.indexOf(g.room)+1}-${g.patrol.season}`:variants[g.room]||g.area.art;
  const wind=t=>.67*sin(1.72*t)+.24*sin(3.85*t+.9)+.19*cos(.61*t);

  // Coordinates are in the 1280 x 720 painting. Only pixels from that painting
  // can enter a patch. The mask fades before the next arch, sill or roof beam.
  const patch=kind=>(x,y,rx,ry=rx,power=1)=>({kind,x,y,rx,ry,power});
  const leaves=patch('leaves'),cloth=patch('cloth'),smoke=patch('smoke'),fall=patch('fall');
  const lamp=patch('lamp'),light=patch('light'),boat=patch('boat'),line=patch('line'),flag=patch('flag');
  const spindle=[line(176,384,79,41),line(336,322,57,47),line(473,285,56,26),
    line(611,279,64,27),line(757,269,63,42),light(95,374,57,85),light(1074,340,167,112)];
  const scenes={
    R01:[leaves(101,42,152,90),leaves(221,26,103,44),lamp(303,176,31,58),leaves(1207,59,93,91),
      lamp(1241,248,22,36),lamp(1063,273,17,28),light(135,251,17,24)],
    R02:[leaves(52,77,106,101),leaves(1026,41,110,99),lamp(260,232,36,62),lamp(789,246,34,57),
      light(1189,254,17,25),light(1217,370,18,23),fall(902,303,8,98,.46),fall(904,409,29,9,.63)],
    R02W:[leaves(1079,76,220,85),lamp(260,237,41,68),lamp(787,240,36,66),light(492,329,155,63)],
    R03:[leaves(97,52,163,85),leaves(1211,98,94,123),lamp(112,245,31,49),line(856,329,60,74,.5)],
    R04:[leaves(66,44,111,71),lamp(202,250,28,47),lamp(609,227,32,51),lamp(1150,223,30,51),light(1194,256,26,40)],
    R05:[leaves(99,62,165,91),lamp(137,158,39,64),lamp(211,242,32,57),lamp(611,299,27,41),lamp(1124,229,32,51),light(801,436,65,41)],
    R06:[leaves(142,60,159,75),leaves(1149,49,148,65),lamp(299,302,23,35),lamp(1018,302,24,36),light(82,331,56,63)],
    R07:[lamp(114,138,27,44),light(131,346,34,70),light(1107,182,41,51),light(480,282,29,63),light(805,282,29,63)],
    R08:[leaves(47,62,125,107),lamp(146,192,24,43),lamp(1114,166,35,56),light(905,271,72,40)],
    R09:[lamp(192,51,32,52),lamp(1085,47,34,51),fall(135,389,38,30),fall(515,645,44,35)],
    R10:[lamp(99,292,25,37),lamp(418,286,26,34),lamp(845,286,26,35),lamp(1181,292,26,36),line(362,269,37,19)],
    R11:[leaves(92,127,99,142),lamp(375,176,34,57),lamp(931,169,34,57),lamp(1212,256,28,44),
      fall(516,417,21,34),fall(642,417,17,34),fall(767,417,21,34)],
    R12:[lamp(254,68,31,59),lamp(1035,68,36,61),light(641,148,180,54),leaves(1149,35,63,46)],
    R13:[leaves(100,98,141,148),lamp(143,303,31,50),lamp(543,306,31,48),lamp(1016,304,31,51),light(1198,229,39,45)],
    R14:[leaves(179,29,213,61),lamp(115,238,26,42),lamp(481,242,26,43),lamp(1096,241,26,46),cloth(682,286,35,67)],
    R15:[light(80,227,36,63),light(1190,230,36,64),light(560,289,129,91),light(274,356,55,30)],
    R16:[leaves(111,70,177,108),leaves(380,53,210,66),light(249,400,47,55),light(642,366,50,64),light(1032,401,45,56),
      fall(800,419,13,10,.4),fall(842,418,10,11,.4)],
    R17:[leaves(171,63,159,87),lamp(110,285,28,40),lamp(776,183,27,44),lamp(1132,185,28,42),lamp(617,231,16,26)],
    R18:[lamp(143,124,32,57),lamp(118,242,22,30),cloth(34,82,34,77),light(350,217,54,38)],
    R19:[leaves(209,42,201,73),cloth(1194,126,122,182),lamp(278,248,27,43),lamp(794,247,24,38),boat(1152,512,191,70)],
    R20:[lamp(103,379,22,34),lamp(994,51,22,33),lamp(795,76,15,24),lamp(1085,226,19,34),
      fall(864,371,49,77),fall(662,645,71,77),fall(231,306,34,37)],
    R21:[leaves(145,48,193,73),lamp(145,255,24,43),boat(486,408,221,57,.8),light(884,372,57,56)],
    S01:[cloth(50,125,80,169),leaves(196,68,155,95),boat(392,331,60,22),lamp(988,289,24,40)],
    S02:[leaves(173,44,191,72),smoke(1017,154,63,148),smoke(1153,107,67,130),light(530,421,54,51)],
    S03:[leaves(341,46,230,84),leaves(640,91,207,121),leaves(1203,69,134,130),lamp(108,378,22,39),cloth(267,331,18,36)],
    S04:[leaves(107,67,156,95),leaves(231,99,85,60),smoke(1124,91,91,116),light(1067,228,43,44)],
    S05:[leaves(147,86,175,105),leaves(1257,33,127,73),lamp(1239,221,29,44),light(705,275,47,25),smoke(614,630,316,84,.6)],
    S06:[lamp(135,249,25,46),lamp(947,72,37,59),lamp(1145,354,31,48),light(302,344,44,45)],
    S07:[leaves(171,251,58,43,.48),light(445,267,24,40),fall(259,392,36,72,.63),light(1153,364,37,47)],
    S08:[lamp(166,305,25,46),lamp(470,160,24,37),lamp(1202,275,26,45),leaves(694,113,68,73,.55),leaves(313,71,37,74,.5)],
    shaft:[light(27,134,29,52),light(1253,134,29,52),leaves(1083,121,58,68,.47),smoke(638,122,133,95,.49)],
    S09:[light(736,221,29,42),light(641,451,34,43,1.55),cloth(846,172,11,111,.22),cloth(939,170,10,112,.23)],
    wick:[line(606,105,215,47,.78),line(994,63,181,37,.69),light(584,473,123,55),light(1031,186,109,93)],
    S10:[cloth(1158,64,84,109),cloth(1233,77,64,125),light(61,453,39,39),light(603,382,34,40),lamp(1070,335,26,43)],
    S11:[cloth(832,236,47,72),lamp(359,308,29,44),light(90,355,70,69),light(1174,371,55,60),leaves(80,43,133,76)],
    S12:[cloth(331,223,33,53),lamp(96,198,27,45),light(1079,209,82,61)],
    S13:[lamp(123,308,27,43),cloth(254,253,27,45),cloth(532,409,61,60,.55),smoke(1160,443,102,77,.43)],
    S14:[lamp(93,310,24,43),lamp(593,308,25,46),lamp(1102,309,25,43),cloth(261,237,28,43),leaves(79,43,143,87)],
    S15:[leaves(1172,66,164,121),lamp(969,379,28,41),smoke(345,432,241,46,.61)],
    S16:[leaves(589,61,169,120),leaves(855,54,139,101),smoke(1091,408,54,72),smoke(591,376,194,76,.51)],
    T01:[leaves(731,61,179,106),leaves(997,80,162,129),leaves(1197,134,101,176),lamp(850,366,34,50),light(414,447,51,48)],
    T02:[leaves(703,78,166,105),leaves(1002,88,179,120),leaves(1175,147,104,169),lamp(851,365,34,50),light(402,449,63,67)],
    T03:[leaves(47,190,104,120),leaves(709,190,102,84),leaves(835,216,106,89),leaves(752,252,65,57,.7),
      lamp(497,338,15,32),lamp(615,338,15,32),lamp(196,458,23,35),light(865,380,58,39),boat(1139,626,160,37)],
    T04:[leaves(92,36,120,71),leaves(359,31,193,49),lamp(187,137,52,90),lamp(502,334,24,42),lamp(1149,206,19,35),
      light(310,396,98,56),boat(568,391,87,40,.75),light(876,106,48,45)],
    T05:[leaves(157,62,203,102),leaves(1149,73,156,93),lamp(281,285,28,40),lamp(548,181,32,36),lamp(1183,185,30,43)],
    T06:[lamp(186,228,29,43),light(891,136,73,55,1.8),light(886,376,53,52),boat(1082,323,71,50),light(184,570,83,58)],
    T07:[lamp(183,229,26,42),cloth(775,184,18,44),cloth(983,184,18,44),light(808,312,35,43),light(884,311,37,41),boat(1066,300,71,47)],
    T08:[leaves(86,98,123,114),leaves(77,420,135,84),light(937,155,59,51,1.4),light(252,495,58,37),light(1084,483,55,47),
      lamp(1105,161,13,26),lamp(808,200,13,24),lamp(1210,252,13,28)],
    T09:spindle,
    T10:spindle,
    T11:[leaves(286,94,167,129),leaves(522,127,164,105),lamp(463,361,19,32),lamp(501,370,19,32),lamp(536,377,19,32),lamp(574,386,18,32)],
    T12:[leaves(136,54,189,88),lamp(141,259,24,42),boat(491,408,211,55,.66),light(885,370,60,54)],
    F06:[lamp(186,228,25,43,.5),leaves(110,33,155,61),cloth(48,134,44,122),light(880,370,95,45,.64)],
    F07:[leaves(136,47,192,96),leaves(574,136,90,39),leaves(1234,150,73,85),smoke(1054,118,104,70,.6),
      fall(645,476,10,24,.59),fall(648,500,25,6,.42),fall(837,410,8,34,.56),fall(840,478,11,11,.55)],
    F08:[lamp(137,237,22,47),cloth(417,86,57,130,.76),leaves(190,47,137,73),flag(993,61,31,23,.75),
      boat(465,365,117,51,.61),boat(649,388,48,25,.65),light(912,351,43,36,.62)],
    F09:[leaves(80,51,127,74),leaves(1194,82,127,120),lamp(608,214,44,61,.88),
      lamp(357,303,28,45,.77),cloth(715,271,25,61,.8),light(112,349,68,46),light(1183,373,56,54)],
    F10:[smoke(1101,309,32,44,.61),lamp(131,353,23,35),light(82,388,45,58),light(961,396,40,26),
      lamp(461,368,19,30),lamp(501,371,19,30),lamp(535,375,17,27),lamp(574,388,15,24),lamp(612,392,17,26)]
  };
  scenes.F01=scenes.R01;scenes.F02=scenes.S02;scenes.F03=scenes.S09;scenes.F04=scenes.S11;scenes.F05=scenes.T11;
  const covers={
    'art-defense':[smoke(430,103,93,32,.53),smoke(888,71,178,60,.38),leaves(1211,444,69,71,.8),
      light(313,183,38,34,1.47),light(1149,254,47,33),light(579,296,94,23),light(993,461,111,37),
      lamp(670,399,14,22),lamp(750,435,12,19),boat(718,395,45,23,.64),boat(301,562,63,37,.52)],
    'round-itinerary':[smoke(378,198,28,59,.41),smoke(252,185,137,52,.55),smoke(795,139,92,71,.44),
      boat(1145,422,26,25,1.1),boat(206,449,31,19),smoke(940,556,164,37,.62)],
    title:[cloth(542,241,123,267,1.45),cloth(673,115,96,127,1.4),light(1071,287,76,102,1.12),
      cloth(1075,409,24,56,1.18),light(889,401,51,39),light(919,150,32,25),lamp(1199,283,17,35)],
    crossing:[boat(1017,528,194,122),smoke(658,482,176,45),flag(734,79,97,43),flag(875,59,103,51)],
    'art-summit':[cloth(1112,451,103,104,1.9),light(930,296,72,36),light(983,471,40,21),
      fall(781,479,22,36),smoke(651,628,158,67),smoke(753,203,91,43)],
    early:[leaves(450,68,188,99),leaves(1134,392,64,90),smoke(448,382,50,54),
      light(153,341,63,61),flag(928,89,111,65,1.65)]
  };
  function cover(canvas,images,id,lowMotion){
    const r={c:canvas.getContext('2d',{alpha:false}),images,time:0};
    const bg=source(r,id);
    const g={lowMotion,area:{art:id}};
    function frame(dt){
      r.time+=dt;
      r.c.drawImage(bg,0,0);
      if(lowMotion)return;
      for(const p of covers[id])animate(r,g,id,bg,p);
      RiverScene.draw(r,g,bg);
    }
    frame(0);
    return lowMotion?null:frame;
  }

  function surface(w,h){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    return canvas.getContext('2d');
  }
  // Keep the original mine layers and their clean plates in the same colour
  // space. Match the more saturated river and tower paintings once per visit.
  const saturation={'art-north-quay':.77,collector:.63,spindle:.72,'art-still-spindle':.84,pass:.82,canal:.8,
    'art-ferry-deck':.9,'art-reed-pier':.9,altar:.83,vault:.84,waterchamber:.84};
  function source(r,key){
    if(r.plate?.key===key)return r.plate.image;
    const raw=r.images[key];
    let image=raw;
    if(!key.startsWith('S')){
      const c=surface(1280,720);
      if(key!=='wick'&&key!=='shaft'){
        c.filter=`saturate(${saturation[key]??.92}) contrast(.975)`;
      }
      c.drawImage(raw,0,0,1280,720);
      c.filter='none';
      if(key==='collector'||key.includes('spindle')){
        c.globalCompositeOperation='screen';
        c.fillStyle='#16365638';c.fillRect(0,0,1280,720);
      }
      image=c.canvas;
    }
    r.plate={key,image,patches:new Map()};
    return image;
  }
  function prepare(p){
    const w=p.rx*2,h=p.ry*2,c=surface(w,h),mask=surface(w,h);
    mask.translate(p.rx,p.ry);mask.scale(p.rx,p.ry);
    const a=mask.createRadialGradient(0,0,0,0,0,1);
    a.addColorStop(0,'#fff');a.addColorStop(p.kind==='boat'?.75:.51,'#fff');
    a.addColorStop(.91,'#ffffff29');a.addColorStop(1,'#ffffff00');
    mask.fillStyle=a;mask.fillRect(-1,-1,2,2);
    return {c,mask:mask.canvas};
  }
  function respond(g,id,p){
    if(id==='S07'&&p.x===445){
      const age=g.mine.echoAge(2);
      if(age>=0)return g.lowMotion?.18:.46*sin(PI*unit(age/.94))**2;
    }
    if(g.area.paintedLamp&&p.x===g.area.hook)return g.lamp?.48:-.34;
    if(id==='T05'&&p.x===281)return -.75*(g.step?1:g.progress);
    if(id==='T07'&&p.x>=808&&p.kind==='light')return g.step>[808,884,1066].indexOf(p.x)*2+1?.54:-.14;
    if(id==='T09'&&p.x===1074)return .28*unit((g.step+g.progress)/6);
    if(id==='T04'&&p.kind!=='leaves')return g.step>Math.floor(p.x/426)?.28:0;
    if(id==='T08'&&p.x===937){
      if(g.step>3)return -.79;
      if(g.fight?.state==='wind')return .53*g.fight.progress;
      if(g.fight?.state==='rest')return -.38;
    }
    if(id==='R05'&&p.kind==='light')return g.step?.26:0;
    if(id==='F09'&&p.x===608)return g.step>=4?.29:.2*g.progress;
    if(id==='F10'&&p.kind==='lamp')return g.step===4?.23:0;
    if(g.area.chapter===4&&p.kind==='light')return .23*(g.step?1:g.progress);
    return 0;
  }
  function animate(r,g,id,bg,p){
    const {kind,x,y,rx,ry}=p,w=2*rx,h=2*ry,left=x-rx,top=y-ry;
    const gain=respond(g,id,p);
    if(g.lowMotion&&!gain)return;
    const cache=r.plate.patches;
    if(!cache.has(p))cache.set(p,prepare(p));
    const {c,mask}=cache.get(p);
    const flow=id==='F07'&&kind==='fall'?(g.step<3?.25+.75*g.progress:1):1;
    const t=g.lowMotion?0:r.time,k=g.lowMotion?0:p.power*(id==='T10'?.46:1)*flow;
    const phase=x*.017+y*.011,breeze=wind(t-x*.00071);
    c.clearRect(0,0,w,h);c.save();
    if(kind==='lamp'||kind==='light'||kind==='boat'){
      if(kind==='boat'){
        c.translate(rx+1.8*k*sin(1.31*t+phase),ry+k*2.2*sin(2.32*t+phase));
        c.rotate(.012*k*sin(1.87*t+phase));c.translate(-rx,-ry);
      }else if(kind==='lamp'){
        c.translate(rx,0);
        c.rotate(k*(.046*breeze+.024*sin(2.45*t+phase)));
        c.translate(-rx,0);
      }
      c.drawImage(bg,left,top,w,h,0,0,w,h);
      if(kind!=='boat'){
        const pulse=gain+k*(.087*sin(3.27*t+phase)+.057*sin(6.8*t-phase)+.032*sin(11.1*t+phase));
        c.globalAlpha=unit(Math.abs(pulse));
        if(pulse>0){
          c.globalCompositeOperation='lighter';
          c.drawImage(bg,left,top,w,h,0,0,w,h);
        }else{
          c.fillStyle='#081526';c.fillRect(-10,-10,w+20,h+20);
        }
      }
    }else if(kind==='flag'||kind==='line'){
      for(let i=0;i<w;i+=2){
        const u=i/w;
        const dy=kind==='flag'?u*(5*sin(5*t-u*7)+3*breeze):sin(PI*u)*(2.7*sin(2.93*t-u*4+phase)+1.7*breeze);
        c.drawImage(bg,left+i,top-k*dy,2,h,i,0,2,h);
      }
    }else{
      for(let i=0;i<h;i+=2){
        const u=i/h;
        let dx=0,dy=0;
        if(kind==='fall'){
          dy=6*sin(u*19-t*8+phase)+2.5*sin(u*39-t*13);
          dx=1.7*sin(u*10-t*6+phase);
        }else if(kind==='smoke'){
          dx=(1-u)*(10*sin(1.36*t+u*7+phase)+5*breeze);
          dy=5.6*sin(t*1.98+u*8);
        }else if(kind==='cloth'){
          dx=u*(7*breeze+3.3*sin(t*3.7-u*4+phase));
          dy=u*.93*cos(t*3+u*3);
        }else{
          dx=(1-u*.77)*(6*breeze+2.9*sin(2.21*t+u*5+phase)+1.1*sin(t*4+u*9));
          dy=1.6*cos(t*2.8+u*5+phase);
        }
        c.drawImage(bg,left-dx*k,top+i-dy*k,w,2,0,i,w,2);
      }
    }
    c.restore();c.globalCompositeOperation='destination-in';c.drawImage(mask,0,0);
    c.globalCompositeOperation='source-over';r.c.drawImage(c.canvas,left,top);
  }
  function draw(r,g,id=g.room){
    const bg=source(r,id==='shaft'||id==='wick'?id:art(g));
    for(const p of scenes[id])animate(r,g,id,bg,p);
  }
  window.YuEnvironment={draw,art,source,wind,scenes,cover,seasons,assets:[...Object.values(variants),...Object.keys(covers),...seasons,'art-sluice-wheels','art-wick-gears','art-salvage','art-tower-arm','art-home-lamp','art-works']};
})();
