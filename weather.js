(function(){
  'use strict';
  const {sin,cos,PI}=Math;
  const fract=n=>n-Math.floor(n);

  // Mist banks in the openings of each painting: left, centre Y, span,
  // height, tint on the original mountain atlas and optional density.
  const banks={
    R01:[[365,230,449,79,2],[516,346,290,38,2]],
    R02:[[984,329,231,46]],R02W:[[452,212,510,82],[660,342,247,43]],
    R03:[[438,361,255,66],[900,362,196,68]],R04:[[245,365,145,39]],
    R05:[[18,367,151,54,2]],R06:[[399,197,409,73]],
    R07:[[75,228,115,68,2],[1073,225,108,61,2]],
    R08:[[843,313,140,56]],R09:[[349,173,416,68]],
    R10:[[197,342,843,56,2]],R11:[[77,338,161,73,2],[1061,386,93,56,2]],
    R12:[[312,182,663,36,2]],R13:[[1102,212,127,51]],
    R15:[[215,236,178,67],[841,242,169,79]],
    R16:[[934,274,234,84,2]],R17:[[174,257,357,112]],
    R18:[[310,141,423,56]],R19:[[576,323,196,57]],
    R20:[[64,221,245,91,2]],R21:[[694,310,69,34,3],[850,358,331,52,3]],
    S01:[[90,133,770,72,2],[505,113,495,89,2]],S02:[[357,121,527,82,2]],
    S03:[[377,263,618,102]],S04:[[207,336,181,76],[622,302,205,77]],
    S05:[[170,607,850,176],[188,317,569,73]],
    S06:[[208,337,139,52],[974,421,143,48]],
    S07:[[969,417,174,53],[101,137,82,107]],S08:[[776,64,251,92]],
    shaft:[[484,111,279,103,2],[428,519,363,138]],
    wick:[[247,419,357,86,3],[685,436,317,76,3]],
    S09:[[77,402,187,76]],S10:[[378,459,276,65],[477,199,374,57]],
    S11:[[466,462,270,68],[964,470,48,63]],
    S12:[[1034,252,88,39]],S13:[[1073,445,213,122]],
    S14:[[327,379,136,85],[337,623,142,112]],
    S15:[[30,428,556,79],[33,274,313,91]],
    S16:[[423,380,504,120,3],[127,434,96,72,3]],
    T01:[[895,362,150,54,3]],T02:[[889,349,157,64,1]],
    T03:[[402,108,221,69]],T04:[[406,179,329,73],[583,358,180,43]],
    T05:[[616,375,328,76]],T06:[[659,263,376,65]],T07:[[643,271,451,81]],
    T08:[[369,424,297,61,1]],T09:[[241,408,339,79,1]],
    T10:[[179,401,376,88,0,.16]],T11:[[651,302,332,84,3]],
    T12:[[691,284,72,36,3],[820,300,51,27,3]],F06:[[624,227,358,72,2]],
    F07:[[354,120,310,70,2]],F08:[[480,172,356,60,3]],
    F09:[[476,440,255,87]],F10:[[706,324,216,61,2]],
    title:[[628,375,262,97],[611,483,213,42,1]],
    'art-defense':[[291,96,279,79],[597,71,440,86]],
    'round-itinerary':[[106,147,206,74,3],[526,132,428,68,3],[683,570,530,83,3]],
    crossing:[[52,427,744,126,3],[106,617,332,97,3]],
    'art-summit':[[58,342,475,137,2],[349,557,443,107],[575,191,259,83,3]],
    early:[[640,302,279,55,3]]
  };
  const repeats={F01:'R01',F02:'S02',F03:'S09',F04:'S11',F05:'T11'};
  // Rain is visible in the open space beyond the eaves, not inside the room.
  const rain={
    R02:[[930,25,299,393,.07]],R02W:[[415,47,795,363,.025]],
    R06:[[372,0,560,236,.26]],R08:[[719,0,286,328,.08]],
    R14:[[1173,30,105,454,.055],[354,0,692,84,.055]],
    R15:[[207,170,190,179,.09],[838,177,183,208,.09]],
    R17:[[179,0,364,355,.34]],R19:[[396,0,599,148,.34],[537,158,228,156,.34]],
    R20:[[14,0,299,298,.19],[1131,7,145,132,.19]],
    T06:[[567,0,699,366,.44],[272,5,269,307,.44]]
  };
  function shower(r,x,y,w,h,slant){
    const c=r.c,t=r.time,k=slant+.035*YuEnvironment.wind(t-.3);
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.strokeStyle='#d2edff';
    for(let i=0;i<w*h/2300;i++){
      const u=fract(.641*i+t*(1.2+.78*fract(i*.827)));
      const a=x+(w-h*slant)*fract(i*.3819)+(1-u)*h*k,b=y+h*u;
      const length=8+24*fract(i*.48);
      c.globalAlpha=(.12+.19*fract(i*.73))*sin(PI*u);
      c.lineWidth=.8;
      c.beginPath();c.moveTo(a,b);c.lineTo(a-k*length,b+length);c.stroke();
    }
    c.restore();
  }
  // Raindrops struck on the paving have no current. Place the next drop
  // only after the previous ring in that cycle has disappeared.
  function courtyard(r){
    for(let i=0;i<19;i++){
      const beat=r.time*(1.1+.57*fract(i*.371))+i*.618;
      const seed=Math.floor(beat)*.741+i*.371;
      const u=fract(beat),depth=fract(seed*.729);
      const x=29+1222*fract(seed),y=548+depth*157;
      const radius=(2+14*u)*(.6+.63*depth);
      if(u<.17)r.line([[x+1,y-6+u*34],[x,y]],'#d9f2ff',1,.32);
      r.ring(x,y,radius,radius*.22,'#d8f2ff',.44*(1-u)**1.8,1,.08,5.83);
    }
  }
  // A plume starts at a single mouth. Broad kiln smoke, cold spray and
  // narrow tea steam use different rise times and expansion rates.
  const sources={
    S02:[[978,260,245,96,2],[1127,224,225,61,3]],
    S04:[[1076,208,205,69,2]],S16:[[1104,465,91,-17,3,.35]],
    R05:[[802,432,83,-15,1,.28]],
    T04:[[329,398,74,-11,3,.39],[385,398,59,8,3,.28]],
    T09:[[547,443,131,-43,1],[766,429,143,37,3,.37]],
    T12:[[231,314,68,19,2],[293,316,59,17,3,.33]],
    F07:[[980,260,232,125,2],[1125,226,184,57,2,.36]],
    F08:[[208,304,72,21,3]],F10:[[1087,352,173,75,2,.65]],
    early:[[388,484,143,47,3],[503,443,115,25,3,.35]],
    'round-itinerary':[[376,240,125,23,3]]
  };
  function plume(r,x,y,h,drift,tint,power=.55){
    const t=r.time,steam=h<115;
    for(let i=0;i<11;i++){
      const u=fract(t*(steam?.32:.165)+i/11+x*.007);
      const curl=.064*sin(6*u-1.8*t+x)+.075*YuEnvironment.wind(t-2*u);
      const w=h*(.095+u*(steam?.43:.66));
      const a=power*Math.min(1,u*19)*(1-u)**.73;
      r.mist(tint,x+drift*u**1.35+curl*u*h,y-h*u,w,w*(steam?1.47:.87),a);
    }
  }
  // A few loose leaves start inside the canopy, never across the whole screen.
  const canopies={
    R01:[15,45,147,260,'#ffd8dc'],R03:[19,47,142,282,'#c46e3c'],
    R11:[2,80,98,240,'#ffdf9b'],R16:[95,27,250,305,'#c77641'],
    R21:[14,25,166,280,'#d79664'],S01:[53,58,156,318,'#9fac59'],
    S02:[16,42,203,324,'#bba75c'],S03:[109,71,382,365,'#c29a53'],
    S05:[17,54,129,272,'#9fa86a'],S16:[547,64,251,347,'#b9ae57'],
    T01:[733,93,214,334,'#d9a549'],T02:[734,92,221,336,'#c48949'],
    T03:[662,189,146,207,'#d47445'],T04:[27,46,155,288,'#da7137'],
    T08:[12,77,107,252,'#dc5527'],T11:[223,104,175,325,'#a3ac54'],
    T12:[22,52,240,285,'#ffcada'],F07:[29,56,162,269,'#f9e9c5'],
    F09:[19,54,119,294,'#ca5233']
  };
  function leaves(r,[x,y,w,h,color],season){
    const c=r.c,t=r.time;
    c.save();
    c.fillStyle=season===2?'#dd803b':season===1?'#aab95d':color;
    for(let i=0;i<7;i++){
      const u=fract(i*.618+t*(.123+.064*fract(i*.347))),a=i*4+u*13;
      const drift=129*u+18*sin(a*.84)+17*YuEnvironment.wind(t-u);
      c.save();c.globalAlpha*=.82*sin(PI*u);
      c.translate(x+w*fract(i*.431)+drift,y+u*h+11*sin(a));
      c.rotate(a*.74);c.scale(.7+.27*sin(i),.28+.43*cos(a));
      c.beginPath();c.moveTo(-6,0);c.quadraticCurveTo(-1,-5,5,0);c.quadraticCurveTo(1,5,-6,0);c.fill();
      c.restore();
    }
    c.restore();
  }
  function draw(r,g,id){
    const key=repeats[id]||id,season=repeats[id]?g.patrol.season:0;
    const t=r.time;
    for(const [x,y,w,h,tint=0,density=.32] of banks[key]||[]){
      for(let i=0;i<5;i++){
        const u=fract(t*(.037+.007*(i%2))+i*.2+x*.017);
        const drift=.15*h*sin(i*4+t*.62);
        r.mist(tint,x+w*(.16+.68*u),y+drift,w*.51,h,density*sin(u*PI)**1.5);
      }
    }
    for(const spec of sources[key]||[])plume(r,...spec);
    for(const area of rain[key]||[])shower(r,...area);
    if(key==='R14')courtyard(r);
    if(canopies[key]&&season!==3)leaves(r,canopies[key],season);
    if(id==='F05'&&season===3)plume(r,1087,352,160,69,2,.47);
    RiverScene.falls(r,g,id);
  }
  window.YuWeather={draw};
})();
