(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const turn=(n,m=4)=>(n%m+m)%m;
  const icon=(id,name,title)=>`<button class="icon" id="${id}" title="${title}" aria-label="${title}"><i data-lucide="${name}"></i></button>`;
  const hints={
    echo:['先把三颗铜钉的大小和朱圈对起来。','转纸不会改变纸张的中心，先校正角度。','从初始位置左移、下移、逆转，各一次。'],
    shade:['看铜轮边上那枚浅青色的印。','让金线直指正下方。','复位后顺转一格。'],
    memory:['三道影子共用一盏灯。','转窗棂时，手影也跟着走。先对齐窗和秤。','复位后，窗棂顺转一次，手影顺转两次。'],
    light:['街心的光会惊动过路的幼兽。门槛和楼板却不能一起熄。','檐轨朝街时，第一盏中灯照楼板，第二盏直射街心。也可以转入院中，让中灯帮两端分担。','檐轨朝街，灯从左到右调成亮、半明、暗、亮。合两侧窗，开院窗，压下两块遮板，松开木座，锁好灯架。'],
    overlay:['把青色圆环套到朱印上。','先看井口的左右偏差，再看驿站的高度。','复位后往右两格，再往上一格。'],
    route:['顺着虚线找出回家路。','从灶台往东，走上面的巷子。','北门、灶台、东巷、南坡，依次点下。'],
    rail:['先看每节车的簧压，再看坡上的挡木。','三辆车依次需要三、一、二格。已停的车不能再动。','未移木时依次走左、右、中。挡木挪过时，照簧压重新配平空坡。']
  };
  const tools=()=>`<button class="command" id="guide"><i data-lucide="lightbulb"></i><span></span></button>${icon('undo','undo-2','撤回一步')}${icon('revert','rotate-ccw','复位')}`;
  function controls(j,id,initial,read,write,draw,valid){
    const data=j.g.puzzles,old=data[id];
    let level=Math.min(3,Math.max(0,old?.level|0));
    const history=Array.isArray(old?.history)?old.history.slice(-32).filter(valid):[];
    if(valid(old?.v))write(old.v.slice());
    function store(){
      data[id]={level,v:read().slice(),history:history.map(a=>a.slice())};
      j.app.persist();
    }
    function bind(){
      $('guide').querySelector('span').textContent=`线索 ${level} / 3`;
      $('guide').onclick=()=>{
        level=Math.min(3,level+1);store();bind();
        $('puzzleNote').textContent=hints[id][level-1];
      };
      $('undo').disabled=!history.length;
      $('undo').onclick=()=>{if(history.length){write(history.pop());refresh();}};
      $('revert').onclick=()=>change(initial.slice());
    }
    function refresh(){draw();bind();store();}
    function change(next){
      if(!valid(next)||next.join(',')===read().join(','))return;
      history.push(read().slice());if(history.length>32)history.shift();
      write(next);refresh();
    }
    bind();
    if(level)$('puzzleNote').textContent=hints[id][level-1];
    return {change,bind,done(){delete data[id];}};
  }
  function rail(j){
    const g=j.g,m=g.mine.data,{weights,names,moveWood}=MountainMine;
    const s=g.step,n=m.parked.length;
    let progress;
    let note='',selected=0;
    j.open('rail','扳道台',`<section id="mechanism"></section>`,true);
    function render(focus){
      const caption=n<3?`${['一','二','三'][n]}痕车　簧压 ${weights[n]} 格`:'制动爪托住了末车，断梁下还有人。';
      $('mechanism').innerHTML=`<div class="mechanic-title"><span>${caption}</span><span>入坡 ${n} / 3</span></div>
        <div class="rails">${m.rails.map((count,i)=>`<button id="lane${i}" data-lane="${i}" aria-pressed="${selected===i}" ${m.parked.includes(i)?'disabled':''}>
        <span>${names[i]}坡</span><span class="beam">${Array.from({length:count},()=>'<b></b>').join('')}</span>
        <span>${m.damaged===i?'挡木松动':m.parked.includes(i)?`${m.parked.indexOf(i)+1} 痕车已停`:`缓冲 ${count} 格${m.chock===i?' · 有楔':''}`}</span></button>`).join('')}</div>
        <div class="adjustments">${names.map((v,i)=>`<button id="to${i}" class="command" ${n===3||m.parked.includes(i)||m.parked.includes(selected)||selected===i?'disabled':''}>移一木到${v}坡</button>`).join('')}
        </div>
        <div class="adjustments">
          ${n<3?`<button class="command" id="chock">给${names[selected]}坡加防滑楔</button>`:''}
          ${m.outer?'':'<button class="command" id="outer">查看轴盖，拆外扣</button>'}
          ${m.wedge?'':'<button class="command" id="wedge">在铜环边留楔</button>'}
          ${!n?'<button class="command" id="test">空座试退</button>':''}
          ${m.damaged<0?'':'<button id="repair" class="primary">钉牢挡木</button>'}
        </div><div id="puzzleNote" role="status">${note||'压痕越深，进坡要消掉的力越大。'}</div>
        <div class="buttons">${tools()}${s===8?'<button class="command" id="backSeat">卸载退座</button>':''}
        <button id="solve" class="primary">${s===10?'连续承重，接通旁台':s===8?'再试一次':'七两守座'}</button></div>`;
      for(let i=0;i<3;i++){
        $('lane'+i).onclick=()=>{selected=i;render('lane'+i);};
        $('to'+i).onclick=()=>{
          const next={...m,rails:m.rails.slice()};
          note=moveWood(next,selected,i);
          if(!note){note=`${names[selected]}坡的挡木移到${names[i]}坡了。`;progress.change([...next.rails,m.chock]);}
          render('to'+i);
        };
      }
      if($('chock'))$('chock').onclick=()=>{
        progress.change([...m.rails,selected]);note='车太轻时，挡木弹出的余量会拨回空坡。';render('chock');
      };
      for(const [id,text] of Object.entries({outer:'内齿藏在承重轴后。外扣已拆，主轴还带着车。',wedge:'楔尖贴住了环口，留了一线缝。',test:'试退成功。手一松，止回舌就退开了。',repair:'挡木重新钉牢。'})){
        if($(id))$(id).onclick=()=>{g.mine.seatAction(id);j.app.events();note=text;render();};
      }
      function commit(action){
        const issue=g.mine.seatAction(action);
        if(issue){note=issue;render();return;}
        progress.done();j.close();j.app.events();j.app.persist();
      }
      if($('backSeat'))$('backSeat').onclick=()=>commit('back');
      $('solve').onclick=()=>commit(s===10?'bypass':s===8?'resume':'enter');
      progress?.bind();lucide.createIcons();$(focus||'solve')?.focus();
    }
    selected=m.rails.findIndex((_,i)=>!m.parked.includes(i));
    if(selected<0)selected=0;
    render();
    const read=()=>[...m.rails,m.chock];
    const valid=v=>Array.isArray(v)&&v.length===4&&Number.isInteger(v[3])&&v[3]>=-1&&v[3]<=2&&
      MountainMine.validRail({...m,rails:v.slice(0,3)})&&m.parked.every(i=>v[i]===m.rails[i]);
    const reset=m.rails.slice();
    const free=reset.map((_,i)=>i).filter(i=>!m.parked.includes(i));
    free.forEach((lane,i)=>reset[lane]=[3,2,1].filter(w=>weights.slice(n).includes(w))[i]);
    progress=controls(j,'rail',[...reset,-1],read,v=>{m.rails=v.slice(0,3);m.chock=v[3];},()=>{note='';render();},valid);
  }
  function rotary(j,id){
    const g=j.g,m=g.mine.data;
    const echo=id==='echo',shade=id==='shade';
    const title=echo?'工号拓纸':shade?'灯罩上的缺口':'一张旧影';
    const hint=echo?'纸上的三道朱圈，要同时套住铜钉。':shade?'让光线穿过铜罩的缺口，落在齿背。':'旧秤、窗棂、小手，曾映在同一束光里。';
    const read=()=>echo?m.plate:shade?[m.shade]:m.glass;
    const write=v=>{if(echo)m.plate=v;else if(shade)m.shade=v[0];else m.glass=v;};
    const labels=echo?['左右','上下','转纸']:shade?['转罩']:['旧秤','窗棂','手影'];
    j.open(id,title,`<div id="mechanism"><p>${hint}</p>
      <canvas id="mechanismMap" width="720" height="234"></canvas>
      <div class="adjustments">${labels.map((name,i)=>`<div class="stepper">${icon('dec'+i,echo&&i<2?i?'arrow-up':'arrow-left':'rotate-ccw',name+' · 逆向')}<span>${name}</span>${icon('inc'+i,echo&&i<2?i?'arrow-down':'arrow-right':'rotate-cw',name+' · 正向')}</div>`).join('')}</div>
      <div id="puzzleNote" role="status"></div><div class="buttons">${tools()}<button class="primary" id="solve">${echo?'按下拓纸':shade?'试光':'合影'}</button></div></div>`,true);
    const ctx=$('mechanismMap').getContext('2d');
    const images=j.app.stage.images;
    const dots=[[-71,-43],[64,-48],[43,58]];
    function offset(i,pose=m.plate){
      const [a,b,r]=pose,[x,y]=dots[i],angle=r*Math.PI/2;
      return [a*31+cos(angle)*x-sin(angle)*y,b*13+sin(angle)*x+cos(angle)*y];
    }
    const {sin,cos}=Math;
    let animation;
    function paint(pose){
      ctx.clearRect(0,0,720,234);ctx.save();
      const base=images[echo?'art-rubbing':shade?'art-housing':'art-silk'];
      const height=720*base.height/base.width;
      ctx.drawImage(base,0,(234-height)/2,720,height);
      ctx.translate(360,117);
      const circle=(x,y,r,c,w)=>{
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke();
      };
      if(echo){
        ctx.save();ctx.translate(pose[0]*31,pose[1]*13);ctx.rotate(pose[2]*Math.PI/2);
        ctx.globalAlpha=.67;ctx.globalCompositeOperation='multiply';
        ctx.drawImage(base,320,128,480,480,-88,-88,176,176);
        ctx.strokeStyle='#80541f';ctx.strokeRect(-88,-88,176,176);
        ctx.restore();
        dots.forEach(([x,y],i)=>{
          const [u,v]=offset(i,pose),d=16+i*4;
          ctx.save();ctx.beginPath();ctx.arc(x,y,d/2,0,2*Math.PI);ctx.clip();
          ctx.drawImage(base,280,92,30,30,x-d/2,y-d/2,d,d);ctx.restore();
          circle(u,v,12+i*2,Math.hypot(u-x,v-y)<3?'#116752':'#b6371a',2.7);
        });
      }else if(shade){
        ctx.save();ctx.rotate(pose[0]*Math.PI/2);
        ctx.drawImage(images.wheel,-96,-96,192,192);
        ctx.globalCompositeOperation='screen';
        ctx.drawImage(images['art-spark'],384,384,384,384,54,-36,72,72);
        ctx.restore();
        circle(0,90,13,'#c7fff0',3);
      }else{
        ctx.globalCompositeOperation='multiply';
        for(let i=0;i<3;i++){
          const x=(pose[i]-1.5)*124;
          ctx.globalAlpha=.86;
          if(!i)ctx.drawImage(images['river-relics'],768,0,256,256,x-47,-85,94,79);
          if(i===1){
            const [u,v,w,h]=layerRects.lattice;
            ctx.drawImage(images.layers,u,v,w,h,x-44,-31,88,64);
          }
          if(i===2)ctx.drawImage(images['art-wick-gears'],512,0,64,82,x-23,9,46,59);
          ctx.globalAlpha=.76;
          circle(x,0,78,['#953219','#116954','#3d271e'][i],2);
        }
      }
      ctx.restore();
    }
    function draw(){
      cancelAnimationFrame(animation);
      $('puzzleNote').textContent='';
      paint(read());
    }
    function change(i,sign){
      const old=read().slice(),v=old.slice();
      v[i]=echo&&i<2?Math.max(-2,Math.min(2,v[i]+sign)):turn(v[i]+sign);
      if(!echo&&!shade&&i===1)v[2]=turn(v[2]+sign);
      progress.change(v);g.sound('lever_pull',.09);j.app.events();
      if(g.lowMotion||old[i]===v[i])return;
      const start=performance.now();
      const move=now=>{
        if(!ctx.canvas.isConnected)return;
        const progress=Math.max(0,Math.min(1,(now-start)/260));
        const u=progress*progress*(3-2*progress);
        paint(old.map((n,k)=>n+(echo&&k===2||shade?sign:Number(v[k])-n)*u*(n!==v[k])));
        if(progress<1)animation=requestAnimationFrame(move);
      };
      animation=requestAnimationFrame(move);
    }
    labels.forEach((_,i)=>{
      $('dec'+i).onclick=()=>change(i,-1);
      $('inc'+i).onclick=()=>change(i,1);
    });
    const start=echo?[1,-1,1]:shade?[0]:[2,1,3];
    const progress=controls(j,id,start,read,write,draw,v=>Array.isArray(v)&&v.length===start.length&&
      v.every((z,i)=>Number.isInteger(z)&&(echo&&i<2?Math.abs(z)<=2:z>=0&&z<=3)));
    $('solve').onclick=()=>{
      const ok=echo?dots.every(([x,y],i)=>Math.hypot(offset(i)[0]-x,offset(i)[1]-y)<3):
        shade?sin(m.shade*Math.PI/2)>.999:new Set(m.glass).size===1;
      if(!ok){$('puzzleNote').textContent=echo?'纸还在翘，钉帽没有穿出来。':shade?'光掠过了空隙。':'纸面还有重影。';return;}
      progress.done();j.close();g.sound('quest_complete');g.advance();j.app.events();
    };
    draw();$('dec0').focus();
  }
  function eaveTest(v){
    const [west,beam,street,east,yard,left,upper,right,shadeL,shadeR,held,locked]=v;
    const sill=west+yard*street,wall=east+yard*beam;
    const loft=yard?upper*(beam+street):beam;
    const spill=west*(left+1-shadeL)+east*(right+1-shadeR)+
      (yard?Math.max(0,beam+street-2):street+Math.max(0,beam-1));
    if(sill+held<2)return '西边的凳脚悬空。墙脚还差一点光。';
    if(wall<2)return '东门槛正在下沉，给东边多分一点光。';
    if(loft<1)return '楼板响了一声。檐轨的光没有到二楼。';
    if(!upper||!beam&&!street)return '担架到了院里，医舍的窗下却是黑的。';
    if(spill)return '蹄印在街心折返了。看看街窗、遮板和中灯的余光。';
    if(held)return '墙脚还靠七两托着。让他先松手，试试灯能不能独自撑住。';
    if(!locked)return '担架和兽群都过得去。灯架还在滑，得扣上卡扣。';
    return '';
  }
  function eaves(j){
    const initial=[0,2,2,1,0,1,0,1,0,0,0,0];
    let state=initial.slice();
    const names=['西门','楼板','街心','东门'];
    const switches=[['檐轨','向街','入院'],['西窗','合','开'],['院窗','合','开'],['东窗','合','开'],
      ['西遮板','抬','压'],['东遮板','抬','压'],['七两','松手','托座'],['灯架','活动','锁定']];
    j.open('light','低檐驿 · 三夜试灯',`<p>两户的凳脚要落稳，担架能进院。街心，留一条暗路。</p>
      <div class="eave-art"><div class="lamps">${names.map((n,i)=>`<button id="lamp${i}">
        <span class="lamp"></span><small></small></button>`).join('')}</div></div>
      <div class="shutters">${switches.map(([name],i)=>`<button id="lever${i}">${name}<b></b></button>`).join('')}</div>
      <div id="puzzleNote" role="status"></div><div class="buttons">${tools()}<button class="primary" id="solve">试灯</button></div>`,true);
    const note=$('puzzleNote');
    const draw=()=>{
      note.textContent='';
      for(let i=0;i<4;i++){
        const lamp=$('lamp'+i);
        lamp.dataset.lit=state[i];
        lamp.querySelector('small').textContent=(state[4]&&i>0&&i<3?['','院东','院西'][i]:names[i])+' · '+['暗','半明','亮'][state[i]];
      }
      document.querySelector('.eave-art').classList.toggle('inward',!!state[4]);
      switches.forEach((s,i)=>{
        const b=$('lever'+i);
        b.setAttribute('aria-pressed',String(!!state[4+i]));
        b.querySelector('b').textContent=s[1+state[4+i]];
      });
    };
    const valid=v=>Array.isArray(v)&&(v.length===12||v.length===4)&&v.every((x,i)=>Number.isInteger(x)&&x>=0&&x<(i<4?3:2));
    const progress=controls(j,'light',initial,()=>state,v=>{state=v.concat(initial.slice(v.length));},draw,valid);
    const change=i=>{
      if(state[11]&&i<10){note.textContent='先解开灯架上的卡扣。';return;}
      const next=state.slice();next[i]=(state[i]+1)%(i<4?3:2);
      progress.change(next);
      j.app.play(i<4?'lantern_ignite':'lever_pull',.14);
    };
    for(let i=0;i<12;i++)$(i<4?'lamp'+i:'lever'+(i-4)).onclick=()=>change(i);
    $('solve').onclick=()=>{
      const error=eaveTest(state);
      if(error){note.textContent=error;return;}
      j.g.record.eaves=state[4]?'yard':'street';
      progress.done();j.close();j.g.sound('quest_complete');j.g.advance();j.app.events();
    };
    draw();$('lamp0').focus();
  }
  window.MineMechanisms={rail,rotary,eaves,eaveTest,tools,controls};
})();
