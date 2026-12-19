(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const mark=name=>`<i data-lucide="${name}"></i>`;
  const icon=(id,name,label)=>`<button class="icon" id="${id}" title="${label}" aria-label="${label}">${mark(name)}</button>`;
  const command=(id,text,main=false)=>`<button class="${main?'primary':'command'}" id="${id}">${text}</button>`;
  const modal=$('panel');
  const entries={R01:'河镇',S01:'山神',T01:'守灯夜',T10:'最后五步',T12:'早班'};
  const stamp=d=>d?.savedAt?new Date(d.savedAt).toLocaleString('zh-CN'):'早期记录';
  const seal=async payload=>{
    const bytes=new TextEncoder().encode(JSON.stringify(payload));
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),a=>a.toString(16).padStart(2,'0')).join('');
  };
  function validate(data){
    if(![3,21,31].includes(data?.version))throw Error();
    const raw=MountainChapter.migrate(data);
    if(!Object.hasOwn(MountainRooms,raw.room)||!Number.isInteger(raw.step??0)||
      (raw.step??0)<0||(raw.step??0)>=MountainRooms[raw.room].tasks.length)throw Error();
    const game=new MountainChapter(raw),n=game.mine.data.parked.length;
    if(game.room==='S08'&&((game.step>=10&&n!==3)||(game.step<10&&n===3)||(game.step===9&&n===0)))throw Error();
    if(data.version===31){
      for(const k of ['defense','repairs','grain','aid','kite']){
        if(raw.record?.[k]!=null&&raw.record[k]!==game.record[k])throw Error();
      }
      if(raw.mode!=null&&raw.mode!==game.mode)throw Error();
      if(raw.patrol?.other&&(!game.patrol.other||game.patrol.other.room===game.room))throw Error();
      if(raw.patrol?.completed!=null&&raw.patrol.completed!==game.patrol.completed)throw Error();
      if(raw.cleared&&!game.cleared&&!game.crossed)throw Error();
    }
    return game;
  }
  const chapterName=room=>{
    if(!room||room.startsWith('R'))return '第一章 · 河镇';
    if(room.startsWith('F'))return '灾后 · 重访';
    if(room.startsWith('S0') || room.startsWith('S1'))return '第二章 · 山神';
    if(['ending','home','ferry','town','courtyard','channel','sluice'].includes(room))return '第一章 · 河镇';
    return '第三章 · 守灯夜';
  };
  const choiceIcon={S05:'wind',S06:'pickaxe',S10:'door-open'};
  const paths=[
    [103,87,'北门'],[258,153,'灶台'],[413,82,'东巷'],[618,204,'南坡'],
    [406,204,'老桑树'],[243,245,'旧井'],[542,78,'分塔']
  ];
  const marks=[[148,90,'三声井'],[514,183,'低檐驿'],[361,138,'北坡']];
  function chart(images,overlay,trace,dx=0,dy=0){
    const ctx=$('oldMap').getContext('2d');
    ctx.drawImage(images[overlay?'art-mountain-map':'art-town-map'],0,0,720,288);
    ctx.lineJoin='round';ctx.lineCap='round';
    function draw(arr,color,size){
      ctx.strokeStyle=color;ctx.lineWidth=size;ctx.beginPath();
      for(const [x,y] of arr)ctx.lineTo(x,y);
      ctx.stroke();
    }
    ctx.font='bold 21px SimSun,serif';ctx.fillStyle='#442d1e';ctx.textAlign='center';
    const points=overlay?marks:paths;
    if(!overlay){
      ctx.setLineDash([6,6]);
      for(const edge of [[0,1,2,3],[1,5,4,3],[2,6,3]])draw(edge.map(i=>paths[i]),'#73604196',2);
      ctx.setLineDash([]);
      draw(trace.map(i=>paths[i]),'#a72e18',5);
    }else{
      draw([marks[0],marks[2],marks[1]],'#744324',4);
      draw([[35,209],[148+dx,90+dy],[361+dx,138+dy],[514+dx,183+dy],[683,80]],'#1c716c',3);
    }
    points.forEach(([x,y,name],i)=>{
      ctx.fillStyle='#3c2115';
      ctx.lineWidth=4;ctx.strokeStyle='#feeac7d0';ctx.strokeText(name,x,y-23);
      ctx.fillText(name,x,y-23);
      ctx.lineWidth=2;ctx.strokeStyle='#774629';
      ctx.beginPath();ctx.arc(x,y,11,0,2*Math.PI);
      ctx.fillStyle=trace.includes(i)?'#aa331c':'#f6deb5';ctx.fill();ctx.stroke();
      if(overlay){
        ctx.beginPath();ctx.arc(x+dx,y+dy,16,0,2*Math.PI);ctx.strokeStyle='#1c716c';ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle='#774629';
      }
    });
  }
  class Journal{
    constructor(app){
      this.app=app;
      modal.oncancel=e=>{e.preventDefault();this.back();};
    }
    get g(){return this.app.g;}
    open(type,title,body,wide=false,close=true){
      this.app.rest();
      this.type=type;
      modal.className=(wide?'wide ':'')+type;
      $('hud').hidden=true;
      modal.innerHTML=`<small>余灯　/　${chapterName(this.g?.room)}</small><h2 id="heading">${title}</h2>${close?icon('close','x','关闭'):''}${body}`;
      this.cover=null;
      const art={home:'title',crossing:this.g?.room==='R21'?'crossing':'art-summit',end:'early'}[type];
      if(art){
        const canvas=document.createElement('canvas');
        canvas.width=1280;canvas.height=720;canvas.className='cover-art';
        canvas.setAttribute('aria-hidden','true');modal.prepend(canvas);
        this.cover=YuEnvironment.cover(canvas,this.app.stage.images,art,this.app.lowMotion);
      }
      if(close)$('close').onclick=()=>this.back();
      lucide.createIcons();
      if(!modal.open)modal.showModal();
      modal.querySelector('button:not(:disabled,#close,[hidden]),select,input:not([hidden])')?.focus({preventScroll:true});
      modal.scrollTop=0;
    }
    close(){
      modal.close();this.type='';this.cover=null;
      $('hud').hidden=false;
      $('stage').focus({preventScroll:true});
    }
    back(){
      if(['home','end','crossing','defeat'].includes(this.type))return;
      if(this.type==='duty'){
        return this.pause(this.g.night.pending(this.g.room));
      }
      if(this.type==='pause'&&this.g.night.pending(this.g.room))return YuNight.panel(this);
      if(this.type==='rewatch')return $('stay').click();
      if(this.type==='measure'&&$('ruler').disabled)return $('carve').click();
      if(this.type==='travel'||this.type==='handover')return this.itinerary();
      if(this.type==='itinerary'&&this.g.cleared)return this.end();
      if(['restart','preview','snapshots'].includes(this.type))return this.slots();
      if(this.type==='chapters')return this.home();
      if(this.type==='archive')return this.library(this.shelf);
      if(this.type==='point')return this.orders();
      if(this.type==='atlas')return this.book(true);
      if(this.type==='credits')return this.end();
      if(this.type==='library')return this.book(true);
      if(this.type==='slots')return this.home();
      if(this.type==='settings'){
        this.app.input.cancel?.();
        return this.fromSettings==='home'?this.home():this.fromSettings==='defeat'?this.retry(true):this.pause();
      }
      if(this.type==='book'&&this.fromBook==='pause')return this.pause();
      this.close();
    }
    home(){
      const a=this.app,data=a.readSlot(a.mainSlot),sample=a.readSlot('mine');
      const opt=(id,ic,label)=>`<button id="${id}">${mark(ic)}${label}</button>`;
      this.open('home','余灯',`<div class="home-menu">
        ${data?opt('resume','play','继续巡灯'):''}
        ${opt('start','book-open',data?'行程簿':'从河镇渡口启程')}
        ${data?opt('chapters','map','章节回望'):''}
        ${opt('mine','train-track',sample?'继续井下互救':'试玩井下互救')}
        ${opt('watch','film','场景与动作')}${opt('settings','settings-2','设置')}</div>`,false,false);
      if(data)$('resume').onclick=()=>a.enter(a.mainSlot,data);
      if(data)$('chapters').onclick=()=>this.chapters();
      $('start').onclick=()=>this.slots();
      $('mine').onclick=()=>a.enter('mine',sample||{version:31,room:'S07',step:0,visited:['S01','S02','S03','S04','S05'],teams:['S05'],mode:this.preferred??1});
      $('watch').onclick=()=>this.watch('R01');
      $('settings').onclick=()=>this.settings();
      $(data?'resume':'start').focus({preventScroll:true});
    }
    slots(pending=null){
      const a=this.app;
      this.open('slots',pending?'另存为新行程':'行程簿',`<div id="slots">${['1','2','3'].map(id=>{
        const d=a.readSlot(id),place=MountainRooms[d?.room];
        return `<div class="slotline"><button class="choice" id="slot${id}" ${pending?.source===id?'disabled':''}>
          <strong>第${['一','二','三'][id-1]}册　${place?.name||'空白'}</strong><span>${place?`${chapterName(d.room)} · ${stamp(d)}`:'河镇渡口'}</span>${mark('chevron-right')}</button>
          ${!pending&&(place||a.readSlot(id+'.prev'))?icon('history'+id,'history','行程记录与导出'):''}</div>`;
      }).join('')}</div>
      <input type="file" accept=".json" id="loadFile" hidden>
      <div id="problem" role="alert"></div><div class="buttons">${pending?command('cancel','取消'):command('load','导入行程')+(a.readTown()?command('town','河镇旧档'):'')+(a.readOld()?command('old','山神旧档'):'')+command('fresh','重新启程')}</div>`);
      for(const id of ['1','2','3']){
        if($('history'+id))$('history'+id).onclick=()=>this.history(id);
        $('slot'+id).onclick=()=>{
          const d=a.readSlot(id);
          if(d&&pending)this.confirm(id,pending);
          else if(!d&&!pending)this.preview({version:31,room:'R01',mode:this.preferred??1,assist:a.assist},id);
          else if(pending)this.install(id,pending);
          else a.enter(id,d);
        };
      }
      if(pending){$('cancel').onclick=()=>this.slots();return;}
      $('fresh').onclick=()=>this.slots({snapshot:{version:31,room:'R01',mode:this.preferred??1}});
      if($('town'))$('town').onclick=()=>this.preview(a.readTown());
      if($('old'))$('old').onclick=()=>this.preview(a.readOld());
      $('load').onclick=()=>$('loadFile').click();
      $('loadFile').onchange=async e=>{
        const f=e.target.files[0];
        if(!f)return;
        try{
          if(f.size>1024*1024)throw Error();
          const {checksum,...file}=JSON.parse(await f.text());
          if((file.format===2||checksum)&&checksum!==await seal(file))throw Error();
          if(this.type==='slots')this.preview(file.snapshot||file,null,file);
        }catch{if($('problem'))$('problem').textContent='读不到这份行程，或校验不符。原档已保留。';}
      };
    }
    history(id){
      const a=this.app,main=a.readSlot(id),rows=[];
      for(const suffix of ['','.after']){
        const d=a.readSlot(id+suffix);
        if(!d||suffix&&d.journeyId!==main?.journeyId)continue;
        for(const [i,back] of ['','.prev','.older'].entries()){
          const s=a.readSlot(id+suffix+back);
          if(s&&MountainRooms[s.room])rows.push({s,i});
        }
      }
      this.open('snapshots','第'+['一','二','三'][id-1]+'册 · 行程记录',`<div id="problem" role="alert"></div>
        ${rows.map(({s,i},n)=>`<button class="choice" id="prior${n}"><strong>${['现行','前一次','前两次'][i]}　${MountainRooms[s.room].name}</strong>
          <span>第 ${s.step+1} 步 · ${stamp(s)}</span>${mark(i?'git-branch':'play')}</button>`).join('')}
        <div class="buttons">${command('returnSlots','返回')}${command('downloadSlot','导出整册',true)}</div>`);
      rows.forEach(({s,i},n)=>$('prior'+n).onclick=()=>{
        if(!i)return a.enter(id,s);
        this.preview(s,null,{...a.bundle(id,s),source:id},true);
      });
      $('returnSlots').onclick=()=>this.slots();
      $('downloadSlot').onclick=()=>this.export(a.bundle(id));
    }
    chapters(){
      const a=this.app,id=a.mainSlot,starts=a.bundle(id).starts;
      this.open('chapters','章节回望',`<div class="chapters-list">${Object.entries(entries).filter(([k])=>starts[k]).map(([k,v])=>{
        const art=YuEnvironment.art({room:k,area:MountainRooms[k]});
        return `<section><img src="assets/${art}.webp" alt=""><strong>${v}</strong>
          ${icon('play'+k,'film','只读回放')}${icon('branch'+k,'git-branch','从这里另开行程')}</section>`;
      }).join('')||'<p>本册还没有章节起点记录。</p>'}</div><div id="problem" role="alert"></div>
      <div class="buttons">${command('backHome','返回')}${command('newMountain','从山神启程')}</div>`,true);
      for(const [k,s] of Object.entries(starts)){
        if(!$('play'+k))continue;
        $('play'+k).onclick=()=>this.watch(k);
        $('branch'+k).onclick=()=>this.preview(s,null,{source:id},true);
      }
      $('backHome').onclick=()=>this.home();
      $('newMountain').onclick=()=>this.preview({version:31,room:'S01',mode:this.preferred??1,record:{grain:'fast'}},null,{source:id},true);
    }
    install(slot,bundle){
      if(!this.app.install(slot,bundle)&&$('problem'))$('problem').textContent='写入失败，未切换行程。请检查可用空间。';
    }
    preview(data,id,extra={},branch=false){
      let game,bundle;
      try{
        game=validate(data);
        bundle={snapshot:game.snapshot(),starts:{},source:branch?extra.source:null};
        if(extra.companion){
          const other=validate(extra.companion);
          const [main,post]=game.area.chapter===4?[other,game]:[game,other];
          if(main.room!=='T12'||!main.cleared||post.area.chapter!==4||main.journeyId!==post.journeyId)throw Error();
          bundle.companion=other.snapshot();
        }
        for(const [k,v] of Object.entries(extra.starts||{})){
          if(!Object.hasOwn(entries,k)||v.room!==k||v.step!==0||v.journeyId!==game.journeyId)throw Error();
          bundle.starts[k]=validate(v).snapshot();
        }
      }catch{if($('problem'))$('problem').textContent='行程版本或机关记录不符。原档已保留。';return;}
      this.open('preview',id?'从河镇渡口启程':'行程核对',`<p>${chapterName(game.room)}　·　${game.name}</p>
        <img class="scene-art" src="assets/${YuEnvironment.art(game)}.webp" alt="">
        <p>${id?'雨刚停。阿照带着一纸收灯令，和七两搭上了周叔的船。':data.version===3?'河镇旧档副本 · 从对应地点重新开始':`已救工队 ${game.teams.length}　·　${data.version===21?'旧档副本':'重制版'}`}</p>
        ${branch?`<p>${!data.journeyId?'前情：提前泄洪，未取纸鸢。':''}另开后从此处继续，后面的路要重走，原册保留。</p>`:''}
        ${bundle.companion?'<p>早班结局和灾后巡灯将一同保留。</p>':''}
        <div class="buttons">${command('cancel','返回')}${command('accept',id?'启程':'选择新档位',true)}</div>`);
      $('cancel').onclick=()=>this.slots();
      $('accept').onclick=()=>id?this.app.enter(id,bundle.snapshot):this.slots(bundle);
    }
    async export(bundle=this.app.bundle(this.app.slot,this.g.snapshot())){
      const payload={format:2,source:'余灯 · 三章',...bundle};
      const a=document.createElement('a');
      a.download=`余灯_${bundle.snapshot.room}_${Date.now()}.json`;
      const checksum=await seal(payload);
      a.href=URL.createObjectURL(new Blob([JSON.stringify({...payload,checksum})],{type:'application/json'}));
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    }
    watch(id){
      this.app.gallery.returnTo=this.type;
      this.close();this.app.gallery.open(id);
    }
    pause(save=true){
      if(save)this.app.persist();
      const pending=this.g.night.pending(this.g.room),night=!pending&&YuNight.name(this.g.room);
      this.open('pause','歇一歇',`<div class="hanging"></div>
        <p>${this.g.name}　·　${this.app.unsaved?'未写入存档':this.g.down?'上个安全点':'进度已保存'}</p>
        <div class="home-menu">${[['resume','play','继续巡灯'],...(night?[['roster','bell-ring',night+'值守簿']]:[]),['read','book-open','巡灯册'],['watch','film','场景与动作'],['settings','settings-2','设置'],['reset','rotate-ccw','回安全点'],['home','house','返回主菜单']].map(([id,ic,label])=>`<button id="${id}">${mark(ic)}${label}</button>`).join('')}</div>
        ${icon('export','download','导出行程')}`,false,false);
      $('resume').focus({preventScroll:true});
      $('resume').onclick=()=>pending?YuNight.panel(this):this.close();
      $('read').onclick=()=>this.book();
      if(pending)$('reset').hidden=true;
      $('reset').onclick=()=>this.retry(false);
      $('settings').onclick=()=>this.settings();
      $('watch').onclick=()=>this.watch(this.g.room);
      if(night)$('roster').onclick=()=>YuNight.panel(this,true);
      $('export').onclick=()=>this.export();
      $('home').onclick=()=>this.home();
    }
    settings(){
      this.fromSettings=this.type;
      this.app.input.settings(this);
    }
    retry(lost){
      const night=YuNight.name(this.g.room);
      const scene=({R10:'bridge',S04:'kiln',S08:'mine',S09:'mine',S15:'cliff',T08:'tower'})[this.g.room]||'river';
      this.open(lost?'defeat':'retry',lost?'灯还没灭':'回到安全点？',`<p>${this.g.name}　·　保留已完成的机关和救援，重新站到本段起点。</p>
        <div class="buttons">${lost?command('tune','调整准备'):command('cancel','留在这里')}${night?command('rewatch','重排'+night):''}${command('retry',lost?'重试这一段':'回安全点',true)}</div>`,false,!lost);
      modal.style.setProperty('--relight',`url(assets/relight-${scene}.webp)`);
      if(night)$('rewatch').onclick=()=>{
        this.open('rewatch','回到'+night+'钟响前？',`<p>本更接人、拆环和分线将回到换班前。还原灯油和人手，已结束的更次不变。</p>
          <div class="buttons">${command('stay','取消')}${command('returnBell','重新排班',true)}</div>`,false,false);
        $('stay').onclick=()=>this.retry(lost);
        $('returnBell').onclick=()=>this.app.enter(this.app.slot,this.g.night.rewind(this.g));
      };
      if(lost)$('tune').onclick=()=>this.settings();
      else $('cancel').onclick=()=>this.close();
      $('retry').onclick=()=>{this.close();this.g.reset();this.app.events();};
      $(lost?'retry':'cancel').focus();
    }
    orders(){
      const g=this.g;
      const choices=[['follow',0,'跟随'],['wait',1,'等候'],['point',4,'去指定点'],
        ['call',2,'报信'],['swap',3,'换人'],['assist',6,'去协作'],
        ['escort',5,'护送'],['free',13,'自由活动'],['gather',7,'会合']];
      this.open('orders','同行',`<div class="signals">${choices.map(([id,i,name])=>
        `<button id="o${id}" ${id===g.command?'aria-pressed="true"':''}><i class="signal" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*100/3}%" aria-hidden="true"></i>${name}</button>`).join('')}</div>`);
      for(const [id] of choices)$('o'+id).onclick=()=>{
        if(id==='point'&&g.orderLane)return this.point();
        this.close();
        if(id==='call')g.mine.tug(1);
        else if(id==='swap')g.switchTo();
        else g.order(id);
        this.app.events();this.app.hud();
      };
    }
    point(){
      const g=this.g,[lo,hi]=g.orderLane;
      this.open('point','选落脚处',`<canvas id="road" width="1280" height="720"></canvas>
        <input type="range" id="pin" aria-label="落脚点" min="0" max="1280" value="${Math.max(Math.ceil(lo),Math.min(Math.floor(hi),Math.round(g.follower.x)))}">
        <div class="buttons"><span id="blocked" role="status"></span>${command('backOrders','返回')}${command('send','去这里',true)}</div>`,true);
      const road=$('road'),c=road.getContext('2d'),pin=$('pin');
      const draw=()=>{
        const x=+pin.value,y=g.follower.y,ok=x>=lo&&x<=hi;
        c.drawImage($('stage'),0,0);
        c.fillStyle='#b9ffe5';c.fillRect(lo,y+1,hi-lo,3);
        c.drawImage(this.app.stage.images['art-signals'],0,160,160,160,x-14,y-70,70,70);
        $('blocked').textContent=ok?'':'不在这段栈道上';
        $('send').disabled=!ok;
      };
      $('backOrders').onclick=()=>this.orders();
      $('send').onclick=()=>{this.close();g.order('point',+pin.value);this.app.events();};
      road.onpointerdown=e=>{
        const b=road.getBoundingClientRect();
        pin.value=(e.clientX-b.left)*1280/b.width;draw();
      };
      pin.oninput=draw;draw();pin.focus();
    }
    confirm(slot,pending){
      const d=this.app.readSlot(slot);
      this.open('restart','替换这册行程？',`<p>${chapterName(d.room)}　·　${MountainRooms[d.room].name}　${stamp(d)}</p><p>此册的章节和灾后进度将被替换。</p><div id="problem" role="alert"></div><div class="buttons">${command('cancel','保留进度')}${command('again','替换')}</div>`);
      $('cancel').onclick=()=>this.back();
      $('again').onclick=()=>this.install(slot,pending);
      $('cancel').focus();
    }
    book(returning=false){
      const g=this.g,done=g.teams.length,m=g.mine.data;
      if(!returning)this.fromBook=this.type;
      const art=g.room==='S07'?'echo':g.mine.bridge?'lift':g.room==='S08'?'cart':g.room==='S09'?'knot':YuEnvironment.art(g);
      this.open('book','巡灯册',`<div id="tabs" role="tablist">
        ${['眼下','足迹','拾记','图鉴'].map((s,i)=>`<button role="tab" id="tab${i}">${s}</button>`).join('')}
        </div><div class="folio-left"><span>${chapterName(g.room)}</span><img class="drawing" alt="${g.name}" src="assets/${art}.webp"><b>${g.name}</b></div><div id="pages"></div>`,true);
      const show=n=>{
        this.page=n;
        for(let i=0;i<4;i++)$('tab'+i).setAttribute('aria-selected',String(i===n));
        const page=$('pages');
        if(n===0){
          const recorded=g.room==='S08'&&g.step===12;
          const facts=g.room==='S07'?['纸边多了几处针眼。','钉眼咬住了拓纸。','灰落，穗偏，影斜。井底有东西在动。'][g.step]:
            g.room==='S08'?(g.step===0?(m.sight?'白灯一亮，前斗就往上跳。':'有个声音跟车轮声不合拍。'):g.mine.bridge?'井下隔得远，报信索还连着。':recorded?'最后一节车也停好了，账箱上那条……':`入坡 ${m.parked.length} 节。弹簧的压痕有深有浅。`):
            g.room==='S09'?(g.step>=11?'绳子两端都重新打了结。':g.qi?'铜齿背后有一丝光。':'绳子的另一头还在动。'):'';
          page.innerHTML=`<h3>${g.task.label}</h3><p>${facts}</p><p id="hint"></p>${command('more',recorded?'回看记录':g.mine.apart?'再看一眼':g.qi?'问问阿照':'问问七两')}`;
          const update=()=>{
            const level=g.hints[g.hintKey]||0;
            const d=g.task.x-g.player.x,v=g.task.y-g.player.y;
            const hints=[g.canReach()?'就在跟前，看看它怎么动。':Math.abs(d)>81?(d>0?'右边有东西。':'往左看看。'):v<-45?'抬头看看上层的平台。':'还有一层，在脚底下。',g.task.hint,
              ({E:'靠近了，等它稳下来再动手。',Tab:'换到另一边看看。',T:g.task.hint,J:'挥杆要贴近，留意脚下的动静。',Q:g.waiting?'等白线亮金，再收灯。':'回到铜座旁，别让绳子绷紧。',A:'向左转到底。',D:'向右压到底。',S:'向下压到底再松手。',W:'往上走。'})[g.task.key]];
            if(g.room==='S08'&&g.step===8&&m.damaged<0)hints[2]=`这辆车压下了 ${MountainMine.weights[m.parked.length]} 格簧片。`;
            $('hint').textContent=hints[level-1]||'';
            $('more').hidden=level>=3;
          };
          $('more').onclick=()=>{g.hints[g.hintKey]=(g.hints[g.hintKey]||0)+1;update();this.app.persist();};
          update();
        }else if(n===1){
          page.innerHTML=`<h3>巡灯足迹</h3><button id="unfold" class="command">${mark('map')}展卷看路</button><ol class="route">${Object.values(MountainRooms).filter(r=>g.visitedRooms.includes(r.id)).map(r=>{
            const here=g.room===r.id,visited=g.visitedRooms.includes(r.id);
            return `<li class="${here?'here':visited?'visited':''}"><b>${r.id.slice(1)}</b>${r.name}${here?mark('flame'):visited?mark('check'):''}</li>`;
          }).join('')}</ol>`;
          $('unfold').onclick=()=>YuAtlas(this);
        }else if(n===2&&g.area.chapter!==2){
          const clues=['一纸收灯令，缺了旧契。'];
          if(g.record.kite)clues.push('阿绫的纸鸢背面画着旧河口。');
          if(g.visitedRooms.includes('R06'))clues.push('新旧灯芯都试过了。水槽通了，灯就能亮。');
          if(g.record.grain)clues.push(g.record.grain==='safe'?'禾婶的粮已运走，粮班后来援。':'提前泄洪，空出一条夜船。粮损待补。');
          if(done)clues.push('工签 '+done*3+' 枚。');
          if(g.record.aid)clues.push(g.record.aid==='boat'?'分塔接上了夜船。':'高街并院，十二人走亮路。');
          g.night.plans.forEach((row,i)=>clues.push(`${['初','二','三','四','五'][i]}更　点灯 ${row.cost} 油，余 ${row.left}。${row.beacon?'点引雷灯。':''}`));
          if(g.record.repairs)clues.push('重访修复 '+g.record.repairs.toString(2).replace(/0/g,'').length+' 处。');
          page.innerHTML='<h3>沿途拾记</h3>'+clues.map(s=>`<p>${s}</p>`).join('');
        }else if(n===2){
          const clues=['河镇交来的文书，还有师父的信。'];
          if(g.room!=='S01'||g.step>=2)clues.push('一只旧门环。两声，一轻一重。');
          if(g.room>'S04' || g.room==='S04' && g.step>=6)clues.push('窑箍拓片。铜片上有司灯院的工号。');
          if(done)clues.push(`${g.teams.map(v=>MountainRooms[v].name).join('、')} · 工签 ${done*3} 枚${done===2?'，备用索轮一副':'。'}`);
          if(g.visitedRooms.includes('S10') || g.visitedRooms.includes('S09') && (g.room!=='S09' || g.step===14))clues.push('绞盘钥匙已经交还，深井封住了。');
          if(g.room>'S12')clues.push('压住兽道的分塔，扣下了引路鹿的影子。');
          if(g.room>'S13')clues.push('座裂，已报损。副印送往修灯铺。');
          page.innerHTML='<h3>拾记</h3>'+clues.map(s=>`<p>${s}</p>`).join('');
        }else{
          page.innerHTML=`<h3>图鉴与旧闻</h3><div class="book-index">${['随身物证','沿途人物','交锋所见','招式回看','沿途发现','对白手记'].map((v,i)=>
            `<button id="shelf${i}">${mark(['package-open','users','footprints','swords','stamp','message-circle'][i])}${v}</button>`).join('')}</div>`;
          for(let i=0;i<6;i++)$('shelf'+i).onclick=()=>this.library(i);
        }
        lucide.createIcons();
      };
      this.turn=d=>show((this.page+d+4)%4);
      for(let i=0;i<4;i++)$('tab'+i).onclick=()=>show(i);
      show(this.page||0);
    }
    library(shelf){
      this.shelf=shelf;
      const g=this.g,visited=id=>g.visitedRooms.includes(id);
      const after=(id,step=0)=>visited(id)&&(g.room!==id||g.step>step);
      const r=g.record;
      const sections=['随身物证','沿途人物','交锋所见','招式回看','沿途发现','对白手记'];
      const records=[
        [
          [after('R01',3)||visited('R02'),'pact','河镇旧契','河镇 · 巡灯册','收灯令里缺了一纸旧契。来时留的那盏灯，还得给晚船认岸。'],
          [r.kite||after('F08'),'swallow','燕子纸鸢','阿绫 · 河镇',r.kite?'纸鸢补过一道口子，背面藏着旧河道。':'新扎的燕子，尾巴指向第二根系缆桩。'],
          [after('S01',1),'ring','旧铜环','阿照 · 漂门渡','一轻一重，能从铜里听见旧门的声响。'],
          [g.teams.length,'tags','井队工签','七两 · 矿镇',`收齐 ${g.teams.length*3} 枚。${g.teams.map(id=>MountainRooms[id].name).join('、')}已交班。`]
        ],
        [
          ['渡婆','ferry','河镇渡口','一双手守过多少次汛，值班簿上的水痕比墨迹更深。'],
          ['禾婶','grain','河镇粮仓',r.grain==='safe'?'粮班接上了后面的路。':r.grain==='fast'?'低仓过了水，损失已登记。':'粮食是按户点的，每一袋都得有去处。'],
          ['许守拙','master','修灯铺','铺门边有块旧门板，记着徒弟长高的年月。'],
          ['矿工','miner','矿镇','下井时看工签，交班时听人报齐。']
        ].map(([name,img,where,body])=>[g.dialogue.some(v=>v.startsWith(name+'|')),img,name,where,body]),
        [
          ['S01',2,'石背兽','fight-S01','冲坡之前压低肩背，等它定向再闪。'],
          ['S03',2,'灰翅鸦','fight-S03','掠过栈桥时会压低翅膀。'],
          ['S04',0,'背窑兽','beast-load','窑箍吃紧时，观察它前蹄下的白线。'],
          ['S06',2,'穴兽','fight-S06','听见地下石响，别只盯着隧道口。'],
          ['S08',0,'百足铜车','brake-S08','每一节车的簧片压痕都不相同。'],
          ['S10',1,'巡守铜偶','fight-S13','铜齿合拢以前，注意灯的位置。'],
          ['T08',2,'收灯楼','fight-T08','旧铜环在塔脚，卸环后再看灯路。']
        ].map(([id,step,name,clip,body])=>[after(id,step)||g.room===id&&g.step===step&&!!g.fight,
          null,name,MountainRooms[id].name,body,clip,id]),
        [
          [true,'azhao-walk','提灯走'],[after('R01'),'azhao-retrieve','渡口捞灯'],[after('R18'),'azhao-moor','芦滩接索'],
          [after('R01'),'azhao-staff','横拨'],[after('R01'),'azhao-sweep','反扫'],[after('R01'),'azhao-rise','上挑'],
          [after('R19',1),'azhao-grain','抱粮过桥'],[after('S01',2),'azhao-guard','举杆格挡'],[after('S01',2),'azhao-dash','低身闪避'],
          [visited('S07'),'qiliang-slide','七两低滑'],[after('S08',3),'qiliang-pull','报信拉索'],
          [after('S09',10),'catch-S09','接住同伴'],[after('T07'),'shen-strike','挥尺'],[after('T10',1),'home-catch','最后五步'],
          [visited('F01'),'qiliang-gift','递米糕'],[visited('F01'),'T12','河镇早班']
        ].map(([show,id,name])=>[show,'tools',name,actionSheets[id]?.name||MountainRooms[id]?.name||'浅井台','',id,MountainRooms[id]?id:undefined]),
        [
          [r.kite,'swallow','失而复得','河镇','把燕子还给了阿绫。'],
          [r.grain,'pact','河镇有渡','河镇',r.grain==='safe'?'保下了粮台。':'先送低街居民离开。'],
          [g.teams.length===2,'tags','一人不少','矿镇','两个入口的六名工人都回来了。'],
          [r.eaves,'light','三夜试灯','低檐驿',r.eaves==='yard'?'将灯光转入院中，街心还给兽群。':'将光留在檐下，街心不再漏光。'],
          [visited('F01'),'stamp','早班','下月初一','交接簿上，添了两个名字。'],
          [r.repairs===31,'case','五镇灯明','灾后','五镇的工序全部交还。'],
          [g.patrol.completed===15,'light','第二道刻痕','冬守岁','今年的袖子，不必再卷了。']
        ]
      ];
      const items=(records[shelf]||[]).filter(v=>v[0]);
      this.open('library',sections[shelf],`<div class="shelves">${sections.map((title,i)=>
        `<button id="library${i}" aria-pressed="${i===shelf}">${title}</button>`).join('')}</div>
        ${shelf===2?'<p id="seen"></p>':''}<div id="catalog"></div><div class="buttons">${command('returnBook','返回巡灯册')}</div>`,true);
      for(let i=0;i<6;i++)$('library'+i).onclick=()=>this.library(i);
      if($('seen'))$('seen').textContent=g.mine.data.seen.join(' · ');
      const catalog=$('catalog');
      if(shelf===5){
        for(const line of g.dialogue.slice().reverse()){
          const p=document.createElement('p');
          p.textContent=line.replace('|','　');catalog.append(p);
        }
      }else{
        catalog.className='illustrations';
        for(const [,img,name,source,body,clip,id] of items){
          const picture={'fight-S01':'ridge-strike','fight-S03':'wing-strike','fight-S06':'burrow-strike',
            'fight-S13':'puppet-lock','brake-S08':'cart-brake','catch-S09':'qiliang-rest'}[clip]||clip;
          const sheet=actionSheets[picture];
          const room=id||sheet?.room;
          const art=room?YuEnvironment.art({room,area:MountainRooms[room]}):'folio-'+img;
          const button=document.createElement('button');
          button.innerHTML=`${sheet?'<canvas width="280" height="172"></canvas>':`<img src="assets/${art}.webp" alt="">`}<strong>${name}</strong><span>${source}</span>${mark(clip?'play':'zoom-in')}`;
          if(sheet){
            const ctx=button.querySelector('canvas').getContext('2d');
            const f=sheet.frames[Math.floor(sheet.count*.46)],scale=Math.min(248/f.w,154/f.h);
            Promise.all([this.app.image(art),this.app.image(picture)]).then(([bg,sprite])=>{
              ctx.drawImage(bg,0,0,280,172);
              ctx.fillStyle='#06131580';ctx.fillRect(0,0,280,172);
              ctx.drawImage(sprite,f.x,f.y,f.w,f.h,140-f.w*scale/2,165-f.h*scale,f.w*scale,f.h*scale);
            }).catch(()=>{button.querySelector('canvas')?.remove();});
          }
          button.onclick=()=>{
            if(clip)return this.watch(clip);
            this.open('archive',name,`<img class="exhibit" src="assets/${art}.webp" alt="${name}"><p>${source}</p><p>${body}</p>
              <div class="buttons">${command('returnLibrary','返回图鉴')}</div>`);
            $('returnLibrary').onclick=()=>this.library(shelf);
          };
          if(clip&&body)button.title=body;
          catalog.append(button);
        }
      }
      if(!catalog.children.length)catalog.textContent='纸上还没落墨。';
      $('returnBook').onclick=()=>this.book(true);
      lucide.createIcons();
    }
    choice(){
      if(this.g.task.choice)return Journey.choice(this);
      const first=this.g.room==='S04';
      const branches=[
        ['S05','风索桥','桥上风大，吊篮里有三个人。'],
        ['S06','旧矿坑','井里有人敲着升降笼。'],
        ['S10','前往千门街','工头接应另一队，检修笼留在这里。']
      ].filter(([id])=>first?id!=='S10':!this.g.teams.includes(id));
      const completed=first?0:this.g.teams.length;
      const title=first?'先接哪一队？':'检修笼还在。';
      const subtitle=first?'先选一条入口，另一队会在后续回救。':'已接通一条矿路，先把剩下的人带回来。';
      this.open('choice',title,`<div class="choice-lead">
        <span class="choice-kicker"><i data-lucide="route"></i>山路分流</span>
        <span class="choice-progress">已接通 ${completed} / 2 条矿路</span>
      </div><p class="choice-subtitle">${subtitle}</p><div class="choice-grid">${branches.map(([id,name,desc],i)=>
        `<button class="choice" id="${id}" data-route="${id}">
          <span class="choice-mark">${String.fromCharCode(65+i)}</span>
          <span class="choice-icon"><i data-lucide="${choiceIcon[id]||'map-pin'}"></i></span>
          <span class="choice-copy"><strong>${!first && id!=='S10'?'回救 · ':''}${name}</strong><span>${desc}</span></span>
          <span class="choice-arrow"><i data-lucide="arrow-up-right"></i></span>
        </button>`).join('')}</div>
        <div class="choice-footer"><i data-lucide="info"></i><span>两条矿路都能继续主线，先选的路线会保留记录。</span></div>`);
      for(const [id] of branches)$(id).onclick=()=>{this.close();this.g.choice(id);this.app.events();};
    }
    puzzle(id){
      if(this.g.task.puzzle)return Journey.puzzle(this,id);
      if(id==='rail')return MineMechanisms.rail(this);
      if(['echo','shade','memory'].includes(id))return MineMechanisms.rotary(this,id);
      if(id==='light')return MineMechanisms.eaves(this);
      const overlay=id==='overlay';
      const [title,tip]=overlay?['两张旧图','井口和驿站的朱印重合时，北坡那条路就显出来了。']:
        ['笔下的归途','北门起笔，穿过灶台，绕开老桑树，最后到南坡。'];
      const controls=overlay?['left','up','down','right'].map(k=>icon(k,'arrow-'+k,({left:'向左',up:'向上',down:'向下',right:'向右'})[k])).join(''):
        paths.map((p,i)=>`<button id="pin${i}">${p[2]}</button>`).join('');
      this.open(id,title,`<p>${tip}</p>
        <canvas id="oldMap" width="720" height="288" aria-label="${title}"></canvas><div class="row" id="adjust">${controls}</div>
        <div id="puzzleNote" role="status"></div><div class="buttons">${MineMechanisms.tools()}${command('solve',overlay?'合印':'落款',true)}</div>`,true);
      const trace=[];
      let dx=-80,dy=40;
      const note=$('puzzleNote');
      const render=()=>{
        note.textContent='';
        chart(this.app.stage.images,overlay,trace,dx,dy);
        if(!overlay)paths.forEach((_,i)=>$('pin'+i).setAttribute('aria-pressed',String(trace.includes(i))));
        if(trace.length)note.textContent=trace.map(i=>paths[i][2]).join('　·　');
      };
      const read=()=>overlay?[dx,dy]:trace;
      const write=v=>{if(overlay)[dx,dy]=v;else trace.splice(0,trace.length,...v);};
      const valid=v=>Array.isArray(v)&&v.every(Number.isInteger)&&(overlay?v.length===2&&v.every((x,i)=>x%40===0&&Math.abs(x)<=(i?80:120)):new Set(v).size===v.length&&v.every(x=>x>=0&&x<paths.length));
      const progress=MineMechanisms.controls(this,id,read().slice(),read,write,render,valid);
      if(overlay)for(const [key,u,v] of [['left',-40,0],['right',40,0],['up',0,-40],['down',0,40]]){
        $(key).onclick=()=>{
          if(Math.abs(dx+u)>120 || Math.abs(dy+v)>80)return;
          progress.change([dx+u,dy+v]);
        };
      }
      if(id==='route'){
        const canvas=$('oldMap');
        paths.forEach((_,i)=>$('pin'+i).onclick=()=>progress.change([...trace,i]));
        const visit=e=>{
          const b=canvas.getBoundingClientRect(),scale=Math.min(b.width/720,b.height/288);
          const x=(e.clientX-b.left-b.width*.5)/scale+360,y=(e.clientY-b.top-b.height*.5)/scale+144;
          const i=paths.findIndex(([a,b])=>Math.hypot(a-x,b-y)<41);
          if(i!==-1 && !trace.includes(i))progress.change([...trace,i]);
        };
        canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);visit(e);};
        canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))visit(e);};
      }
      $('solve').onclick=()=>{
        const roads=[[1],[0,2,5],[1,3,6],[2,4,6],[3,5],[1,4],[2,3]];
        const win=overlay?!dx&&!dy:trace[0]===0&&trace.at(-1)===3&&trace.includes(1)&&!trace.includes(4)&&
          trace.every((p,i)=>!i||roads[p].includes(trace[i-1]));
        if(!win){
          note.textContent=overlay?'两枚印还有偏差。':'路要连着走。灶台往东巷，绕开老桑树。';
          return;
        }
        progress.done();this.close();this.g.sound('quest_complete');this.g.advance();this.app.events();
      };
      render();
    }
    crossing(){
      const river=this.g.room==='R21';
      const record=river?(this.g.record.grain==='safe'?'二十七袋粮，一袋不少。':'低街已撤空，粮台损失已入册。'):
        this.g.teams.length===2?'两队六人都下了山，七两带回一副备用索轮。':'工头带着检修笼，去接另一队了。';
      this.open('crossing',river?'河镇有渡':'山壁回钟',`<p>${record}</p><p>${river?'第三日，渡口漂来一扇熟悉的门。':'清晨，故乡的修灯铺还亮着灯。'}</p>
        <div class="buttons">${command('backHome','返回主菜单')}${command('onward',river?'第二章 · 山神':'第三章 · 守灯夜',true)}</div>`,true,false);
      if(!river)modal.classList.add('summit');
      $('backHome').onclick=()=>this.home();
      const next=river?'S01':'T01';
      $('onward').onclick=()=>this.app.prepare(next,()=>{this.close();this.g.loadRoom(next);this.app.events();this.app.hud();});
      $('onward').focus();
    }
    itinerary(){
      const g=this.g,p=g.patrol;
      if(g.area.chapter!==4)return;
      if(!g.player.onGround||g.charge||g.lamp)return g.note('站稳，收好手里的灯，再交班。');
      const towns=['河镇','末窑村','矿镇','驿镇','回灯镇'];
      const off=p.other;
      const appointments=['春查泉','夏渡河','秋归山','冬守岁'];
      const stay=['F04','F05'].includes(g.room);
      const destinations=towns.map((name,i)=>{
        const id='F0'+(i+1),here=id===g.room,done=g.record.repairs&(1<<i);
        return `<button id="goto${id}" ${here||!p.open(g,id)?'disabled':''} ${here?'aria-current="location"':''}>
          ${mark(here?'map-pin':done?'check':'route')}${name}</button>`;
      });
      this.open('itinerary','五镇值守簿',`<div class="shift">${p.date}　·　${g.qi?'七两':'阿照'}在${g.area.season!==undefined?towns[[1,0,3,4][g.area.season]]:g.name.split(' · ')[0]}
        ${off?`　/　${g.qi?'阿照':'七两'}在${MountainRooms[off.room].name}`:'　/　同行'}</div>
        <div class="panorama"><canvas id="land" width="1280" height="720" aria-label="五镇山水图"></canvas>
          <div class="zoom-map">${icon('nearer','zoom-in','放大')}${icon('farther','zoom-out','缩小')}${icon('recenter','locate','复位')}</div>
          <div class="towns">${destinations.join('')}</div></div>
        <div class="seasons">${appointments.map((s,i)=>{
          const id='F'+String(7+i).padStart(2,'0');
          return `<button id="goto${id}" class="season" ${id===g.room||!p.open(g,id)?'disabled':''}
            aria-current="${p.season===i}"><img src="assets/${MountainRooms[id].art}.webp" alt="">${s}${p.completed&(1<<i)?mark('check'):''}</button>`;
        }).join('')}</div>
        <div class="buttons">
          ${p.open(g,'F06')&&g.room!=='F06'?command('gotoF06','长明城回访'):''}
          ${off?command('gather','请同伴会合'):''}
          ${p.ready&&!off?stay?command('season','交班换季',true):'<span>回驿镇或回灯镇交班换季</span>':''}
          ${command('returnRoad','回到现场')}</div>`,true);
      const land=$('land');
      this.cover=YuEnvironment.cover(land,this.app.stage.images,'round-itinerary',this.app.lowMotion);
      let zoom=1,x=0,y=0,drag;
      const position=delta=>{
        zoom=Math.max(1,Math.min(3,zoom+delta));
        const w=(zoom-1)*land.clientWidth/2,h=(zoom-1)*land.clientHeight/2;
        x=Math.max(-w,Math.min(w,x));y=Math.max(-h,Math.min(h,y));
        land.style.transform=`translate(${x}px,${y}px) scale(${zoom})`;
        $('nearer').disabled=zoom===3;$('farther').disabled=zoom===1;
      };
      $('nearer').onclick=()=>position(.5);
      $('farther').onclick=()=>position(-.5);
      $('recenter').onclick=()=>position(-3);
      land.onwheel=e=>{e.preventDefault();position(-Math.sign(e.deltaY)*.5);};
      land.onpointerdown=e=>{land.setPointerCapture(e.pointerId);drag=[e.clientX-x,e.clientY-y];};
      land.onlostpointercapture=()=>drag=null;
      land.onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1];position(0);}};
      position(0);
      for(const el of modal.querySelectorAll('[id^=goto]'))el.onclick=()=>this.travel(el.id.slice(4));
      $('returnRoad').onclick=()=>{
        if(g.cleared){g.cleared=false;this.app.persist();}
        this.close();
      };
      if($('gather'))$('gather').onclick=()=>{this.close();p.gather(g);this.app.events();this.app.hud();};
      if($('season'))$('season').onclick=()=>{
        this.open('handover','交班换季',`<p>${appointments[p.season]}已入册。交班后的第一天，赴约「${appointments[p.next]}」。修复和工序保留。</p>
          <div class="buttons">${command('stay','暂留')}${command('handOver','确认交班',true)}</div>`);
        $('stay').onclick=()=>this.itinerary();
        $('handOver').onclick=()=>{p.handover(g);this.app.events();this.itinerary();};
      };
    }
    travel(id){
      const g=this.g,p=g.patrol,r=MountainRooms[id],task=r.tasks[p.work[id]];
      const transport=['步行','驿车','渡船'],water=['F01','F02','F05','F06','F07','F08','F10'];
      const cost=[3,2,1],meet=p.other?.room===id;
      const options=transport.map((name,i)=>i&&!g.visitedRooms.includes(id)&&id<='F05'||
        i===2&&(!water.includes(id)||!water.includes(g.room))?'':`<option value="${i}">${name}</option>`).join('');
      this.open('travel',r.name,`<img class="visit-view" alt="" src="assets/${YuEnvironment.art({room:id,area:r,patrol:p})}.webp">
        <p>${task.label}</p><label>行程<select id="transport">${options}</select></label>
        <label>抵达<span id="arrival"></span></label>
        ${p.other?`<p>${meet?'到站会合':(g.qi?'阿照':'七两')+'留在'+MountainRooms[p.other.room].name}</p>`:'<label>同行<input id="together" type="checkbox" checked></label>'}
        <div class="buttons">${command('backMap','返回')}${command('depart','出发',true)}</div>`);
      const duration=()=>cost[Number($('transport').value)];
      const update=()=>{
        const t=p.clock+duration();
        $('arrival').textContent=`第${Math.floor(t/4)+1}日 · ${['清晨','午后','日暮','夜班'][t%4]}`;
      };
      $('transport').onchange=update;update();
      $('backMap').onclick=()=>this.itinerary();
      $('depart').onclick=()=>{
        const alone=$('together')&&!$('together').checked,n=duration();
        this.close();p.leave(g,id,n,alone);this.app.events();this.app.hud();
      };
    }
    measure(){
      const g=this.g;
      this.open('measure','第二道刻痕',`<canvas width="960" height="540" id="door" aria-label="七两靠着家门站直"></canvas>
        <label>角尺<input id="ruler" aria-label="角尺高度" type="range" min="73" max="212" value="93"></label>
        <div class="buttons"><span id="rulerNote" role="status"></span>${command('carve','刻下新线',true)}</div>`,true);
      const c=$('door').getContext('2d'),r=this.app.stage,a=actionSheets['qiliang-rest'];
      const top=Math.round(491-a.frames[0].h*a.scale*3.7);
      const height=()=>Number($('ruler').value);
      const paint=(done=false)=>{
        c.drawImage(r.images['round-door'],0,0,960,540);
        c.fillStyle='#4e2519';c.fillRect(501,top+29,64,4);
        c.fillStyle='#f3c887';c.fillRect(501,top+33,64,2);
        r.pose(c,'qiliang-rest',0,433,491,1,3.7,3);
        if(done){
          c.fillStyle='#ffda87';c.fillRect(501,top,75,4);
        }else{
          c.drawImage(r.images['prop-square'],380,height()-36,211,148);
        }
      };
      $('ruler').oninput=()=>{paint();$('rulerNote').textContent='';};
      $('ruler').focus();paint();
      $('carve').onclick=()=>{
        const d=height()-top;
        if(Math.abs(d)>4){$('rulerNote').textContent=d>0?'七两把头一缩，角尺压着他了。':'发顶和角尺之间还透着光。';return;}
        paint(true);g.sound('quest_complete');this.app.events();
        $('ruler').disabled=true;$('carve').textContent='收起角尺';
        $('rulerNote').textContent='比去年的刻痕高了一截。';
        $('carve').onclick=()=>{this.close();g.advance();this.app.events();};
      };
    }
    credits(){
      const g=this.g;
      const plates=[
        ['crossing','河镇有渡',g.record.grain==='safe'?'二十七袋粮还在。禾婶蒸的米糕，留了一块给老人。':'低仓欠下的粮已经过秤。周叔在渡口备好了早饭。'],
        ['art-summit','山壁回钟',g.teams.length===2?'两队六枚工签都交了回来。深井封住，浅井还留着一盏检修灯。':'深井已经封住。回山的门，要等镇里敲完回钟才开。'],
        ['art-defense','守灯夜',g.record.aid==='boat'?'夜船靠岸，十二个人都到了。馄饨摊多摆了十二副碗筷。':'高街并院，医舍前街接上了灯。十二个人都到了。'],
        ['early','余灯','「守着换班啊。夜里那些人，总得有人来接。」']
      ];
      this.open('credits','余灯',`<canvas id="reel" class="cover-art" width="1280" height="720"></canvas>
        <p id="afterword"></p><div class="buttons">${icon('backFrame','chevron-left','前一幅')}<span id="folioNum"></span>
        ${icon('forwardFrame','chevron-right','后一幅')}${command('returnEnd','回到渡口')}</div>`,true,false);
      let pos=0,elapsed=0,draw;
      const show=i=>{
        pos=i;elapsed=0;
        const [art,title,body]=plates[i];
        draw=YuEnvironment.cover($('reel'),this.app.stage.images,art,g.lowMotion);
        $('heading').textContent=title;$('afterword').textContent=body;
        $('folioNum').textContent=`${pos+1} / 4`;
        $('backFrame').disabled=!i;$('forwardFrame').disabled=i===3;
        if(!g.lowMotion)for(const el of [$('reel'),$('heading'),$('afterword')])el.animate([{opacity:0},{opacity:1}],{duration:590});
      };
      show(0);
      this.cover=dt=>{draw?.(dt);elapsed+=dt;if(!g.lowMotion&&elapsed>6&&pos<3)show(pos+1);};
      $('backFrame').onclick=()=>show(pos-1);
      $('forwardFrame').onclick=()=>show(pos+1);
      $('returnEnd').onclick=()=>this.end();
      $('forwardFrame').focus();
    }
    end(){
      const after=this.g.room==='F05';
      this.open('end',after?'五镇灯明':'早班',`<p>${after?'五处修复已经入册。值守簿的背面，是四季的约定。':'下月初一。簿上两个名字，一大一小。'}</p>
        <p>阿照、七两　·　${after?'五镇值守':'河镇渡口，早班'}</p><div class="buttons">${command('restart','返回主菜单')}${after?'':command('afterwordBtn','三章回望')}${command('revisit',after?'翻开值守簿':'继续巡灯',true)}</div>`,true,false);
      $('restart').onclick=()=>this.home();
      if(!after)$('afterwordBtn').onclick=()=>this.credits();
      $('revisit').onclick=()=>after?this.itinerary():this.app.revisit();
      $('revisit').focus({preventScroll:true});
    }
  }
  window.MountainJournal=Journal;
})();
