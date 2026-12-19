(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const clips={
    M01:'S03',M02:'S03',M03:'S05',M11:'S04',M12:'S04',M21:'S08',M22:'S08',
    M31:'S13',M32:'S13',M41:'S10',M42:'S14'
  };
  const option=(id,text)=>`<option value="${id}">${text}</option>`;
  // Independent, deterministic input tracks. Seeking backwards restarts the
  // preview world, never the active save.
  const routes={
    S07:[[30,'attack'],[31,'-attack'],[427,'right'],[576,'-right']],
    S08:[[12,'right'],[153,'-right'],[418,'right'],[538,'-right'],[557,'attack'],[558,'-attack'],
      [748,'interact'],[749,'-interact'],[810,'interact'],[811,'-interact']],
    S09:[[54,'interact'],[55,'-interact'],[251,'walk','left'],[409,'-left','-walk']],
    'shaft-S08':[[44,'interact'],[45,'-interact'],[117,'swap'],[118,'right'],[147,'-right'],[162,'interact'],[163,'-interact'],
      [278,'right'],[289,'-right'],[297,'interact'],[298,'-interact'],[458,'right'],[504,'-right'],[520,'interact'],
      [521,'-interact'],[541,'up'],[592,'-up'],[602,'interact'],[603,'-interact'],[623,'tug'],[706,'swap'],
      [720,'left'],[763,'-left'],[779,'interact'],[780,'-interact']],
    'catch-S09':[[0,'left'],[24,'-left'],[42,'recall'],[43,'-recall'],[219,'left'],[256,'-left']],
    'wick-S09':[[27,'right'],[74,'jump'],[114,'-jump'],[145,'-right'],[164,'signal'],[263,'swap']],
    'turn-S09':[[27,'right'],[57,'jump'],[99,'-jump'],[113,'-right'],[154,'interact'],[155,'-interact'],
      [240,'tug'],[320,'swap'],[323,'left'],[336,'-left'],[357,'recall'],[358,'-recall']],
    'brake-S08':[[7,'left'],[23,'-left'],[132,'interact'],[133,'-interact'],[262,'swap'],[289,'recall'],[290,'-recall']],
    'trail-S07':[[27,'right'],[99,'-right'],[144,'dodge'],[201,'right'],[236,'jump'],
      [277,'-jump'],[290,'-right'],[354,'swap'],[395,'left'],[424,'jump'],[470,'-jump'],
      [490,'-left'],[556,'swap'],[596,'right'],[640,'dodge'],[681,'-right'],
      [721,'swap'],[739,'left'],[751,'dodge'],[752,'-dodge'],[797,'jump'],[836,'-jump'],[918,'-left'],[948,'swap'],[971,'guard'],[1030,'-guard']],
    R01:[[31,'walk','left'],[103,'-left'],[123,'interact'],[124,'-interact'],[265,'left'],
      [437,'-walk'],[487,'-left'],[542,'right'],[706,'-right'],[754,'left'],[927,'-left']],
    T03:[[44,'walk','left'],[393,'-left'],[461,'-walk','right'],[592,'-right'],[704,'left'],[887,'-left']],
    T12:[[0,'walk']],
    R18:[[520,'walk'],[954,'-walk']]
  };
  const staged={
    S07:[1,527,510],S09:[13,1067,502],'shaft-S08':[1],'brake-S08':[8],'catch-S09':[10],
    'wick-S09':[2,null,null,true],'turn-S09':[8,null,null,true]
  };
  const fights={
    'fight-S01':[2,574,536,'石背兽 · 漂门渡'],
    'fight-S03':[2,316,555,'灰翅鸦 · 断轴坡'],
    'fight-S05':[0,100,396,'灰翅鸦 · 风索桥'],
    'fight-S06':[2,443,394,'穴兽 · 旧矿坑'],
    'fight-S13':[2,99,584,'巡守铜偶 · 倒悬梯'],
    'fight-T08':[2,567,594,'收灯楼 · 两道铜环']
  };
  class Gallery{
    constructor(app){
      this.app=app;
      this.stage=new MountainStage($('stage'),app.stage.images);
      this.active=false;
      const select=$('clip');
      select.innerHTML=`<optgroup label="重绘动作">${Object.entries(actionSheets).map(([id,a])=>option(id,a.name)).join('')}</optgroup>
        <optgroup label="实景回放">${option('trail-S07','三声井 · 起停、低闪与跟跳')}${option('S07','三声井 · 灰落、穗偏、影斜')}
          ${option('shaft-S08','断桥 · 两拉报信与落笼')}${option('brake-S08','百足铜车 · 扳轨与制动')}
          ${option('wick-S09','灯腹 · 跃过扫轮')}${option('turn-S09','灯腹 · 止回轮与双拉')}${option('catch-S09','浅井台 · 接回七两')}
          ${Object.entries(fights).map(([id,spec])=>option(id,spec[3])).join('')}</optgroup>
        <optgroup label="山路风物">${Object.values(MountainRooms).filter(r=>r.id!=='S07').map(r=>option(r.id,r.id+'　'+r.name)).join('')}</optgroup>
        <optgroup label="独立动作">${Object.entries(motionData).map(([id,a])=>option(id,a.name.replace('_',' · '))).join('')}</optgroup>`;
      select.onchange=()=>this.open(select.value);
      for(const [id,step] of [['last',-1],['next',1]])$(id).onclick=()=>{
        select.selectedIndex=(select.selectedIndex+step+select.length)%select.length;
        this.open(select.value);
      };
      $('leave').onclick=()=>this.exit();
      $('play').onclick=()=>this.play(!this.playing);
      $('previousFrame').onclick=()=>this.step(-1);
      $('nextFrame').onclick=()=>this.step(1);
      for(const id of ['flip','footline'])$(id).onclick=()=>{
        $(id).setAttribute('aria-pressed',$(id).getAttribute('aria-pressed')!=='true');
        this.draw(0);
      };
      $('scrub').oninput=()=>{this.play(false);this.k=$('scrub').value/1200;this.draw(0);};
    }
    step(dir){
      this.play(false);
      const length=actionSheets[this.id]?.count||(clips[this.id]?12:routes[this.id]||fights[this.id]?1080:288);
      this.k=((Math.floor(this.k*length)+dir+length)%length+.5)/length;
      this.draw(0);
    }
    roomFor(id){
      return fights[id]||routes[id]?id.slice(-3):actionSheets[id]?.room||clips[id]||id;
    }
    resetTrack(){
      const id=this.id;
      this.tick=0;
      this.stage.bursts=[];
      const [step,x,y]=fights[id]||staged[id]||[0];
      const room=this.roomFor(id);
      const heroes=x?[x,x-76].map(x=>({x,y,ground:true,hp:4,face:1})):undefined;
      const mine=id==='turn-S09'?{glass:[2,2,2]}:undefined;
      this.g=new MountainChapter({version:31,room,step,heroes,mine,qi:staged[id]?.[3]===true});
      if(room.startsWith('F'))this.g.patrol.season=this.g.area.season??this.app.g.patrol.season;
      this.g.lowMotion=this.app.lowMotion;
      this.g.drain();
    }
    open(id){
      this.app.prepare(this.roomFor(id),()=>this.show(id),clips[id]?[id]:[]);
    }
    show(id){
      this.app.rest();
      this.active=true;
      this.k=0;this.id=id;
      this.resetTrack();
      $('gallery').hidden=false;
      $('hud').hidden=true;
      $('clip').value=id;
      $('stance').hidden=!actionSheets[id]?.stride;
      this.play(true);
      this.draw(0);
    }
    exit(){
      this.active=false;
      $('gallery').hidden=true;
      $('hud').hidden=false;
      $('stage').focus();
      if(this.returnTo==='library')this.app.journal.library(this.app.journal.shelf);
      else if(this.returnTo==='atlas')YuAtlas(this.app.journal,...this.app.journal.chart);
      else if(this.returnTo==='chapters')this.app.journal.chapters();
      else if(this.returnTo==='home')this.app.journal.home();
      else if(this.returnTo==='pause')this.app.journal.pause(false);
      else if(this.app.g.cleared)this.app.journal.end();
      this.returnTo=null;
    }
    play(on){
      this.playing=on;
      this.app.icon('play',on?'pause':'play',on?'暂停':'播放');
    }
    duel(){
      const g=this.g,p=g.player,f=g.fight;
      const delta=g.task.x-p.x;
      const move=g.activeEnemy&&this.tick>30&&(Math.abs(delta)>110||delta*p.face<0);
      const key=(name,on)=>on?g.press(name):g.release(name);
      key('right',move&&delta>0);
      key('left',move&&delta<0);
      const wind=f?.state==='wind';
      key('guard',wind&&f.style!==1&&(1-f.progress)*f.wind<.12);
      if(wind&&f.style===1&&f.progress>.73)g.press('jump');
      else if(p.vy>=0)g.release('jump');
      const counter=p.counter>0&&p.counter<.65;
      const opening=g.heavy&&f?.state==='rest'&&f.clock<.77;
      key('attack',g.activeEnemy&&g.canReach()&&!p.attack&&p.onGround&&(counter||opening));
    }
    replay(t){
      const goal=Math.floor(t*90+1e-7),room=this.id,r=this.stage;
      if(goal<this.tick)this.resetTrack();
      const g=this.g;
      while(this.tick<goal){
        const keys=routes[room]?.find(a=>a[0]===this.tick);
        for(const key of keys?.slice(1)||[]){
          if(key==='swap')g.switchTo();
          else if(key==='tug')g.mine.tug(2);
          else if(key==='signal')g.mine.tug(1);
          else if(key[0]==='-')g.release(key.slice(1));else g.press(key);
        }
        if(fights[room])this.duel();
        else if(room==='T12'){
          const hold=[.08,.23,.25][g.step];
          g.release('interact');g.release('recall');
          if(!g.cleared&&g.timer>hold&&g.player.x<g.task.x-12)g.press('right');
          else{
            g.release('right');
            if(!g.cleared&&g.canReach()&&!g.player.vx)g.press(g.step===2?'recall':'interact');
          }
        }else if(room==='R18'){
          const p=g.player,f=g.fight;
          if(g.activeEnemy){
            if(this.tick>33&&g.task.x-p.x>110)g.press('right');else g.release('right');
            if(f?.state==='wind'&&f.progress>.87&&f.style!==1)g.press('guard');
            else g.release('guard');
            if(f?.state==='wind'&&f.style===1&&f.progress>.72)g.press('jump');
            else if(p.vy>=0)g.release('jump');
            if(g.canReach()&&!p.attack&&p.counter>0)g.press('attack');
            else g.release('attack');
          }else if(g.timer>.6&&p.x<g.task.x-6)g.press('right');
          else if(g.held.right){
            g.release('right');g.press('interact');
          }else g.release('interact');
        }
        g.update(1/90);
        r.time=++this.tick/90;
        for(const e of g.drain())if(['strike','impact','guard','parry','stepLight'].includes(e.type))r.burst(e);
      }
      r.paint(g,t,null,false);
    }
    draw(dt){
      const id=this.id,g=this.g,r=this.stage,solo=!!clips[id];
      if(!this.playing && dt)return;
      if(actionSheets[id]){
        const a=actionSheets[id];
        if(this.playing)this.k=(this.k+dt*Number($('rate').value)/a.duration)%1;
        const phase=Math.min(.99999,this.k);
        r.scenery(g,phase*a.duration);
        const floor={R01:406,S01:536,S04:522,S05:410,S06:419,S07:510,S08:522,S10:524,S13:584,S14:449}[a.room]||g.area.y||522;
        const giant=id.startsWith('beast-')||id==='river-titan',deer=id.startsWith('deer-');
        const zoom=giant?Math.min(1,(floor-22)/Math.max(...a.frames.map(f=>f.h*a.scale))):
          id.startsWith('cart-')?1.12:id.startsWith('puppet-')?1.42:deer?1.24:a.room==='R18'?2.13:2.55;
        const index=Math.floor(phase*a.count);
        const leap=id.endsWith('-leap');
        const arc=Math.max(0,Math.min(1,(phase-.125)/(id==='qiliang-leap'?13/24:15/24)));
        const vault=id==='deer-vault';
        const flight=vault?Math.max(0,Math.min(1,(a.beats[index]*a.duration-.13)/.61)):0;
        const x=vault?521+342*flight:leap?566+148*arc:id==='azhao-dash'||id==='qiliang-slide'?499+282*(1-Math.pow(1-Math.min(1,phase/.72),1.65)):
          id==='azhao-pace'?570+140*Math.min(1,phase*2):id==='home-catch'?597:id==='burrow-strike'?760:640;
        const rise=vault?67*flight*flight*(3-2*flight)+356*flight*(1-flight):leap?98*Math.sin(Math.PI*arc):
          id==='wing-strike'?186-91*Math.sin(Math.PI*Math.max(0,(phase-.5)*2)):0;
        const ground=vault&&x>=645?x<683?495:x<719?475:457:floor;
        r.shadow(x,ground,giant?285*zoom:deer?83:108,id==='wing-strike'?.29:.67-.38*Math.max(0,Math.min(1,(rise+ground-floor)/99)));
        const face=a.stride&&$('flip').getAttribute('aria-pressed')==='true'?-1:1;
        if(id==='qiliang-push')r.sprite('chest',x+face*64*zoom,floor-21*zoom,66*zoom,42*zoom);
        r.motion(id,phase,x,floor-rise,face,zoom);
        if(a.stride&&$('footline').getAttribute('aria-pressed')==='true'){
          const f=a.frames[index],stride=a.stride/2,foot=face*zoom;
          r.line([[x-318,floor+1],[x+318,floor+1]],'#ffe9bb',1.5,.86);
          for(let n=-6;n<=6;n++){
            const u=x+(a.contact+stride*n-index*a.stride/a.count)*foot;
            if(Math.abs(x-u)<312)r.line([[u,floor+1],[u,floor+13]],'#ffe9bb',2,.85);
          }
          if(!f.lift)r.line([[x+f.heel*foot,floor+3],[x+f.toe*foot,floor+3]],'#86fff1',5);
        }
        $('scrub').value=Math.floor(1200*phase);
        $('count').textContent=`${index+1} / ${a.count}`;
        return;
      }
      if(this.playing)this.k=(this.k+dt*Number($('rate').value)/(solo?1.25:12))%1;
      const k=this.k;
      const t=k*(solo?1.25:12);
      $('scrub').value=Math.floor(k*1200);
      if(routes[id]||fights[id]){
        $('count').textContent=t.toFixed(2)+' s';
        return this.replay(t);
      }
      g.timer=g.roomTime=t;
      if(!solo){
        $('count').textContent=t.toFixed(1)+' s';
        if(id==='S03'){
          g.step=t<2?0:t<3?1:2;
          g.timer=g.step===2?t-3:t;
        }
        if(id==='S04'){
          const phase=t%6;
          g.step=phase<2.04?1:phase<4.44?2:3;
          g.timer=phase-(g.step===1?0:g.step===2?2.04:4.44);
          g.stopX=716;
        }
        if(id==='S05'){g.step=2;g.charge=g.duration*Math.sin(Math.PI*k)**6;}
        if(id==='S06'){g.step=5;g.timer=1.8*Math.sin(Math.PI*k)**4;}
        if(id==='S10'){
          g.roomTime=t%6;
          g.leapStart=2.4;
          g.step=g.roomTime<2.4?0:1;
          if(g.step===1)g.timer=g.roomTime-2.4;
        }
        if(id==='S11')g.step=t<5?1:2;
        if(id==='S12'){g.step=t<8?0:3;g.timer=t<8?t:t-8;}
        if(id==='S14'){g.step=2;g.timer=Math.sin(Math.PI*k)**2;}
        if(id==='S15'){
          g.step=t<2.5?0:t<5?3:t<8.5?6:7;
          g.charge=g.duration*Math.max(0,Math.min(1,(t-(g.step===3?2.5:5))/1.75));
          g.player.x=600+430*Math.sin(t*1.03);
        }
        if(id==='S16'){
          g.step=t<1.5?1:2;
          g.cleared=t>=2.65;
          g.timer=t-(g.cleared?2.65:g.step===2?1.5:0);
        }
        if(g.area.chapter!==2){
          if(id==='T07'){
            const gate=Math.min(2,Math.floor(t/4)),u=t%4;
            const target=g.area.tasks[gate*2].x;
            const distance=target-83*g.personScale;
            g.step=gate*2+(u>=2.56?1:0);
            g.timer=u;
            const previous=gate?g.area.tasks[gate*2-1].x:132;
            const moving=u<1||u>2.63&&u<3.86;
            const x=u<1?previous+(distance-previous)*u:distance+179*Math.max(0,Math.min(1,(u-2.63)/1.23));
            const cycle=160*g.personScale;
            Object.assign(g.az,{x,vx:moving?150:0,cycle,stride:(x-132)%cycle,span:.48,
              attack:u>=1.2&&u<1.68?1.68-u:u>=2.32&&u<2.8?2.8-u:0});
            g.marching=moving;g.escort=x;
          }
          if(g.area.home){
            const h=g.area.home;
            g.step=t<4?0:t<8?1:2;
            g.timer=g.step?t-4:t;
            g.az.x=g.area.start+Math.min(1,t/4)*(h.end-g.area.start);
            g.placeHome();
            g.home.furthest=g.stepsHome;
            g.tugGlow=Math.max(0,.26-Math.abs(t-1.6),.26-Math.abs(t-1.99));
          }
          if(id==='R06'||id==='R02'){g.step=Math.min(2,Math.floor(t/4));g.charge=g.duration*Math.min(1,t%4/3);}
          if(id==='R15'||id==='R13'||id==='R09'){g.step=Math.min(g.area.tasks.length-1,Math.floor(t/4));g.timer=t%4;g.releasedAt=[4,8];}
          if(id==='R20'){g.step=3;g.charge=g.duration*Math.min(1,t/9);}
          if(id==='T04'){g.step=Math.min(3,Math.floor(t/2.1));g.timer=t-g.step*2.1;g.releasedAt=[2.1,4.2,6.3];}
          g.restoreHook();
          r.paint(g,t,null,false);
          return;
        }
        r.scenery(g,t);
        if(id==='S03' && g.step===2)r.ledge(g);
        if(id==='S04')r.beast(g);
        if(id==='S01'){g.step=t<2?3:4;g.releasedAt[3]=2;}
        if(['S01','S10','S14'].includes(id))r.villagers(g);
        return;
      }
      r.scenery(g,t);
      const frame=Math.floor(k*12),hero=id.startsWith('M0'),deer=id.startsWith('M4');
      $('count').textContent=String(frame+1).padStart(2,'0')+' / 12';
      const floor={S03:560,S04:522,S05:425,S08:502,S10:524,S13:580,S14:449}[g.room];
      const x=id==='M12'?876-470*k:deer?386+453*k:640;
      const y=floor-((id==='M03'||id==='M42')?112*Math.sin(Math.PI*k):0);
      r.shadow(x,floor,hero?91:181);
      const h=r.motion(id,k,x,y,1,id==='M03'?2.13:hero?2.65:deer?2.1:id.startsWith('M3')?2.35:1.6,true);
      if(id.startsWith('M1')){
        r.flame(x+35,y-h+22,99,1,1.6);r.embers(x+36,y-h+23,121,t,34);
        if(id==='M12')r.embers(x+88,y,177,t,46,'#ffbf46',.86);
      }else if(id.startsWith('M2')){
        r.flare(x-170,y-h*.7,65);r.embers(x,y,113,t,37,'#ffc562',1);
      }else if(id.startsWith('M3')){
        r.flare(x-44,y-h*.77,62);
        for(let i=0;i<4;i++)r.ring(x,y-115+i*18,217,53,'#ffd374',.67,3,i+t*4,i+t*4+3.8);
      }else if(id==='M01' && frame>=8 || id==='M02' && frame<4){
        const u=id==='M01'?k*3-2:1-k*3;
        const a=x+139+u*253,b=y-159-u*58;
        r.line([[x+125,y-153],[a,b]],'#ffe6ac',3,.64);
        r.prop('lantern_on',a,b+37,74);r.flare(a,b,90);r.embers(a,b,66,t);
      }else{
        r.glow(x,y,145,'146,241,255',.4,.24);r.embers(x,y,110,t,32,'#caffff');
      }
    }
  }
  window.MountainGallery=Gallery;
})();
