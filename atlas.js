(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  // Each path follows an actual traversed segment. Split the mine at the fork.
  const regions=[
    ['河镇','art-town-map',[
      ['两岸',[['R01',18,72],['R02',20,45],['R02W',24,20],['R03',54,45],['R04',82,45],['R05',55,76]]],
      ['桥下',[['R06',19,27],['R07',20,74],['R08',48,78],['R09',80,71],['R10',77,34],['R11',47,24]]],
      ['高街',[['R12',18,64],['R13',26,26],['R14',54,21],['R15',79,40],['R16',61,77]]],
      ['下游',[['R17',18,29],['R18',48,23],['R19',78,38],['R20',58,73],['R21',20,72]]]
    ]],
    ['山神','art-mountain-map',[
      ['山路',[['S01',17,72],['S02',28,34],['S03',58,22],['S04',80,52]]],
      ['井道',[['S04',15,52],['S05',37,23],['S06',36,78],['S07',58,52],['S08',81,31],['S09',80,74]]],
      ['檐街',[['S10',17,67],['S11',34,32],['S12',66,24],['S13',79,69]]],
      ['北坡',[['S14',19,63],['S15',48,37],['S16',78,60]]]
    ]],
    ['守灯夜','art-town-map',[
      ['上街',[['T01',21,68],['T02',50,35],['T03',79,60]]],
      ['水巷',[['T03',18,29],['T04',48,67],['T05',79,32]]],
      ['分塔',[['T06',19,65],['T07',50,29],['T08',80,66]]],
      ['广场',[['T08',18,41],['T09',46,24],['T10',78,48],['T11',57,77],['T12',22,77]]]
    ]],
    ['灾后','art-mountain-map',[
      ['五镇',[['F01',18,66],['F02',27,26],['F03',55,21],['F04',79,40],['F05',61,76],['F06',39,69]]],
      ['赴约',[['F07',20,32],['F08',61,25],['F09',77,66],['F10',32,74]]]
    ]]
  ];
  function routes(points,g){
    const path=points.map(([id])=>id);
    if(path[0]==='S04'){
      const sides=g.visitedRooms.filter(id=>id==='S05'||id==='S06');
      const first=g.teams[0]||sides[0],second=sides.find(id=>id!==first);
      return [['S04',first],[first,'S07'],['S07','S08'],['S08','S09'],['S09',second]];
    }
    const links=[];
    if(path[0]==='R01'){
      path.splice(path.indexOf('R02W'),1);
      links.push(['R02','R02W']);
    }
    if(path[0]==='R17'&&g.record.grain==='fast')path.splice(path.indexOf('R19'),1);
    for(let i=1;i<path.length;i++)links.push([path[i-1],path[i]]);
    return links;
  }
  const short=id=>MountainRooms[id].name.split(' · ').at(-1);
  window.YuAtlas=function(j,region,level,selected){
    const g=j.g;
    const seen=id=>g.visitedRooms.includes(id)||g.room===id;
    const found=([,points])=>points.some(([id])=>seen(id));
    if(region==null)region=g.area.chapter-1;
    const [title,art,layers]=regions[region];
    if(level==null)level=layers.findIndex(([,points])=>points.some(([id])=>id===g.room));
    if(!layers[level]||!found(layers[level]))level=layers.findIndex(found);
    const [label,points]=layers[level];
    const visited=points.filter(([k])=>seen(k));
    const ids=visited.map(p=>p[0]);
    if(!ids.includes(selected))selected=ids.includes(g.room)?g.room:ids.at(-1);
    j.chart=[region,level,selected];
    const picker=(group,list,n)=>list.map(([name],k)=>`<button id="${group}${k}" aria-pressed="${n===k}">${name}</button>`).join('');
    const available=regions.filter(([,,layers])=>layers.some(found));
    const floors=layers.filter(found);
    j.open('atlas',title+' · '+label,`<div class="shelves">${picker('region',available,available.indexOf(regions[region]))}</div>
      <div class="map-grid"><div class="sketch">
      <canvas width="820" height="540" id="contours"></canvas>
      ${visited.map(([id,x,y])=>`<button id="map${id}" style="left:${x}%;top:${y}%" aria-pressed="${id===selected}"
        title="${MountainRooms[id].name}">${g.room===id?'<i data-lucide="flame"></i>':''}${short(id)}</button>`).join('')}</div>
      <section class="map-scene"><img id="vista" alt=""><h3 id="pinName"></h3>
        <p id="pinPlace"></p><button class="command" id="inspectView"><i data-lucide="film"></i>回看此处</button></section></div>
      <div class="buttons">${picker('floor',floors,floors.indexOf(layers[level]))}
        <button class="primary" id="foldMap">合图</button></div>`,true);
    const c=$('contours').getContext('2d');
    c.drawImage(j.app.stage.images[art],0,0,820,540);
    c.setLineDash([8,6]);c.lineWidth=4;c.strokeStyle='#854429';
    for(const [start,end] of routes(points,g)){
      if(!ids.includes(start)||!ids.includes(end))continue;
      const [,x,y]=visited[ids.indexOf(start)],[,u,v]=visited[ids.indexOf(end)];
      c.beginPath();c.moveTo(x*8.2,y*5.4);
      if(start==='S09'&&end==='S05')c.quadraticCurveTo(370,398,u*8.2,v*5.4);
      else c.lineTo(u*8.2,v*5.4);
      c.stroke();
    }
    const pick=id=>{
      j.chart[2]=id;
      const area=MountainRooms[id];
      const art=YuEnvironment.art({room:id,area,patrol:g.patrol});
      $('vista').src=`assets/${art}.webp`;$('vista').alt=area.name;
      $('pinName').textContent=area.name;
      $('pinPlace').textContent=id===g.room?'此刻 · '+g.task.label:
        g.patrol.other?.room===id?(g.qi?'阿照':'七两')+'在此值守。':'巡灯册 · 已到访';
      $('inspectView').onclick=()=>j.watch(id);
      for(const k of ids)$('map'+k).setAttribute('aria-pressed',String(k===id));
    };
    available.forEach((r,k)=>$('region'+k).onclick=()=>window.YuAtlas(j,regions.indexOf(r)));
    floors.forEach((r,k)=>$('floor'+k).onclick=()=>window.YuAtlas(j,region,layers.indexOf(r)));
    for(const id of ids)$('map'+id).onclick=()=>pick(id);
    $('foldMap').onclick=()=>j.back();
    pick(selected);$('map'+selected).focus({preventScroll:true});
  };
})();
