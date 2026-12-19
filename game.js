(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const saveKey='yudeng.remake.31';
  const faces={'阿照':'az','七两':'qi','沈砚秋':'shen','渡婆':'ferry','禾婶':'grain','许守拙':'master','矿工':'miner'};
  const codes={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'up',ArrowUp:'up',
    KeyS:'down',ArrowDown:'down',Space:'jump',KeyE:'interact',KeyJ:'attack',KeyQ:'recall',KeyK:'guard',KeyC:'walk',ShiftLeft:'dodge',ShiftRight:'dodge'};
  const touch={
    left:['arrow-left','向左'],right:['arrow-right','向右'],up:['arrow-up','向上'],down:['arrow-down','向下'],
    recall:['undo-2','收灯'],attack:['sword','挥杆'],jump:['arrow-up-from-line','跳跃'],interact:['hand','交互'],tug:['link','报信']
  };
  const locationPoint=e=>{
    const rect=$('stage').getBoundingClientRect();
    return {x:(e.clientX-rect.x)*1280/rect.width,y:(e.clientY-rect.y)*720/rect.height};
  };
  const read=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
  const images={},pending=new Map();
  const chapters=[[],[],[],[],[...YuEnvironment.seasons]];
  const opening=['title','layers','art-flow'];
  const common=[...opening,'cast','props','river-relics','art-surge','art-spark','art-signals','art-evidence',
    'art-town-map','art-mountain-map','prop-ready','prop-unlit','M01','M02','M03',
    ...YuEnvironment.assets.filter(key=>!YuEnvironment.seasons.includes(key))];
  for(const room of Object.values(MountainRooms)){
    chapters[room.chapter].push(YuEnvironment.art({room:room.id,area:room}));
  }
  for(const [id,a] of Object.entries(actionSheets)){
    if(/^(azhao-|qiliang-)/.test(id))common.push(id);
    else chapters[MountainRooms[a.room].chapter].push(id);
  }
  // The S09 rescue also uses the paired catch drawn for T10.
  chapters[2].push('actors','shaft','wick','chest','wheel','art-rubbing','art-housing','art-silk','M32','home-catch');
  chapters[3].push('actors','puppet-charge','puppet-lock','puppet-guard','M32');
  chapters[4].push('round-door','prop-square','dyed');
  const all=[...new Set([...common,...chapters.flat(),...Object.keys(motionData)])];
  function image(key){
    if(images[key])return Promise.resolve(images[key]);
    if(!pending.has(key)){
      const img=new Image();
      img.src=key==='cast'?YuCharacterArt.image:`assets/${key}.webp`;
      pending.set(key,img.decode().then(()=>images[key]=img).finally(()=>pending.delete(key)));
    }
    return pending.get(key);
  }
  async function load(keys,bar){
    const queue=[...new Set(keys)].filter(k=>!images[k]);
    bar.value=0;bar.max=queue.length||1;
    const worker=async()=>{
      while(queue.length){
        const key=queue.shift();
        try{await image(key);}catch{await image(key);}
        bar.value++;
      }
    };
    const jobs=await Promise.allSettled(Array.from({length:Math.min(queue.length,8)},worker));
    const failure=jobs.find(j=>j.status==='rejected');
    if(failure)throw failure.reason;
  }
  class GameApp{
    constructor(images){
      this.stage=new MountainStage($('stage'),images);
      this.journal=new MountainJournal(this);
      this.gallery=new MountainGallery(this);
      this.sound=read(saveKey+'.sound')!==false;
      this.audio={};
      const options=read(saveKey+'.options');
      this.input=new YuControls(this,options);
      this.stage.keyLabel=key=>this.input.name(key);
      this.assist=options?.assist===true;
      if([0,1,2,3].includes(options?.mode))this.journal.preferred=options.mode;
      this.clock=0;
      this.last=0;
      this.slot=this.mainSlot=read(saveKey+'.active')||'1';
      this.lowMotion=read(saveKey+'.still')??matchMedia('(prefers-reduced-motion:reduce)').matches;
      this.unlockedNight=!!read(saveKey+'.night');
      this.applyMotion();
      this.refreshSound();
      this.controls();
      const preview=new URLSearchParams(location.search).has('gallery');
      this.start(null,true);
      $('loading').hidden=true;
      $('passage').oncancel=e=>e.preventDefault();
      if(preview){
        const clip=new URLSearchParams(location.search).get('gallery');
        this.gallery.returnTo='home';
        this.gallery.open([...$('clip').options].some(o=>o.value===clip)?clip:'azhao-run');
      }
      else{
        this.journal.home();
        if(!images.cast)image('cast').catch(()=>{});
      }
      requestAnimationFrame(ms=>this.frame(ms));
    }
    // Only cross a chapter boundary when the destination can be painted.
    // A retry keeps both the active scene and the save untouched.
    prepare(room,go,extra=[]){
      const n=MountainRooms[room].chapter,keys=[...common,...chapters[n],...extra];
      if(keys.every(k=>images[k]))return go();
      this.rest();
      this.loading=true;
      const modal=$('passage'),retry=$('relight');
      if(!modal.open)modal.showModal();
      $('passageLabel').textContent=['','河镇','山神','守灯夜','五镇巡灯'][n]+' · 展卷';
      retry.hidden=true;
      load(keys,$('chapterLoad')).then(()=>{
        modal.close();this.loading=false;this.last=0;
        go();
      },()=>{
        $('passageLabel').textContent='画卷未载完，请检查网络';
        retry.hidden=false;retry.focus();
        retry.onclick=()=>this.prepare(room,go,extra);
      });
    }
    image(key){return image(key);}
    start(saved,preview=false){
      this.g=new MountainChapter(saved);
      if(saved?.assist==null)this.g.assist=this.assist;
      this.g.lowMotion=this.lowMotion;
      this.rest();
      this.lag=0;
      this.lines=null;
      this.exitRoom=null;
      this.stage.bursts=[];
      this.until=0;
      this.hp=null;
      this.goal=null;
      $('speech').hidden=true;
      $('hud').hidden=false;
      if(preview)this.g.events=[];
      else this.events();
      this.hud();
      if(!preview||images['art-ferry-deck'])this.stage.paint(this.g,this.clock);
      if(this.g.cleared && !preview)this.journal.end();
      else if(this.g.crossed&&!preview)this.journal.crossing();
    }
    get paused(){return !!(this.loading || this.journal.type || this.lines || this.gallery.active);}
    rest(){
      this.g.clearInput();
      this.g.jumpBuffer=0;
      this.aim=null;
      this.tabAt=null;this.tugAt=null;this.tugTimer=0;
    }
    applyMotion(){
      document.body.classList.toggle('still',this.lowMotion);
      if(this.g)this.g.lowMotion=this.lowMotion;
      try{localStorage.setItem(saveKey+'.still',JSON.stringify(this.lowMotion));}catch{}
    }
    get currentKey(){return `${saveKey}.${this.slot}${this.afterStory?'.after':''}`;}
    storeOptions(value){try{localStorage.setItem(saveKey+'.options',JSON.stringify(value));}catch{this.notice('设置只保留到本次退出。');}}
    readSlot(slot){return read(`${saveKey}.${slot}`);}
    readOld(){return read('yudeng.mountain.21');}
    readTown(){return read('yudeng_chapter1_game_v4');}
    bundle(slot,live=null){
      const main=this.readSlot(slot);
      const snapshot=live||main;
      const after=MountainRooms[snapshot?.room]?.chapter===4;
      const companion=after?main:this.readSlot(slot+'.after');
      const starts=Object.fromEntries(Object.entries(this.readSlot(slot+'.starts')||{})
        .filter(([,v])=>snapshot.journeyId!=null&&v?.journeyId===snapshot.journeyId));
      const pair=snapshot.journeyId!=null&&companion?.journeyId===snapshot.journeyId&&
        (after?companion?.room==='T12'&&companion.cleared:snapshot.room==='T12'&&snapshot.cleared);
      return {snapshot,companion:pair?companion:undefined,starts};
    }
    install(slot,bundle){
      const {snapshot,companion,starts}=bundle;
      const key=saveKey+'.'+slot,prior=new Map();
      const after=companion&&MountainRooms[snapshot.room].chapter===4;
      const write=(name,value)=>{
        const k=key+name;
        prior.set(k,localStorage.getItem(k));
        const text=value?JSON.stringify(value):null;
        if(text)localStorage.setItem(k,text);else localStorage.removeItem(k);
        if(localStorage.getItem(k)!==text)throw Error('write');
      };
      try{
        const journeyId=Date.now(),savedAt=journeyId;
        const copy=data=>data&&{...data,journeyId,savedAt};
        const main=copy(after?companion:snapshot),later=copy(after?snapshot:companion);
        for(const [suffix,data] of [['',main],['.after',later]]){
          const old=this.readSlot(slot+suffix);
          if(old){
            write(suffix+'.older',this.readSlot(slot+suffix+'.prev'));
            write(suffix+'.prev',old);
          }
          write(suffix,data);
        }
        write('.starts',Object.fromEntries(Object.entries(starts||{}).map(([k,v])=>[k,copy(v)])));
        localStorage.setItem(saveKey+'.active',JSON.stringify(slot));
      }catch{
        for(const [k,v] of [...prior].reverse()){
          try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch{}
        }
        return false;
      }
      this.enter(slot,this.readSlot(slot+(after?'.after':'')));
      return true;
    }
    enter(slot,data){
      this.prepare(data?.room||'R01',()=>{
        this.slot=slot;
        const main=this.readSlot(slot);
        this.afterStory=MountainRooms[data?.room]?.chapter===4&&main?.room==='T12'&&main.cleared&&main.journeyId===data.journeyId;
        if(slot!=='mine')this.mainSlot=slot;
        this.journal.close();
        this.start(data);
      });
    }
    revisit(){
      const prior=this.readSlot(this.slot+'.after'),g=this.g;
      if(prior?.journeyId===g.journeyId&&MountainRooms[prior.room]?.chapter===4)return this.enter(this.slot,prior);
      this.prepare('F01',()=>{
        this.afterStory=true;
        this.journal.close();g.loadRoom('F01');this.events();this.hud();
      });
    }
    icon(id,name,label){
      const b=$(id);
      b.title=label;b.setAttribute('aria-label',label);
      b.innerHTML=`<i data-lucide="${name}"></i>`;
      lucide.createIcons();
    }
    refreshSound(){this.icon('sound',this.sound?'volume-2':'volume-x',this.sound?'静音':'开启声音');}
    toggleSound(){
      this.sound=!this.sound;
      this.refreshSound();
      try{localStorage.setItem(saveKey+'.sound',JSON.stringify(this.sound));}catch{}
      for(const clip of Object.values(this.audio))clip.pause();
      if(this.sound)this.ambience();
    }
    play(id,volume=.24,loop=false,rate=1){
      if(!this.sound || !this.unlocked || this.gallery.active || document.hidden)return;
      const clip=this.audio[id]??=new Audio(`assets/${id}.wav`);
      clip.dataset.level=String(volume);clip.volume=this.input.mix(id,volume);clip.loop=loop;clip.preservesPitch=false;clip.playbackRate=rate;
      if(!loop)clip.currentTime=0;
      clip.play().catch(()=>{});
    }
    ambience(){
      const water=this.g.area.chapter===1||['S01','T04','T12','F01','F07','F08'].includes(this.g.room);
      this.audio[water?'amb_night_loop':'amb_river_loop']?.pause();
      this.play(water?'amb_river_loop':'amb_night_loop',this.g.area.home?.075:.23,true);
      if(this.g.area.home)this.audio.music_river_sketch_loop?.pause();
      else this.play('music_river_sketch_loop',.12,true);
    }
    persist(snapshot=this.g.snapshot()){
      if(this.g.down||this.journal?.type==='home'||this.gallery.active)return;
      try{
        const key=this.currentKey,prev=read(key);
        const frozen=snapshot.room==='T12'&&snapshot.cleared&&prev?.room==='T12'&&prev.cleared&&prev.journeyId===snapshot.journeyId;
        if(frozen){
          localStorage.setItem(saveKey+'.active',JSON.stringify(this.slot));
          localStorage.setItem(saveKey+'.night','true');this.unlockedNight=true;
          this.unsaved=false;$('warning').hidden=true;
          return;
        }
        const payload=JSON.stringify({...snapshot,savedAt:Date.now()});
        if(prev&&(prev.room!==snapshot.room||prev.step!==snapshot.step||prev.journeyId!==snapshot.journeyId)){
          const old=localStorage.getItem(key+'.prev');
          if(old)localStorage.setItem(key+'.older',old);
          localStorage.setItem(key+'.prev',JSON.stringify(prev));
        }
        if(!snapshot.step&&['R01','S01','T01','T10','T12'].includes(snapshot.room)){
          const starts=read(key+'.starts')||{};
          if(starts[snapshot.room]?.journeyId!==snapshot.journeyId){
            starts[snapshot.room]=snapshot;
            localStorage.setItem(key+'.starts',JSON.stringify(starts));
          }
        }
        localStorage.setItem(key,payload);
        if(localStorage.getItem(key)!==payload)throw Error();
        if(this.slot!=='mine')localStorage.setItem(saveKey+'.active',JSON.stringify(this.slot));
        if(snapshot.cleared){
          this.unlockedNight=true;
          localStorage.setItem(saveKey+'.night','true');
        }
        this.unsaved=false;
      }catch{this.unsaved=true;}
      $('warning').hidden=!this.unsaved;
      $('warning').textContent='进度未写入，请从暂停菜单导出。';
    }
    notice(text){
      $('notice').textContent=text;
      this.until=this.clock+Math.max(2.1,text.length*.109);
    }
    events(){
      for(const e of this.g.events.splice(0)){
        switch(e.type){
          case 'save':this.persist(e.snapshot);break;
          case 'sound':this.play(e.id,e.volume);break;
          case 'room':
            this.stage.bursts=[];this.until=0;this.aim=null;this.ambience();break;
          case 'toast':this.notice(e.text);break;
          case 'impact':case 'strike':case 'stepLight':case 'parry':case 'guard':this.stage.burst(e);break;
          case 'talk':case 'end':
            this.rest();
            this.g.player.vx=this.g.follower.vx=0;
            this.exitRoom=e.to?{id:e.to,step:e.step}:null;
            this.lines=e.lines;this.index=0;
            this.speak();break;
          case 'puzzle':this.journal.puzzle(e.id);break;
          case 'choice':this.journal.choice();break;
          case 'duty':YuNight.panel(this.journal);break;
          case 'itinerary':this.journal.itinerary();break;
          case 'measure':this.journal.measure();break;
          case 'retry':this.journal.retry(true);break;
        }
      }
    }
    speak(){
      if(this.index>=this.lines.length){
        this.lines=null;
        $('speech').hidden=true;
        $('hud').hidden=false;
        $('stage').focus();
        if(this.exitRoom){
          this.g.loadRoom(this.exitRoom.id,this.exitRoom.step);
          this.exitRoom=null;
          this.events();
        }else if(!this.g.cleared||this.g.room!=='T12')this.persist();
        if(this.g.cleared)this.journal.end();
        else if(this.g.crossed)this.journal.crossing();
        return;
      }
      const sentence=this.lines[this.index++];
      const [who,text]=sentence.split('|');
      this.g.dialogue.push(sentence);
      if(this.g.dialogue.length>360)this.g.dialogue.shift();
      $('speech').hidden=false;
      $('hud').hidden=true;
      $('speaker').textContent=who;
      const face=faces[who],portrait=$('portrait');
      portrait.hidden=!face;
      if(face){
        const expression=/回家|早饭|天亮|谢谢|到了|齐了|热着|平安/.test(text)?3:
          /晚了|怕|对不起|没能|欠|还在吗|下不来/.test(text)?2:/[！!]|别|快|守住|出发|切断/.test(text)?1:0;
        portrait.dataset.face=face;
        const resident=['ferry','grain','master','miner'].includes(face);
        portrait.classList.toggle('resident',resident);
        portrait.style.backgroundPosition=resident?'center':`${expression%2*100}% ${Math.floor(expression/2)*100}%`;
        if(!this.lowMotion)portrait.animate([{opacity:.48,transform:'translateX(-5px)'},{opacity:1,transform:'none'}],{duration:160});
      }
      $('line').textContent=text;
      $('position').textContent=`${this.index} / ${this.lines.length}`;
      $('continue').focus();
    }
    hud(){
      const g=this.g,p=g.player;
      if(this.hp!==p.hp){
        this.hp=p.hp;
        $('health').innerHTML=Array.from({length:4},(_,i)=>`<i class="signal${i<p.hp?'':' off'}" aria-hidden="true"></i>`).join('');
        $('health').setAttribute('aria-label',`灯芯 ${p.hp} / 4`);
      }
      const task=g.task,key=`${g.name} ${task.label} ${g.qi} ${g.down>0}`;
      if(this.goal!==key){
        this.goal=key;
        document.querySelector('h1').textContent=g.name;
        $('goal').textContent=g.down?'扶起同伴':task.label;
        $('actor').textContent=g.qi?'七两':g.role==='shen'?'沈砚秋':'阿照';
        $('actor').dataset.face=faces[$('actor').textContent];
        $('actor').classList.toggle('qi',g.qi);
        $('tour').hidden=g.area.chapter!==4;
        $('swap').hidden=![2,4].includes(g.area.chapter)||g.room==='S09'&&g.step===10&&g.qi===false;
      }
      $('hud').classList.toggle('quiet',!!g.area.home||g.motion?.id==='handover');
      const report=g.night.report(g);
      $('watchMeter').hidden=!(report||g.activeEnemy||g.boss&&g.step<9);
      if(!$('watchMeter').hidden){
        const value=g.boss?`卸箍 ${Math.floor(g.step/3)} / 3　${g.kilnStrike?.name||(g.stunned||g.kilnOpen?'铜扣松动':'链条回收')}`:
          g.relay?`余香 ${g.record.incense}　接灯 ${Math.floor(g.step/2)} / 3`:
          !g.activeEnemy?report:
          `${p.counter?'反击':g.foeStun?'失衡':(g.fight?.rage?'急攻 · ':'')+(g.fight?.label||'逼近')}　${g.foePower-g.foeHits} / ${g.foePower}`;
        if($('watchMeter').textContent!==value)$('watchMeter').textContent=value;
      }
      if(g.down)this.notice(Number.isFinite(g.down)?`同伴倒地　${Math.ceil(g.down)}`:'同伴倒地');
      if(g.area.home&&g.canReach()&&!this.lines){
        $('notice').textContent=this.input.name(g.step?'E':'Q')+'　'+g.task.label;
        this.until=this.clock+.08;
      }
      if(g.flight?.back && g.flight.time>.2){
        $('notice').textContent='接灯';
        this.until=this.clock+.12;
      }
      $('notice').hidden=this.clock>=this.until;
    }
    frame(ms){
      if(this.loading){requestAnimationFrame(time=>this.frame(time));return;}
      this.input.poll();
      if(this.input.fps===30&&ms-this.last<32){requestAnimationFrame(time=>this.frame(time));return;}
      const dt=Math.min(.08,(ms-(this.last||ms))/1000);
      this.last=ms;
      this.journal.cover?.(dt);
      if(this.gallery.active)this.gallery.draw(dt);
      else if(!this.journal.type){
        this.clock+=dt;
        if(!this.lines){
          this.lag+=dt;
          if(this.tabAt!=null&&this.clock-this.tabAt>=.36){
            this.tabAt=null;this.journal.orders();
          }
          if(this.tugTimer&&this.clock>=this.tugTimer){
            this.tugTimer=0;this.g.mine.tug(1);this.events();
          }
          while(this.lag>=1/90 && !this.paused){
            this.g.update(1/90);this.events();this.lag-=1/90;
          }
        }else{
          const g=this.g;
          // Let the reveal finish under its dialogue without advancing combat.
          if(g.area.art==='quay'||['R13','T04','T11','S01','S09','S10','S14'].includes(g.room)||g.defeated)g.advanceScene(dt);
          if(g.cleared||g.crossed||g.room==='R15'||g.room==='R13'||g.room==='R20'||g.room==='S04'&&g.step===9 || g.room==='S12'&&g.step===3 || g.room==='S14'&&g.step===2)g.timer+=dt;
          g.player.attack=Math.max(0,g.player.attack-dt);
          if(g.motion && (g.motion.time+=dt)>=g.motion.duration)g.motion=null;
        }
        this.stage.paint(this.g,this.clock,this.aim,!this.lines);
        this.hud();
      }else if(this.journal.type==='end'){
        this.clock+=dt;
        this.g.timer+=dt;
        this.stage.paint(this.g,this.clock,null,false);
      }
      requestAnimationFrame(time=>this.frame(time));
    }
    controls(){
      const stage=$('stage'),j=this.journal;
      const swap=()=>{this.g.switchTo();this.events();this.hud();};
      const tug=()=>{
        const n=this.tugAt!=null&&this.clock-this.tugAt>.48?3:this.tugTimer?2:1;
        this.tugAt=null;
        if(n===1){this.tugTimer=this.clock+.32;return;}
        this.tugTimer=0;this.g.mine.tug(n);this.events();
      };
      const unlock=()=>{if(!this.unlocked){this.unlocked=true;this.ambience();}};
      window.addEventListener('pointerdown',unlock,true);
      this.keyDown=e=>{
        if(this.loading)return;
        if(e.ctrlKey || e.metaKey || e.altKey)return;
        unlock();
        if(this.input.capture){e.preventDefault();if(!e.repeat)this.input.capture(e.code);return;}
        const k=e.pad?e.code:this.input.resolve(e.code);
        if(this.gallery.active){
          if(k==='Escape'){e.preventDefault();this.gallery.exit();}
          if(k==='Comma'||k==='Period'){e.preventDefault();this.gallery.step(k==='Comma'?-1:1);}
          if(e.code==='Space'){e.preventDefault();if(!e.repeat)$('play').click();}
          return;
        }
        if(j.type){
          if(k==='KeyH'&&j.type==='book'){e.preventDefault();if(!e.repeat)j.back();return;}
          if(k==='KeyZ'&&$('undo')){e.preventDefault();if(!e.repeat)$('undo').click();return;}
          if(j.type==='book'&&['ArrowLeft','ArrowRight'].includes(k)){e.preventDefault();j.turn(k==='ArrowLeft'?-1:1);}
          if(j.type==='orders'&&k?.startsWith('Arrow')){
            e.preventDefault();
            const list=[...$('panel').querySelectorAll('.signals button')];
            const step={ArrowUp:-3,ArrowDown:3,ArrowLeft:-1,ArrowRight:1}[k];
            list[(list.indexOf(document.activeElement)+step+list.length)%list.length]?.focus();
          }else if(['pause','home'].includes(j.type)&&['ArrowUp','ArrowDown'].includes(k)){
            e.preventDefault();
            const list=[...$('panel').querySelectorAll('button:not(:disabled):not(#close)')];
            list[(list.indexOf(document.activeElement)+(k==='ArrowUp'?-1:1)+list.length)%list.length]?.focus();
          }
          if(j.type==='overlay' && k?.startsWith('Arrow')){e.preventDefault();$(k.slice(5).toLowerCase()).click();}
          return;
        }
        if(this.lines){
          if(['Enter','KeyE','Space'].includes(k)||e.code==='Space'){e.preventDefault();if(!e.repeat)this.speak();}
          return;
        }
        if(e.code==='Tab'||e.code==='Space')e.preventDefault();
        if(!k)return;
        if(k==='Tab'){e.preventDefault();if(!e.repeat&&[2,4].includes(this.g.area.chapter))this.tabAt=this.clock;}
        else if(k==='KeyT'){e.preventDefault();if(!e.repeat)this.tugAt=this.clock;}
        else if(codes[k]){
          e.preventDefault();
          if(!e.repeat)this.g.press(codes[k]);
        }else if(!e.repeat){
          if(k==='Escape'){e.preventDefault();j.pause();}
          if(k==='KeyH')j.book();
          if(k==='KeyR')j.retry(false);
          if(k==='KeyF'){this.g.cast({x:this.g.player.x+this.g.player.face*320,y:this.g.player.y-83},true);this.events();}
          if(k==='KeyM')this.toggleSound();
        }
      };
      this.keyUp=e=>{
        const code=e.pad?e.code:this.input.resolve(e.code);
        if(codes[code])this.g.release(codes[code]);
        if(this.paused)return;
        if(code==='Tab'&&this.tabAt!=null){this.tabAt=null;swap();}
        if(code==='KeyT'&&this.tugAt!=null)tug();
      };
      window.addEventListener('keydown',this.keyDown);
      window.addEventListener('keyup',this.keyUp);
      window.addEventListener('beforeunload',e=>{
        if(this.unsaved){e.preventDefault();e.returnValue=true;}
      });
      window.addEventListener('blur',()=>{
        this.rest();
        if(!this.paused)j.pause();
      });
      document.addEventListener('visibilitychange',()=>{
        if(document.hidden){
          if(!this.paused)j.pause();
          for(const clip of Object.values(this.audio))clip.pause();
        }else this.ambience();
      });
      stage.oncontextmenu=e=>e.preventDefault();
      stage.onpointerdown=e=>{
        if(this.lines){this.speak();return;}
        if(this.paused || ![0,2].includes(e.button))return;
        if(this.g.area.home){
          this.g.act(this.g.canReach()?this.g.task.key:'E');this.events();return;
        }
        stage.setPointerCapture(e.pointerId);
        this.aim=this.from=locationPoint(e);
      };
      stage.onpointermove=e=>{if(this.aim)this.aim=locationPoint(e);};
      stage.onpointercancel=()=>this.aim=null;
      stage.onpointerup=e=>{
        if(!this.aim || this.paused)return;
        const a=locationPoint(e);
        this.g.cast(a,Math.hypot(a.x-this.from.x,a.y-this.from.y)<8);
        this.aim=null;this.events();
      };
      $('speech').onclick=()=>this.speak();
      $('book').onclick=()=>j.book();
      $('tour').onclick=()=>j.itinerary();
      $('swap').onclick=swap;
      $('sound').onclick=()=>this.toggleSound();
      $('pause').onclick=()=>j.pause();
      $('full').onclick=async()=>{
        try{
          if(document.fullscreenElement)await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        }catch{this.notice('当前窗口无法全屏。');}
      };
      document.onfullscreenchange=()=>this.icon('full',document.fullscreenElement?'minimize':'maximize',document.fullscreenElement?'退出全屏':'全屏');
      const keys=Object.entries(touch);
      $('touch').innerHTML=[keys.slice(0,4),keys.slice(4)].map(group=>'<div>'+group.map(([k,[name,label]])=>`<button class="icon" aria-label="${label}" data-action="${k}"><i data-lucide="${name}"></i></button>`).join('')+'</div>').join('');
      for(const b of $('touch').querySelectorAll('button')){
        const k=b.dataset.action;
        if(k==='tug'){b.onclick=tug;continue;}
        b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);this.g.press(k);};
        b.onlostpointercapture=()=>this.g.release(k);
      }
      lucide.createIcons();
    }
  }
  async function boot(){
    await load(location.protocol==='file:'?all:opening,$('wickLoad'));
    new GameApp(images);
  }
  boot().catch(e=>{console.error(e);$('loading').innerHTML='画卷载入失败 <button id="reload" class="primary">重新点灯</button>';$('reload').onclick=()=>location.reload();});
})();
