(function(root){
  'use strict';
  const node = typeof module === 'object';
  const C = node ? require('./core.js') : root.YuCore;
  const rooms = node ? require('./story.js') : root.MountainRooms;
  const Mine = node ? require('./mine.js') : root.MountainMine;
  const Encounter = node ? require('./encounter.js') : root.YuEncounter;
  const Patrol = node ? require('./patrol.js') : root.YuPatrol;
  const Night = node ? require('./night.js') : root.YuNight;
  const ids = Object.keys(rooms);
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const keys = {A:'left',D:'right',S:'down',W:'up',E:'interact',J:'attack',Q:'recall'};
  const near = (p,q) => Math.hypot(p.x-q.x,p.y-q.y);
  const enemies = {S01:[2,3],S03:[2],S05:[0],S06:[2],S10:[1],S13:[2]};
  // Standing height on each painting's walkable plane (1280 x 720).
  // Return visits share the original plane. Lifts and jumps do not change depth.
  const standing={
    quay:146,teahouse:184,rainwalk:174,arches:154,grainstreet:176,forge:178,rear:167,
    vault:151,sunkenstreet:168,waterchamber:157,bridgebelly:146,altar:154,ringaltar:158,
    lowlane:162,school:171,bell:151,choicealtar:155,shipyard:154,reedbank:137,grainpier:139,
    sluice:145,dawnpier:145,
    S01:135,S02:131,S03:148,S04:147,S05:128,S06:129,S07:167,S08:137,
    S09:143,S10:123,S11:172,S12:181,S13:158,S14:132,S15:141,S16:156,
    shop:174,terraces:141,canal:151,pass:152,beacons:150,collector:129,spindle:129,daybreak:148,
    'round-spring':131,'round-summer':145,'round-autumn':172,'round-winter':148
  };
  const oldTown={ferry:'R01',town:'R04',courtyard:'R06',channel:'R07',altar:'R12',grain:'R19',sluice:'R20',ending:'R21',
    teahouse:'R02',bridge:'R03',workshop:'R05',lowstreet:'R13',bellroof:'R15',reedbank:'R18',lockhouse:'R09'};

  class Chapter extends C.Game {
    static migrate(data){
      if(data.version===21)data=Mine.migrate(data);
      if(data.version===31&&data.record&&/^F0[1-5]$/.test(data.room)&&!data.patrol){
        const room=data.room==='F04'?'F06':data.room;
        const step=data.step===1?rooms[room].tasks.length-1:0;
        const repairs=data.record?.repairs|0;
        const work={F06:repairs&8?2:0};
        const visited=Array.isArray(data.visited)?data.visited.map(id=>id==='F04'?'F06':id):[];
        return {...data,room,step,visited,record:{...data.record,repairs:repairs&23},
          cleared:false,patrol:{work,firstRound:false}};
      }
      if(data.version===31&&data.room==='S04'&&data.step===6&&!data.kiln)return {...data,step:9};
      if(data.version===31&&data.room==='T10'&&data.step===1&&!data.home)return {...data,step:2,home:{furthest:5}};
      if(data.version!==3)return data;
      if(!Object.hasOwn(oldTown,data.room))throw Error('未知的河镇地点');
      const f=data.flags||{},room=f.chapter_finished?'S01':oldTown[data.room];
      const visited=Array.isArray(data.visitedRooms)?data.visitedRooms.filter(id=>Object.hasOwn(oldTown,id)).map(id=>oldTown[id]):[];
      return {version:31,room,step:0,visited,record:{grain:f.grain_moved?'safe':data.plan,kite:!!f.kite_returned},
        seconds:data.seconds,failures:data.deaths};
    }
    constructor(saved){
      super();
      this.events=[];
      this.visitedRooms=[];
      this.teams=[];
      this.cleared=false;
      this.assist=false;
      this.mode=1;
      this.hints={};
      this.dialogue=[];
      this.journeyId=Number.isSafeInteger(saved?.journeyId)?saved.journeyId:Date.now();
      this.record={grain:null,kite:false,aid:null,defense:0,incense:12,repairs:0};
      this.crossed=false;
      this.puzzles={};
      if(saved)saved=Chapter.migrate(saved);
      this.patrol=new Patrol(saved);
      this.mine=new Mine.Mine(this,saved?.mine);
      if(saved?.version===31 && Object.hasOwn(rooms,saved.room)){
        const history=(a,valid)=>Array.isArray(a)?[...new Set(a.filter(id=>valid.includes(id)))]:[];
        this.teams=history(saved.teams,['S05','S06']);
        this.visitedRooms=history(saved.visited,ids);
        this.assist=!!saved.assist;
        this.mode=[0,1,2,3].includes(saved.mode)?saved.mode:1;
        if(Array.isArray(saved.dialogue))this.dialogue=saved.dialogue.filter(line=>typeof line==='string'&&line.length<320).slice(-360);
        this.hints=Object.fromEntries(Object.entries(saved.hints||{}).filter(([k,v])=>/^(?:[RSTF]\d\d|R02W):\d+:\d+$/.test(k)&&[1,2,3].includes(v)));
        const r=saved.record||{};
        this.record.grain=['safe','fast'].includes(r.grain)?r.grain:null;
        this.record.kite=r.kite===true;
        this.record.aid=['boat','light'].includes(r.aid)?r.aid:null;
        if(['street','yard'].includes(r.eaves))this.record.eaves=r.eaves;
        this.record.defense=(r.defense|0)&31;
        this.record.incense=Number.isFinite(r.incense)?clamp(r.incense,0,12):12;
        this.record.repairs=(r.repairs|0)&31;
        if(saved.puzzles&&typeof saved.puzzles==='object')this.puzzles=saved.puzzles;
        this.cleared=!!saved.cleared&&['T12','F05'].includes(saved.room)&&saved.step===rooms[saved.room].tasks.length-1;
        this.crossed=(saved.crossed===true&&['R21','S16'].includes(saved.room)&&saved.step===rooms[saved.room].tasks.length-1)||(saved.room==='S16'&&!!saved.cleared);
        this.seconds=Number(saved.seconds)||0;
        this.failures=Number(saved.failures)||0;
        this.night=new Night(this,saved);
        this.loadRoom(saved.room,clamp(Math.floor(saved.step)||0,0,rooms[saved.room].tasks.length-1),saved);
      } else {
        this.night=new Night(this);
        this.loadRoom('R01');
      }
    }
    get area(){return rooms[this.room];}
    scaleAt(x){
      const h=standing[this.area.art];
      if(this.room!=='T03')return h/129;
      const k=clamp((x-804)/189,0,1);
      return (101+(h-101)*k*k*(3-2*k))/129;
    }
    get personScale(){return this.scaleAt(this.player.x);}
    get onRoute(){return !!this.area.slope&&(this.room!=='R01'||this.step>0);}
    routeY(x){
      const [a,top,b,bottom]=this.area.slope;
      return top+(bottom-top)*clamp((x-a)/(b-a),0,1);
    }
    floorY(x){
      const [a,,b]=this.area.slope;
      return this.routeY(x)+(this.area.art==='quay'?this.heave*clamp((x-a)/(b-a),0,1):0);
    }
    feetY(p){
      return p.onGround&&this.area.slope?this.floorY(p.x):p.y;
    }
    get deckLimits(){
      const [lo,hi]=this.area.bounds;
      return [this.room==='R01'&&!this.step?this.area.slope[2]+21:lo,hi-72*this.personScale];
    }
    handPoint(){
      const p=this.az,z=this.scaleAt(p.x);
      return {x:p.x+18*p.face*z,y:p.y-65*z};
    }
    lampPoint(){return this.lamp||!this.follower?super.lampPoint():this.handPoint();}
    get task(){
      const t=this.area.tasks[this.step];
      if(this.area.chapter===4&&this.step===this.area.tasks.length-1&&
        (this.area.next&&this.visitedRooms.includes(this.area.next)||this.room==='F05'&&this.patrol.firstRound))
        return {...t,label:'查阅值守簿',hint:'从值守簿安排下一程。'};
      if(this.fight&&this.fight.step===this.step&&this.fight.room===this.room)return this.fight.target;
      return this.inMine?this.mine.task(t):t;
    }
    get inMine(){return ['S07','S08','S09'].includes(this.room);}
    get az(){return this.qi?this.follower:this.player;}
    get qiBody(){return this.qi?this.player:this.follower;}
    get pace(){return [1.38,1,.89,.8][this.mode]*(this.assist?1.5:1);}
    get name(){return this.inMine?this.mine.sightName:this.area.name;}
    get hintKey(){return `${this.room}:${this.step}:${+this.qi}`;}
    get role(){return this.task?.role||this.area.role;}
    get solo(){return !!this.role&&this.room!=='T10'||this.area.chapter===4&&!!this.patrol.other;}
    get relay(){return this.room==='T09'&&this.step<6;}
    get stepsHome(){
      const {home,start}=this.area;
      return home?clamp(Math.floor((this.az.x-start+.001)/home.pace),0,home.count):0;
    }
    get embrace(){
      const h=this.area.home;
      return !h||!this.step?0:this.step>1?1:clamp((this.timer-h.approach)/h.catch,0,1);
    }
    get heave(){return this.lowMotion?0:3.1*Math.sin(this.roomTime*2.16)+1.3*Math.sin(this.roomTime*3.49);}
    get board(){
      const k=this.step===0?this.progress:1,u=this.step===1?this.progress:this.step>1?1:0;
      return {x:444+75*u,y:589-k*90,w:202,h:16,oneWay:true};
    }
    get supplies(){
      return [6+(this.teams.length===2?1:0),10+(this.record.kite?1:0),8];
    }
    get foePower(){
      if(!this.activeEnemy)return 0;
      const power={river:4,tide:5,lock:4,tower:6}[this.task.foe]||(['S10','S13'].includes(this.room)?4:3);
      return [Math.max(1,power-2),power,power+1,power+2][this.mode];
    }
    get heavy(){return ['tower','tide'].includes(this.task.foe);}
    get canGuard(){
      const p=this.player;
      if(!this.held.guard||this.qi||p.dodge||p.recoil)return false;
      if(!this.activeEnemy||this.assist||this.mode===0)return true;
      return p.attack<=.12&&(this.task.x-p.x)*p.face>=-12;
    }
    get openGuard(){return !this.heavy||this.foeStun>0||this.fight?.state==='rest';}
    get attacking(){return this.fight?.state==='hit'&&!this.foeStun;}
    get strikeStyle(){return this.fight?.style??(Math.floor(this.timer/this.phase)+this.step)%3;}
    fightTick(dt){
      if(!this.fight)this.fight=new Encounter(this);
      this.fight.tick(this,dt);
      this.fight.flight();
    }
    settleRole(){
      if(this.role)this.switchTo(this.role==='qi',true);
      if(this.boss&&this.step>=6){
        this.switchTo(this.step===7,true);
        if(this.step===8)Object.assign(this.qiBody,{x:415,y:522,face:1,vx:0,vy:0,onGround:true,air:false});
      }
      if(this.area.home)this.placeHome();
    }
    switchTo(qi=!this.qi,force=false){
      if(qi===this.qi)return;
      if(!force&&(this.role||![2,4].includes(this.area.chapter)))return this.note('先把手里这一程走完。');
      if(!force){
        if(this.room==='S08'&&this.step===12)return this.mine.discover('inside');
        if(this.down||this.working||this.mine.pending||this.mine.release||this.mine.echo||this.flight||this.hitDelay||!this.player.onGround||this.player.climbing)
          return this.note('先站稳，等手里的动作完成。');
        if(this.room==='S08'&&this.step===1)return this.note('先落到有护栏的地方。');
        if(this.boss&&[7,8].includes(this.step))return this.note('七两守住导槽，阿照去敲主箍。');
        if(!this.inMine&&(this.seat||this.waiting||this.stunned||this.lamp))return this.note('手里的灯还在承重。');
        if(this.area.chapter===4&&this.patrol.other)return this.patrol.swap(this);
      }
      this.clearInput();this.jumpBuffer=0;this.motion=null;this.coyote=.11;
      this.endCombo();
      this.command='follow';this.post=null;
      this.qi=qi;
      [this.player,this.follower]=[this.follower,this.player];
      this.follower.trail=[];this.follower.holdX=null;this.follower.vx=0;this.player.vx=0;
      this.az.paceChange=null;this.qiBody.prepare=0;
      this.player.air=false;this.focusTime=.26;
      if(!force){this.sound('ui_confirm',.13);this.save();}
    }
    get activeEnemy(){return !!this.task?.foe||enemies[this.room]?.includes(this.step);}
    get boss(){return this.room==='S04';}
    get waiting(){return this.boss && this.task?.key==='Q';}
    get stunned(){return this.boss && [2,5].includes(this.step);}
    get kilnOpen(){return this.step===8&&this.timer/this.pace%5.2>=2.6;}
    get kilnStrike(){
      if(!this.boss||this.step===9||this.stunned)return null;
      // Each cue defines the warning and damage rectangle together in scene coordinates.
      const s=this.step,t=this.timer/this.pace;
      const cue=(name,k,x,y,w,h,guard=true)=>({name,k,x,y,w,h,guard});
      if(s===8){
        const phase=t%5.2,n=Math.floor(phase/.84);
        if(n>2)return null;
        return cue(['绷链 · 上','绷链 · 中','绷链 · 下'][n],(phase% .84)/.68,522,[323,401,493][n],432,22,n!==2);
      }
      if(s===1||s===4){
        if(this.elapsed<0)return cue(s===1?'负窑冲锋':'回撞',this.timer/this.windup,475,426,413,96,false);
        return cue(s===1?'负窑冲锋':'回撞',1.05,this.oxX-114,426,173,96,false);
      }
      if(s===6||s===7)return cue('滚火砖',t%2.7,856-Math.max(0,t%2.7-1)*317,477,57,45);
      const u=t%6;
      if(s===0){
        if(u<2)return cue('裂地重踏',u,326,497,628,25,false);
        if(u<4)return cue('岩甲横扫',u-2,388,452,521,49);
        return cue('飞瓦',u-4,193,353,234,169);
      }
      if(u<2)return cue('窑火喷涌',u,417,365,514,157,true);
      if(u<4.4){
        const times=[2,2.6,3.77,4.4],i=times.findIndex(z=>z>u)-1;
        return cue('连续震踏',(u-times[i])/(times[i+1]-times[i])*1.32,347,490,592,32,false);
      }
      return cue('滚火砖',(u-4.4)*1.62,903-Math.max(0,u-5.02)*545,477,57,45);
    }
    kilnTick(){
      const a=this.kilnStrike,p=this.player;
      if(!a)return;
      const rolling=a.name==='滚火砖';
      if(a.k<1||!rolling&&a.k>=1.2){this.kilnHit=false;return;}
      if(this.kilnHit)return;
      if(!this.mine.data.seen.includes(a.name))this.mine.data.seen.push(a.name);
      const z=this.personScale;
      if(p.x+15*z<a.x||p.x-15*z>a.x+a.w||p.y<=a.y||p.y-86*z>=a.y+a.h)return;
      this.kilnHit=true;
      if(p.attack&&['飞瓦','滚火砖'].includes(a.name)){
        this.emit('strike',{x:p.x,y:p.y-42*z});this.sound('staff_hit',.16);
      }else this.hurt(this.mode>=2?2:1,a.guard);
    }
    get windup(){return 1.2*this.pace;}
    get elapsed(){return this.timer-this.windup;}
    get ready(){return this.waiting&&this.elapsed>=.52 && this.elapsed<=.52+.61*this.pace;}
    get oxX(){
      if(this.stunned) return 735+(this.stopX-735)*Math.exp(-this.timer*10);
      if(!this.waiting) return this.step===9?935+Math.max(0,this.timer-1.35)*138:this.step>=6?865:1014;
      return 1014-355*clamp(this.elapsed,0,.92);
    }
    get duration(){return this.relay?(this.teams.length===2?.54:this.record.defense&16?.73:1.05):this.area.board?1.12:this.room==='S05'?1.05:this.room==='S06'?1.15:.68;}
    get progress(){return clamp(this.charge/this.duration,0,1);}
    get cageY(){return 397+22*(this.step>1?1:this.progress)+(this.step===5?207*clamp(this.timer/1.8,0,1):0);}
    // The collision surface and the painted ledge share the same rising edge.
    get ledgeY(){
      const k=this.boss?clamp(this.timer/.22,0,1):this.step===2?clamp(this.timer/.38,0,1):1;
      return (this.boss?522:555)-80*k*k*(3-2*k);
    }
    get seat(){
      if(this.mine?.seat) return {x:772,y:522};
      if(this.room==='S09' && this.step<=10) return {x:638,y:502};
      if(this.room==='S15' && [3,4,6,7].includes(this.step)) return {x:this.step<5?532:717,y:519};
      return null;
    }
    get phase(){return 2.5*this.pace;}
    get dangerTime(){
      const f=this.fight;
      if(!f)return this.timer%this.phase/this.pace;
      return f.state==='rest'?1.23+f.clock:f.progress*1.05;
    }
    get rumble(){return this.room==='S15' && this.step<2;}
    get onCart(){return this.room==='S08' && this.step===0;}
    snapshot(){
      const person=p=>({x:this.area.home?p.x:Math.round(p.x),y:Math.round(p.y),face:p.face,hp:p.hp,ground:p.onGround});
      return {version:31,kiln:3,journeyId:this.journeyId,room:this.room,step:this.step,teams:this.teams.slice(),visited:this.visitedRooms.slice(),
        record:{...this.record},dialogue:this.dialogue.slice(),crossed:this.crossed,puzzles:structuredClone(this.puzzles),
        patrol:this.area.chapter===4?structuredClone(this.patrol):undefined,
        night:this.night.snapshot(),beforeWatch:this.night.origin,
        escort:this.room==='T07'?this.escort:undefined,
        home:this.area.home?{...this.home,clock:this.timer}:undefined,
        qi:this.qi,heroes:[person(this.az),person(this.qiBody)],mode:this.mode,hints:{...this.hints},
        mine:structuredClone(this.mine.data),rescued:this.rescued,
        assist:this.assist,cleared:this.cleared,seconds:this.seconds,failures:this.failures||0};
    }
    loadRoom(id,step=0,saved){
      if(!saved){this.cleared=false;this.crossed=false;}
      super.enter(id,false);
      this.step=step;
      if(this.area.chapter===4)this.patrol.work[id]=step;
      this.dropTime=0;
      this.timer=0;
      this.flash=0;
      this.strain=0;
      this.rebuild();
      this.rescued=!!saved?.rescued;
      if(saved){
        for(const [i,p] of [this.az,this.qiBody].entries()){
          const pos=saved.heroes?.[i];
          if(!pos)continue;
          p.hp=clamp(Math.trunc(pos.hp)||4,1,4);
          if(!pos.ground||this.mine.apart||this.mine.seat)continue;
          const x=clamp(pos.x,...(this.area.bounds||[20,1260]));
          let y=this.area.windowExit&&pos.y===396?this.area.sill:pos.y;
          const floors=this.solids();
          if(this.area.slope||id==='R18'||this.area.handover)y=floors.find(f=>x>=f.x&&x<f.x+f.w)?.y;
          if(floors.some(f=>Math.abs(f.y-y)<=.5&&x>=f.x-10&&x<=f.x+f.w+10)){
            p.x=x;p.y=y;p.face=pos.face===-1?-1:1;
          }
        }
        if(saved.qi&&[2,4].includes(this.area.chapter))this.switchTo(true,true);
        if(this.area.art==='quay'){
          const p=this.player,f=this.follower;
          p.x=clamp(p.x,...this.deckLimits);
          f.x=clamp(f.x,p.x+72*this.personScale,this.area.bounds[1]);
          for(const body of [p,f])body.y=this.solids().find(a=>body.x>=a.x&&body.x<a.x+a.w).y;
        }
      }
      if(this.area.home){
        const h=saved?.home;
        this.home.furthest=clamp(h?.furthest|0,0,this.area.home.count);
        this.home.delay=clamp(Number(h?.delay)||0,0,.39);
        this.timer=clamp(Number(h?.clock)||0,0,30);
        if(h)this.roomTime=Math.max(1.12,this.timer);
      }
      if(id==='T07')this.escort=clamp(Number(saved?.escort)||this.player.x,this.area.start||132,1250);
      if(this.area.handover&&this.cleared)this.placeShift();
      if(id==='T09')this.record.incense=Night.remaining(step);
      this.night.arrive(this,saved);
      this.settleRole();
      if(id==='R02'&&step===3&&!saved){
        Object.assign(this.az,{x:611,y:this.area.sill,onGround:true});
        Object.assign(this.qiBody,{x:611-72*this.personScale,y:this.area.sill,onGround:true});
      }
      this.emit('room');
      this.save();
      if(this.night.pending(id))this.emit('duty');
    }
    rebuild(){
      this.fight=null;
      this.qi=false;
      this.hitDelay=0;
      this.focusTime=0;
      this.down=0;
      this.command='follow';
      this.post=null;
      this.approach=false;
      this.releasedAt=[];
      this.defeated=null;
      this.lamp=null;
      this.flight=null;
      this.motion=null;
      this.inAirStep=false;
      this.stopX=735;
      this.roomTime=0;
      this.mine.turned=false;
      this.leapStart=this.room==='S10'&&this.step?-2.41:0;
      this.timer=0;
      this.foeStun=0;
      this.escort=this.player.x;
      this.marching=false;
      this.foeHits=0;
      this.kilnHit=false;
      this.charge=0;
      this.home={furthest:0,delay:0};
      this.singleStep=0;
      this.tugGlow=0;
      if(this.room==='S06' && this.step>=5) Object.assign(this.player,{x:898,y:450});
      if(this.room==='S13' && this.step===4) Object.assign(this.player,{x:855,y:258});
      if(this.stunned) Object.assign(this.player,{x:320,y:522});
      const face=this.player.face=this.area.spawn[0]>960?-1:1;
      this.follower={...this.player,x:clamp(this.player.x-72*this.personScale*face,25,1255),trail:[]};
      if(this.area.art==='quay')this.follower.x=this.player.x+72*this.personScale;
      this.mine.place();
      this.settleRole();
      this.restoreHook();
      if(this.waiting || (this.room==='S03' && this.step===1) || (this.room==='S06' && this.step===4)){
        this.lamp={x:this.area.posts[0],y:this.boss?522:this.room==='S03'?555:450};
      }
    }
    restoreHook(){
      this.carryGrain=this.room==='R19'&&this.step===2;
      if(!this.area.hook)return;
      const active=this.task.key==='Q'||this.room==='R10'&&this.step>=3||['R19','R20'].includes(this.room)&&this.step>0;
      this.lamp=active?{x:this.area.hook,y:this.area.y}:null;
    }
    reset(message='回到了固定台，已扣紧的闩仍在。'){
      if(!this.area) return;
      if(this.area.home){
        this.clearInput();this.singleStep=0;this.az.vx=0;
        this.placeHome();this.save();return;
      }
      const hp=this.player.hp;
      const qi=this.qi;
      const old=this.step;
      this.failures=(this.failures||0)+1;
      if(this.stunned || this.waiting) this.step=this.step<3?0:3;
      if(this.room==='S03' && this.step===1) this.step=0;
      const step=this.step;
      super.enter(this.room,false);
      this.step=step;
      this.dropTime=0;
      this.strain=0;
      this.rebuild();
      if(qi&&!this.role)this.switchTo(true,true);
      this.emit('toast',{text:hp<=0?'灯芯重新亮起。':old!==step?'回到本轮挂灯前。':message});
      this.save();
    }
    solids(){
      const platforms=this.mine?.platforms();
      if(platforms)return platforms;
      const floors=super.solids();
      if(this.area.windowExit&&this.step<2)floors.pop();
      if(this.room==='R01'&&!this.step)return [floors[1]];
      if(this.area.board&&(this.step||this.progress>.34))floors.push(this.board);
      if(this.room==='S03' && this.step>=2) floors.push({x:612,y:this.ledgeY,w:295,h:18,oneWay:true});
      if(this.room==='S06'){
        floors.push({x:501,y:this.cageY,w:227,h:19,oneWay:true});
        if(this.step===5) floors.push({x:501,y:419,w:227,h:19,oneWay:true});
      }
      if(this.stunned||this.boss&&this.step===8) floors.push({x:485,y:this.ledgeY,w:239,h:22,oneWay:true});
      return floors;
    }
    move(dt){
      const p=this.player;
      const grounded=p.onGround&&p.vy>=0&&!this.dropTime;
      // A short step up onto the abutment must precede one-way floor collision.
      if(grounded){
        const x=p.x+p.vx*dt;
        for(const f of this.solids()){
          if(x>=f.x && x<f.x+f.w && p.y>f.y && p.y-f.y<=24)p.y=f.y;
        }
      }
      super.move(dt);
      if(this.area.bounds)p.x=clamp(p.x,...(this.area.art==='quay'?this.deckLimits:this.area.bounds));
      // A wide collision box spans several treads. Keep the support under
      // the centre of the feet on descent, without catching a jump in flight.
      if(this.onRoute&&(grounded||p.onGround)){
        const step=this.area.platforms.find(a=>p.x>=a.x&&p.x<a.x+a.w);
        if(step){p.y=step.y;p.onGround=true;p.vy=0;}
      }
      if(this.room==='T07'&&this.activeEnemy)p.x=Math.min(p.x,this.task.x-78*this.personScale);
      if(this.mine.bridge){
        p.x=this.qi?clamp(p.x,25,this.step<=2?229:527):clamp(p.x,689,1230);
        if(this.step===4&&this.mine.data.rig&&this.qi)p.x=483;
      }
      if(this.mine.seat&&this.qi)Object.assign(p,{x:772,y:522,vy:0,vx:0,onGround:true});
    }
    block(a,b){
      const obs=(this.area.walls||[]).map(([x,y,w,h])=>({x,y,w,h}));
      for(const f of this.solids()) if(f.y < this.player.y-35) obs.push({...f,h:16});
      return obs.some(w=>C.rayBlocked(a,b,w));
    }
    aim(point,auto){
      const a=this.lampPoint(),t=this.task;
      let b=point;
      if(auto && (this.activeEnemy || this.stunned || this.rumble)) b=this.fight?.focus||{x:t.x,y:t.y-54};
      if(auto && t.key==='E' && this.area.posts?.includes(t.x)) b={x:t.x,y:t.y-145};
      const len=near(a,b)||1;
      let scale=Math.min(1,372/len);
      let end={x:clamp(a.x+(b.x-a.x)*scale,16,1264),y:clamp(a.y+(b.y-a.y)*scale,30,Math.max(a.y,this.player.y-18))};
      const blocked=this.block(a,end);
      if(blocked){
        let low=0,high=1;
        for(let i=0;i<12;i++){
          const k=(high+low)/2;
          if(this.block(a,{x:a.x+(end.x-a.x)*k,y:a.y+(end.y-a.y)*k})) high=k;
          else low=k;
        }
        end={x:a.x+(end.x-a.x)*low,y:a.y+(end.y-a.y)*low};
      }
      return {...end,blocked};
    }
    cast(point,auto){
      if(this.working||this.knocking)return;
      if(this.area.handover)return this.task.key==='Q'?this.act('Q'):this.note(this.task.hint);
      if(this.area.hook||this.role)return this.task.key==='Q'?this.act('Q'):this.note(this.task.hint);
      if(this.qi||this.mine.apart||this.mine.seat)return this.note('灯杆在阿照手里。');
      if(this.waiting) return this.act('Q');
      if(this.lamp && !this.flight) return this.recallFree();
      if(this.flight || this.lamp) return;
      this.endCombo();
      const to=this.aim(point,auto),from=this.lampPoint();
      if(near(from,to)<10) return this.note('帘子挡住了灯路。');
      this.player.face=to.x>=this.player.x?1:-1;
      this.perform('M01',.50);
      this.flight={from,to,time:0,duration:Math.max(.21,near(from,to)/800),delay:.27};
      this.lamp={x:from.x,y:from.y+145,free:true};
      this.sound('lantern_ignite');
    }
    recallFree(){
      if(!this.lamp?.free || this.flight?.back) return;
      const from=super.lampPoint();
      this.player.face=from.x>=this.player.x?1:-1;
      this.perform('M02',.59);
      this.flight={from,time:0,duration:.34,back:true};
    }
    perform(id,duration){
      this.motion={id,duration,time:0,face:this.player.face};
    }
    fly(dt){
      const f=this.flight;
      if(!this.lamp?.free) return;
      const p=this.player;
      if(!f){
        if(near(p,super.lampPoint())>450) this.recallFree();
        return;
      }
      if(f.delay>0 && this.motion?.id==='M01'){
        f.delay-=dt;
        f.from.x=this.lamp.x=p.x+this.motion.face*34*this.personScale;
        f.from.y=p.y-68*this.personScale;
        this.lamp.y=f.from.y+145;
        return;
      }
      const t=clamp((f.time+=dt)/f.duration,0,1);
      const to=f.back?this.handPoint():f.to;
      const pos={x:f.from.x+(to.x-f.from.x)*t,y:f.from.y+(to.y-f.from.y)*t-(f.back?Math.sin(t*Math.PI)*58:0)};
      const hit=this.block(super.lampPoint(),pos);
      if(hit && !f.back){this.flight=null;return;}
      if(hit && f.back){this.lamp=this.flight=null;this.note('灯光被挡住，手灯重新点亮。');return;}
      this.lamp.x=pos.x;
      this.lamp.y=pos.y+145;
      const target=this.task;
      if(this.activeEnemy && near(pos,this.fight?.focus||{x:target.x,y:target.y-53})<72){
        this.foeStun=this.heavy?.63:1.02;
        if(f.back && !f.hit){f.hit=true;this.hitFoe(true);}
      }
      if(t<1) return;
      this.flight=null;
      if(f.back){
        this.lamp=null;
        this.sound('lantern_hang');
        if(f.perfect){this.flash=.55;p.hp=Math.min(4,p.hp+1);this.note('接灯 · 灯芯复明');}
      }else if(target.key==='E' && this.area.posts?.includes(target.x) && near(pos,{x:target.x,y:target.y-145})<28){
        this.lamp={x:target.x,y:target.y};
        this.advance();
      }
    }
    note(text){this.emit('toast',{text});}
    sound(id,volume=.26){this.emit('sound',{id,volume});}
    endCombo(){
      this.player.chainTime=0;
      this.player.nextBlow=false;
    }
    swing(){
      const p=this.player,t=this.task;
      const combo=!this.lamp&&!this.role&&!this.inMine&&!this.boss&&(!t.gesture||this.activeEnemy);
      const n=p.stroke=combo&&p.chainTime>0?(p.stroke+1)%3:0;
      p.attack=p.span=[.48,.49,.61][n];
      p.chainTime=combo&&n<2?p.span+.23:0;
      p.nextBlow=false;p.wind=0;p.power=false;p.paceChange=null;
      this.hitDelay=this.role==='shen'?.24:[.17,.18,.205][n];
      this.sound('staff_swing',[.26,.29,.33][n]);
      if(Math.abs(t.x-p.x)<165*this.personScale)p.face=t.x>=p.x?1:-1;
    }
    hitFoe(returningLamp=false){
      if(!this.openGuard)return this.note('铜环正在收紧，等它回弹。');
      const p=this.player,power=!returningLamp&&(!!p.power||p.counter>0);
      this.sound('staff_hit',power?.38:.26);
      const point=this.fight?.focus||{x:this.task.x,y:this.task.y-54};
      const stroke=returningLamp?0:p.stroke;
      this.emit('strike',{...point,power,stroke,dir:p.face});
      this.foeHits+=power?2:1;
      if(!returningLamp)p.counter=0;
      if(this.foeHits>=this.foePower){
        if(this.fight&&!this.fight.fixed){
          const f=this.fight;
          if(f.kind==='tower'&&this.area.tasks[this.step+1]?.foe==='tower'){
            this.advance();
            this.fight=new Encounter(this);
            this.fight.releaseRing(f);
            return;
          }
          this.defeated={x:f.target.x,y:f.target.y,altitude:f.altitude,kind:f.kind,face:f.face,heavy:this.heavy,at:this.roomTime};
        }
        this.advance();
      }
      else if(!this.heavy&&this.fight?.state!=='wind'&&!this.attacking){
        const f=this.fight;
        if(f&&stroke===1)f.target.x=clamp(f.target.x+18*p.face,...f.bounds);
        this.foeStun=Math.max(this.foeStun,stroke===2?.32:.12);
      }
    }
    choice(which){
      const id=this.task.choice==='routeCheck'?'grain':this.task.choice;
      if(id&&({kite:['fly','leave'],grain:['safe','fast'],aid:['light','boat']})[id].includes(which)){
        this.record[id]=id==='kite'?which==='fly':which;
        return this.advance();
      }
      if(this.room==='S04' && this.step===9 && ['S05','S06'].includes(which)) return this.loadRoom(which);
      if(this.room==='S09' && this.step===14){
        if(which==='S10') return this.loadRoom(which);
        if(['S05','S06'].includes(which) && !this.teams.includes(which)) return this.loadRoom(which);
      }
    }
    advance(){
      this.endCombo();
      const lines=[...this.area.tasks[this.step].lines];
      const r=this.record;
      if(this.room==='T09')r.incense=Night.remaining(this.step+1);
      if(this.area.chapter===4&&this.step===this.area.tasks.length-1)return this.patrol.finish(this);
      if(this.room==='F01'&&this.step===2)lines.push(r.grain==='safe'?'禾婶|保下的低仓添了水尺。下次涨水，先在这里看。':'禾婶|进水的低仓改了卸货台。水能过，粮也能过。');
      if(this.room==='F08'&&!this.step)lines.push(r.kite?'阿绫|上回那只破了口，我又补上了。你看，它还认得风。':'阿绫|给你认认，这是我新扎的燕子。');
      if(this.room==='F09'&&this.step===3)this.sound('return_bell',.26);
      if(this.room==='R02'&&this.step===2)return this.loadRoom('R02W');
      if(this.room==='R02W'&&this.step===1)return this.loadRoom('R02',3);
      if(this.room==='T11'&&this.step===2)lines.push(r.aid==='boat'?'沈砚秋|最后一船也到岸了。十二人，一个都没落下。':'医婆|高街并院的十二个人，正一起吃早饭呢。');
      if(this.room==='T12'&&!this.step){
        if(r.grain==='safe')lines.push('禾婶|那晚保下的米，蒸了两块糕。还热着。');
        else lines.push('禾婶|补的粮过秤了，欠单两清。','周叔|早饭我备好了。七两，留一块米糕给老人家。');
      }
      if(this.room==='T03'&&!this.step){
        if(r.kite)lines.push('孩子|纸鸢挂到钟楼了。风一变，我就先报信。');
        if(r.grain)lines.push(r.grain==='safe'?'仓头|搬粮那一班人都来了。':'船工|夜航的船归你们调。');
        if(this.teams.length===2)lines.push('矿工|桥队井队六人报到！备用索轮装好了。');
      }
      if(this.task.choice==='aid')lines.push(r.aid==='boat'?'沈砚秋|船到了。我护送十二人过旗，接你们的船。':'沈砚秋|高街并院，共用一盏灯。我领十二人走亮路。');
      if(this.task.choice==='kite')lines.push(r.kite?'阿绫|给你看！旧河口往上折，过了中井才往下。':'茶婆|私塾里还留着一张拓片，去找沈先生。');
      if(this.room==='R05'&&!this.step)lines.push('陈墨|换了四遍芯，还是暗。水槽一开，旧芯也能点稳。','阿照|堵的地方就在仓脚下。');
      if(this.room==='R13'&&this.step===1&&r.kite)lines.unshift('阿绫|我认得你那盏灯！');
      if(this.room==='R21'&&!this.step)lines.push(r.grain==='safe'?'禾婶|二十七袋都在，给你们记下两块新米糕。':'禾婶|低仓泡了水。欠单我收着，明春一起补粮。');
      if(this.room==='R21'&&this.step===1)lines.unshift('阿照|旧渠通到渡口，钟楼报汛，陈墨接灯。'+(r.grain==='safe'?'禾婶的粮也上船了。':'粮台的损失，由我报给司灯院。'));
      if(this.task.choice==='grain')lines.push(r.grain==='safe'?'渡婆|再替你们压一阵水，赶快去搬。':'阿照|先开闸保镇。粮损写在我名下，来年补齐。');
      if(this.room==='S08'&&this.step===0){
        this.lamp=this.flight=null;
        this.switchTo(false,true);
        this.step=1;this.mine.place();this.timer=0;
        this.emit('talk',{lines});this.save();return;
      }
      if(this.room==='S08'&&this.step===1){
        Object.assign(this.az,{onGround:true,vy:0,vx:0});
      }
      if(this.room==='S08'&&this.step===3)this.mine.hitAt='';
      if(this.room==='S09'&&[1,3,7].includes(this.step))this.rescued=false;
      if(this.room==='S10' && this.step===0)this.leapStart=this.roomTime;
      this.releasedAt[this.step]=this.roomTime;
      this.timer=0;
      this.fight=null;
      this.foeStun=0;
      this.kilnHit=false;
      this.foeHits=0;
      this.charge=0;
      this.flash=.4;
      if(!this.area.home&&!this.area.handover)this.sound(this.room==='S16'&&this.step===2||this.room==='R15'&&!this.step?'return_bell':'lever_pull',.18);
      if(this.step+1<this.area.tasks.length){
        this.step++;this.restoreHook();this.settleRole();
        if(this.area.chapter===4)this.patrol.progress(this);
      }
      else if(this.room==='S04' || (this.room==='S09' && this.teams.length<2)){
        this.emit('choice');
      }else if(this.room==='S16'||this.room==='R21'){
        this.crossed=true;this.save();
        this.emit('talk',{lines});return;
      }else if(this.room==='T12'){
        this.cleared=true;
        // Seal the full closing exchange in the read-only early shift.
        const snapshot=this.snapshot();
        snapshot.dialogue=snapshot.dialogue.concat(lines).slice(-360);
        this.emit('save',{snapshot});
        this.emit('end',{lines});
        return;
      }else{
        let to=this.area.next||ids[ids.indexOf(this.room)+1];
        if(this.room==='R18'&&r.grain!=='safe')to='R20';
        if(['S05','S06'].includes(this.room)){
          if(!this.teams.includes(this.room)) this.teams.push(this.room);
          to=this.teams.length===2?'S09':'S07';
        }
        const step=to==='S09' && this.teams.length===2?14:0;
        if(lines.length)this.emit('talk',{lines,to,step});
        else this.loadRoom(to,step);
        return;
      }
      if(lines.length) this.emit('talk',{lines});
      this.save();
    }
    canReach(t=this.task){
      let dx= Math.abs(this.player.x-t.x),dy=Math.abs(this.player.y-t.y);
      if(t.need&&this.qi!==(t.need==='qi'))return false;
      if(t.measure&&this.solo)return false;
      if(this.area.home)return this.player.onGround&&this.stepsHome===this.area.home.count&&this.step!==1;
      if(t.gesture==='knock')return dx<137&&this.player.onGround&&this.follower.onGround&&!this.flight&&!this.lamp;
      if(t.gesture)return dx<72&&this.player.onGround&&dy<20;
      if(this.area.chapter!==2&&t.key!=='J')return dx<70&&dy<45&&this.player.onGround;
      if(this.waiting) return dx<=60 && this.player.x<374 && dy<57;
      if(this.room==='S03' && this.step===1) return this.player.x<374 && dx<95 && dy<57;
      if(this.fight?.kind==='wing'&&t===this.task){
        return dx<120*this.personScale&&Math.abs(this.player.y-65*this.personScale-this.fight.altitude)<83*this.personScale;
      }
      if(this.room==='S03' && this.step===2) return dx<120*this.personScale && dy<60;
      if(this.boss&&[5,8].includes(this.step)) return dx<108*this.personScale && this.player.y<=466;
      if(this.room==='S13' && this.step===3) return dx<38 && this.player.y<=595;
      if(this.room==='S08'&&this.step===8)return dx<68&&dy<46;
      if(this.mine.apart)return dx<70&&dy<58&&this.player.onGround;
      if(t.key==='J') return dx<=123*this.personScale && dy<=96*this.personScale;
      return dx<=(t.key==='Q'?150:81) && dy<78;
    }
    retryBoss(){
      this.step=this.step<3?0:3;
      this.rebuild();
      this.note('再挂灯试一次。前蹄过白线后，在帘后收灯。');
      this.save();
    }
    act(key){
      const t=this.task;
      if(this.area.home){
        if(this.step===1)return;
        if(!this.step&&this.stepsHome<this.area.home.count){
          if(key==='E')this.singleStep=this.area.start+(this.stepsHome+1)*this.area.home.pace;
          return;
        }
      }
      if(this.down){
        if(key==='E'&&near(this.player,this.follower)<105){
          this.down=0;this.follower.hp=2;this.follower.invincible=1.5;this.rescued=true;this.save();this.note('扶稳了。');
        }
        return;
      }
      if(key==='Q' && this.flight?.back && this.flight.time>=(this.assist?0:.14)){
        this.flight.perfect=true;return;
      }
      if(key==='Q' && this.lamp?.free && !(this.seat && t.key==='Q' && this.canReach())) return this.recallFree();
      if(this.carryGrain&&key!=='E')return this.note('先把这袋米交给禾婶。');
      if(key==='J' && (this.player.attack>0||this.hitDelay||this.activeEnemy&&(this.player.recoil||this.player.dodge>.24))){
        const p=this.player;
        if(!this.hitDelay&&p.chainTime>0&&p.attack<=.23&&!p.recoil&&!p.dodge)p.nextBlow=true;
        return;
      }
      if(this.mine.echo)return;
      if(key==='J'&&!this.qi&&t.gesture==='knock'){
        if(this.lamp)return this.note('先把灯收回手里。');
        if(!this.canReach())return this.note('站稳，靠近第一块铜板。');
        this.approach=true;
        this.player.dodge=this.player.landing=this.jumpBuffer=0;
        this.player.paceChange=null;
        return;
      }
      if(key==='J'&&!this.qi)return this.swing();
      if(key==='impact')key='J';
      if(this.inMine&&this.mine.act(key))return;
      if(this.qi&&['J','Q'].includes(key)&&!this.inMine)return this.note('七两敲了敲账箱。该让阿照接手了。');
      if(key==='J'){
        this.player.face=t.x>=this.player.x?1:-1;
      }
      if(key!==t.key || !this.canReach()){
        if(t.need&&this.qi!==(t.need==='qi'))this.note(this.solo?'在值守簿里约同伴来会合。':`这一步交给${t.need==='qi'?'七两':'阿照'}。`);
        else if(t.measure&&this.solo)this.note('等两个人都回家，再量身高。');
        else if(key!=='J') this.note(t.hint);
        return;
      }
      if(t.measure)return this.emit('measure');
      if(t.gesture){
        this.approach=true;
        this.player.dodge=this.player.attack=this.hitDelay=this.jumpBuffer=0;
        return;
      }
      if(t.choice)return this.emit('choice');
      if(t.puzzle)return this.emit('puzzle',{id:t.puzzle});
      if(this.activeEnemy)return this.hitFoe();
      if(this.boss&&this.step===8&&!this.kilnOpen)return this.note('链子还绷着，第三声过后再敲。');
      if(this.waiting && !this.ready) return this.retryBoss();
      if(this.waiting) this.stopX=this.oxX;
      if(this.rumble && this.dangerTime<1.16) return this.note('等碎石落地，索扣才会露出来。');
      if(this.room==='S11' && this.step===1) return this.emit('puzzle',{id:'light'});
      if(this.room==='S12' && this.step===1) return this.emit('puzzle',{id:'overlay'});
      if(this.room==='S16' && this.step===1) return this.emit('puzzle',{id:'route'});
      if(key==='E' && (this.area.posts?.includes(t.x)||this.area.hook===t.x)){
        this.perform('hang',.48);
        this.flight=null;
        this.lamp={x:t.x,y:t.y};
        this.sound('lantern_hang');
      }
      if(key==='Q'){
        if(!this.area.home)this.perform(this.seat?'pull':'M02',.61);
        this.lamp=this.flight=null;
        this.sound('lantern_ignite',this.area.home?.11:.26);
      }
      if(key==='J'){this.sound('staff_hit');this.emit('strike',{x:t.x,y:t.y-54});}
      this.advance();
    }
    hurt(damage=1,guardable=true){
      const p=this.player;
      if(p.invincible>0||this.down)return;
      if(guardable&&this.canGuard){
        p.blockHit=.25;
        this.emit('guard',{x:p.x+p.face*44*this.personScale,y:p.y-64*this.personScale});this.sound('staff_hit',.12);return;
      }
      p.invincible=1.05;
      this.endCombo();
      p.recoil=.27;
      p.parry=p.counter=0;
      if(this.activeEnemy){
        p.attack=p.wind=this.hitDelay=0;
        p.power=false;
      }
      p.hp-=this.mode===0?1:damage;
      this.sound('staff_hit',.2);
      if(p.hp>0)return;
      if(this.area.chapter===2&&!this.mine.apart&&!this.seat&&(this.mode===0||!this.rescued&&this.mode<3)){
        this.switchTo(!this.qi,true);
        this.down=this.mode===0?Infinity:8;
        this.note('靠近同伴，扶稳再走。');
      }else this.emit('retry');
    }
    press(k){
      if((this.working||this.knocking)&&k!=='reset')return;
      if(this.room==='R01'&&!this.step&&['attack','guard','dodge','recall'].includes(k))return;
      if((this.area.home||this.area.handover||this.carryGrain)&&['dodge','attack','jump','guard'].includes(k))return;
      if(this.area.home&&['left','right'].includes(k))this.singleStep=0;
      if(k==='guard'&&!this.held.guard&&this.activeEnemy&&!this.qi){
        this.endCombo();
        const p=this.player;
        if(!p.parryDelay&&!p.dodge&&!p.attack&&!p.recoil){
          p.parry=[.22,.16,.14,.12][this.mode];p.parryDelay=.4;
        }
      }
      if(k==='dodge'){
        const p=this.player;
        if(!p.dodge&&!p.recoil&&!this.mine.release&&!this.down&&!(this.mine.seat&&this.qi)){
          this.endCombo();
          if(this.activeEnemy||!this.hitDelay)p.attack=p.wind=this.hitDelay=0;
          p.dodge=.4;p.invincible=Math.max(p.invincible,.16);
          p.paceChange=null;p.landing=0;
          p.dashDir=this.held.left?-1:this.held.right?1:p.face;
          this.sound('staff_swing',.12);
        }
        return;
      }
      if(k==='up'){this.held.up=true;return;}
      if(k==='jump' && !this.qi && !this.player.onGround && this.coyote<=0 && this.lamp?.free && !this.inAirStep){
        const p=this.player, l=super.lampPoint();
        if(near(p,l)<130 && !this.block(p,l)){
          this.inAirStep=true;
          this.perform('M03',.56);
          this.emit('stepLight',l);
          p.vy=-645;
          this.sound('lantern_ignite');
          this.flash=.35;
          return;
        }
      }
      super.press(k);
    }
    release(k){
      if(k==='guard')this.player.parry=0;
      if(k==='up')this.held.up=false;
      else super.release(k);
    }
    gait(p=this.az){
      if(p===this.qiBody){
        const slow=this.area.home||this.mine.pushing||(p===this.player?this.held.walk:Math.abs(p.vx)<(p.running?163:193));
        return slow?'qiliang-walk':'qiliang-run';
      }
      if(this.role==='shen')return 'shen-run';
      if(this.carryGrain)return 'azhao-grain';
      const slow=this.area.home||this.approach||(p===this.player?this.held.walk:Math.abs(p.vx)<150);
      if(this.lamp||this.room==='R01'&&!this.step||this.area.handover&&!this.cleared)return slow?'azhao-home':'azhao-free';
      return slow?'azhao-walk':'azhao-run';
    }
    paceTick(p,x,vx,dt){
      const dir=Number(!!this.held.right)-Number(!!this.held.left);
      if(this.qi||this.area.slope||this.held.guard||this.motion||p.attack||p.recoil||p.landing||
        p.dodge||this.charge||this.gait(p)!=='azhao-run'){
        p.paceChange=null;
        return;
      }
      if(dir){
        if(!vx&&p.vx*dir>0){
          // The short first push ends with the forward boot touching down
          // after 44 units. The next contact is a regular 80-unit step.
          const z=this.scaleAt(x);
          p.cycle=160*z;p.stride=36*z;
          p.paceChange={dir,x};
        }
        const start=p.paceChange;
        if(start&&(start.dir!==dir||p.vx*dir<=0||Math.abs(p.x-start.x)>=48*this.scaleAt(x)))p.paceChange=null;
      }else if(p.paceChange?.stop){
        if((p.paceChange.time+=dt)>=.28)p.paceChange=null;
      }else if(p.paceChange||Math.abs(vx)>72){
        // A tap can end before the back boot even lifts. Replant that boot
        // instead of jumping to the braking pose of a full-speed run.
        const advance=p.paceChange?Math.abs(x-p.paceChange.x)/this.personScale:Infinity;
        p.paceChange={dir:0,x,stop:true,time:advance<4?.246:advance<12?.206:advance<23?.134:advance<31?.095:0};
      }else p.paceChange=null;
    }
    stepOn(p,distance,controlled){
      if(distance<.01){
        p.vx=0;
        return;
      }
      const kind=this.gait(p);
      const base=kind==='qiliang-run'?120:kind==='qiliang-walk'?72:
        ['azhao-walk','azhao-home','azhao-grain'].includes(kind)?96:160;
      const stride=base*this.scaleAt(p.x);
      p.running=base===120||base===160;
      const start=(p.stride||0)/(p.cycle||stride);
      const next=start+distance/stride;
      p.stride=(next%1)*stride;p.cycle=stride;
      if(controlled&&Math.floor(next*2+1e-7)>Math.floor(start*2+1e-7)){
        const stone=['R03','R07','R09','R10','R20','S03','S04','T03','T10','T11'].includes(this.room);
        this.sound(stone?'footstep_stone':'footstep_wood',base===96?.085:.12);
      }
    }
    get knocking(){return this.room==='S07'&&this.step===1&&(this.hitDelay>0||this.mine.echo>0);}
    get working(){return this.approach||!!this.task.gesture&&this.motion?.id===this.task.gesture;}
    get shiftTime(){
      return this.cleared?this.area.handover.duration:this.motion?.id==='handover'?this.motion.time:0;
    }
    placeShift(){
      const {az,qi,take,give}=this.area.handover;
      const k=clamp((this.shiftTime-take)/(give-take),0,1);
      const start=this.task.x,z=this.personScale,dist=72*z;
      // Qi passes along the front boards while Azhao takes one full stride back.
      const azStep=(start-az)*k,qiStep=(qi-start+dist)*k;
      Object.assign(this.az,{x:start-azStep,face:1,stride:(96*z-azStep)%(96*z),cycle:96*z,vx:0});
      Object.assign(this.qiBody,{x:start-dist+qiStep,face:1,stride:qiStep%dist,cycle:dist,vx:0});
    }
    workTick(dt){
      const t=this.task,p=this.player,m=this.motion;
      this.pressed={};
      if(this.approach){
        this.motion=null;
        const dx=t.x-p.x,step=Math.sign(dx)*Math.min(Math.abs(dx),123*dt);
        p.x+=step;p.vx=step/dt;
        if(step)p.face=Math.sign(step);
        this.stepOn(p,Math.abs(step),true);
        const f=this.follower,knock=t.gesture==='knock';
        const dir=knock?Math.sign(f.x-p.x)||-1:t.gesture==='retrieve'?1:-1;
        const gap=(f.x-p.x)*dir;
        const clearance=(knock&&dir<0?112:72)*this.personScale;
        if(this.area.handover){
          const dx=p.x-clearance-f.x,shift=clamp(dx,-189*dt,189*dt);
          f.x+=shift;f.face=Math.sign(shift)||1;f.vx=shift/dt;
          this.stepOn(f,Math.abs(shift),false);
          if(Math.abs(dx-shift)>.01)return;
        }else if(gap<clearance){
          const shift=dir*Math.min(clearance-gap,172*dt);
          f.x+=shift;f.face=dir;f.vx=shift/dt;
          this.stepOn(f,Math.abs(shift),false);
        }else f.vx=0;
        if(Math.abs(t.x-p.x)>.001||knock&&Math.abs(f.x-p.x)<clearance-.01)return;
        this.approach=false;
        f.vx=0;f.trail.length=0;f.face=-dir;
        p.vx=0;p.face=Math.sign(t.markX-p.x);
        if(knock){
          p.attack=p.span=.56;
          this.hitDelay=.17;
          this.sound('staff_swing',.14);
          return;
        }
        this.perform(t.gesture,t.gesture==='retrieve'?1.21:this.area.handover?.duration||1.05);
        return;
      }
      const cue=m.id==='handover'?this.area.handover.take*.55:m.duration*(m.id==='retrieve'?.54:.41);
      m.time+=dt;
      if(m.id==='handover'){
        const {take,give}=this.area.handover;
        this.placeShift();
        for(const beat of [.3,.56,.81])if(m.time>=take+beat&&m.time-dt<take+beat)this.sound('footstep_wood',.08);
        if(m.time>=give+.95&&m.time-dt<give+.95)this.sound('ui_confirm',.08);
      }
      if(m.time>=cue&&m.time-dt<cue)this.sound(m.id==='retrieve'?'lantern_hang':m.id==='handover'?'lantern_ignite':'lever_pull',.19);
      if(m.time<m.duration)return;
      this.motion=null;
      if(t.choice)this.emit('choice');
      else this.advance();
    }
    placeHome(){
      const {start,home:h,y}=this.area,p=this.az,f=this.qiBody;
      p.x=this.step?h.end:clamp(p.x,start,h.end);
      if(this.step||p.x===h.end)p.face=1;
      p.cycle=h.pace*2;
      p.stride=(p.face>0?p.x-start:h.end-p.x)%p.cycle;
      const u=this.step===1?clamp(this.timer/h.approach,0,1):this.step?1:0;
      const distance=(h.seat-h.meet)*u*u*(3-2*u);
      Object.assign(f,{x:h.seat-distance,y,face:-1,vx:-6*(h.seat-h.meet)*u*(1-u)/h.approach,
        onGround:true,air:false,stride:distance,cycle:72});
    }
    homeTick(dt,click){
      const {home:h,start}=this.area,p=this.az,r=this.home;
      this.seconds+=dt;
      this.tugGlow=Math.max(0,this.tugGlow-dt);
      const tug=()=>{this.tugGlow=.26;this.sound('lantern_hang',.2);};
      if(r.delay>0){
        r.delay=Math.max(0,r.delay-dt);
        if(!r.delay){tug();this.save();}
      }
      if(click)this.act(click==='recall'?'Q':'E');
      if(!this.area.home)return;
      if(this.step){
        p.vx=0;
        this.placeHome();
        const drop=h.approach+h.catch*.57;
        if(this.step===1&&this.timer>=drop&&this.timer-dt<drop)this.sound('lantern_hang',.095);
        if(this.step===1&&this.embrace===1)this.advance();
        return;
      }
      const from=p.x,old=this.stepsHome;
      const direction=this.singleStep?1:Number(!!this.held.right)-Number(!!this.held.left);
      p.x=clamp(from+direction*123*dt,start,this.singleStep||h.end);
      if(p.x===this.singleStep)this.singleStep=0;
      p.vx=(p.x-from)/dt;
      if(p.vx)p.face=Math.sign(p.vx);
      this.placeHome();
      if(this.stepsHome>old)this.sound('footstep_stone',.11);
      if(this.stepsHome>r.furthest){
        r.furthest=this.stepsHome;
        if(r.furthest===1)this.sound('ui_confirm',.08);
        if(r.furthest===2){tug();r.delay=.39;}
        if(r.furthest===4)this.sound('lantern_ignite',.12);
        this.save();
      }
    }
    advanceScene(dt){
      this.roomTime+=dt;
      if(this.defeated&&this.roomTime-this.defeated.at>=.56)this.defeated=null;
    }
    get orderLane(){
      const f=this.follower;
      if(!f.onGround||this.solo||this.down||this.working||this.seat||this.onCart||this.mine.apart||
        this.mine.seat||this.mine.pending||this.mine.pushing||this.boss||this.activeEnemy||this.area.slope)return null;
      const surface=this.solids().find(s=>f.x>=s.x&&f.x<s.x+s.w&&Math.abs(s.y-f.y)<1);
      if(!surface)return null;
      const [lo,hi]=this.area.bounds||[30,1250];
      const l=Math.max(lo,surface.x+30),r=Math.min(hi,surface.x+surface.w-30);
      return r-l>64?[l,r]:null;
    }
    order(id,x){
      const lane=this.orderLane,p=this.player,f=this.follower;
      if(id==='gather'&&this.area.chapter===4&&this.patrol.other)return this.patrol.gather(this);
      if(this.mine.apart||this.seat||this.solo||this.down||this.mine.seat||this.working||
        this.mine.pending||this.mine.pushing||!f.onGround||this.boss&&this.step>=6)return this.note('还不能离开这里。');
      if(id==='assist'){
        x=this.task.x;
        if(Math.abs(f.y-this.task.y)>1)return this.note('隔着一层栈道，先到同一层。');
      }
      if(['assist','point','free'].includes(id)&&(!lane||id!=='free'&&(!Number.isFinite(x)||x<lane[0]||x>lane[1])))
        return this.note('这条路走不到，先找一块连着的落脚处。');
      if(id==='gather')id='follow';
      this.post=null;this.command=id;
      f.vx=0;f.trail.length=0;f.face=Math.sign(p.x-f.x)||1;
      if(id==='point'||id==='assist')this.post=x;
      if(id==='free'){this.post=clamp(f.x,...lane);this.wanderAt=this.roomTime;}
      this.sound('ui_confirm',.12);
    }
    orderTick(dt){
      const lane=this.orderLane,f=this.follower;
      if(!lane||this.post<lane[0]||this.post>lane[1]){
        this.command='follow';this.post=null;f.vx=0;return;
      }
      if(this.command==='free'&&this.roomTime>=this.wanderAt){
        this.post=clamp(this.player.x+(f.x<this.player.x?-1:1)*(95+92*(1+Math.sin(this.roomTime*1.3))),...lane);
        this.wanderAt=this.roomTime+3.6;
      }
      const travel=clamp(this.post-f.x,-121*dt,121*dt);
      f.x+=travel;f.vx=travel/dt;f.face=Math.sign(travel)||f.face;
      this.stepOn(f,Math.abs(travel),false);
      if(Math.abs(this.post-f.x)<.01&&this.command!=='free'){
        this.command='wait';f.vx=0;this.post=null;
        f.face=Math.sign(this.player.x-f.x)||1;
        this.sound('footstep_wood',.1);
      }
    }
    update(dt){
      if(!this.running||this.crossed||this.cleared||this.night.pending(this.room))return;
      const p=this.player;
      const jump=this.pressed.jump;
      const ladder=this.area.ladder;
      const h=this.held;
      const t=this.task;
      this.timer+=dt;
      this.advanceScene(dt);
      this.focusTime=Math.max(0,this.focusTime-dt);
      for(const body of [p,this.follower]){
        body.dodge=Math.max(0,(body.dodge||0)-dt);
        body.pull=Math.max(0,(body.pull||0)-dt);
        body.recoil=Math.max(0,(body.recoil||0)-dt);
        body.parry=Math.max(0,(body.parry||0)-dt);
        body.parryDelay=Math.max(0,(body.parryDelay||0)-dt);
        body.counter=Math.max(0,(body.counter||0)-dt);
        body.blockHit=Math.max(0,(body.blockHit||0)-dt);
        body.landing=Math.max(0,(body.landing||0)-dt);
        body.prepare=0;
      }
      p.guardTime=h.guard?Math.min(.21,(p.guardTime||0)+dt):0;
      if(this.working&&!this.pressed.reset)return this.workTick(dt);
      this.follower.invincible=Math.max(0,this.follower.invincible-dt);
      this.follower.attack=Math.max(0,this.follower.attack-dt);
      if(this.down&&(this.down-=dt)<=0){this.down=0;this.emit('retry');return;}
      if(this.motion && (this.motion.time+=dt)>=this.motion.duration)this.motion=null;
      this.flash=Math.max(0,this.flash-dt);
      this.foeStun=Math.max(0,this.foeStun-dt);
      const click=['interact','recall','attack','reset'].find(key=>this.pressed[key]);
      if(this.area.home){
        this.pressed={};
        if(click==='reset')return this.reset();
        return this.homeTick(dt,click);
      }
      const winding=['A','D','S','W'].includes(t.key) && this.canReach() && h[keys[t.key]];
      const climbing=ladder && Math.abs(p.x-ladder[0])<37 && !jump && !h.left && !h.right &&
        ((h.up && p.y>ladder[1] && p.y<=ladder[2]+2) || (h.down && p.y<ladder[2] && p.y>=ladder[1]) || p.climbing);
      if(click==='reset')return this.reset();
      const room=this.room,step=this.step;
      // Hold the anticipation pose, not the contact frame, for a charged blow.
      const wind=this.activeEnemy&&!this.qi&&this.role!=='shen'&&this.hitDelay>0&&this.hitDelay<=.09&&h.attack&&p.wind<.39;
      if(!wind&&p.chainTime>0)p.chainTime=Math.max(0,p.chainTime-dt);
      if(wind){
        p.attack+=dt;p.wind+=dt;
        if(p.wind>=.3&&!p.power){p.power=true;this.endCombo();this.sound('lantern_ignite',.16);}
      }else if(this.hitDelay>0&&(this.hitDelay=Math.max(0,this.hitDelay-dt))===0)this.act('impact');
      else if(click){
        if(click!=='attack')this.endCombo();
        this.act(({interact:'E',recall:'Q',attack:'J'})[click]);
      }else if(p.nextBlow&&!p.attack){
        p.nextBlow=false;
        if(p.chainTime>0&&!this.lamp&&!p.dodge&&!p.recoil)this.act('J');
      }
      if(this.approach||this.player!==p || this.room!==room || this.step!==step || this.events.some(e=>['puzzle','choice','end','talk','retry','itinerary','measure'].includes(e.type))){
        if(this.approach){p.vx=0;this.follower.vx=0;}
        this.pressed={};return;
      }
      if(this.inMine&&this.mine.tick(dt)){this.pressed={};p.attack=Math.max(0,p.attack-dt);return;}
      if(this.events.some(e=>e.type==='retry')||this.player!==p)return;
      if(this.room==='S08'&&this.step===1){this.pressed={};return;}
      if(climbing){
        p.paceChange=null;
        this.seconds+=dt;
        p.animationTime+=dt;
        p.vx=p.vy=0;
        p.x=ladder[0];
        p.y=clamp(p.y+((h.down?1:0)-(h.up?1:0))*188*dt,ladder[1],ladder[2]);
        p.climbing=p.y!==ladder[1] && p.y!==ladder[2];
        p.onGround=!p.climbing;
        this.pressed={};
        if(this.room==='S13' && this.step===3 && p.y===ladder[1])this.advance();
      }else{
        const drop=this.room==='S06' && p.y<600 && this.step===5;
        this.pressed={jump:jump && (drop||!h.down)};
        if(jump && h.down && !drop)this.jumpBuffer=0;
        const hold=(winding || (this.onCart && this.canReach() && h.interact));
        if(hold){p.vx=0;this.held={};}
        const wasGround=p.onGround;
        const startX=p.x,startV=p.vx,startY=p.y;
        if(p.dodge>.24)p.vx=p.dashDir*524;
        super.update(dt);
        if(this.player!==p)return;
        this.held=h;
        const resume=p.dodge&&p.dodge<=.14&&(h.right&&!h.left&&p.vx>0||h.left&&!h.right&&p.vx<0);
        if(resume&&!p.dashRunning)p.stride=0;
        p.dashRunning=!!resume;
        if(p.onGround&&wasGround&&(!p.dodge||resume)&&!hold){
          if(!p.attack&&p.x!==startX)p.face=Math.sign(p.x-startX);
          if(p.landing&&Math.abs(p.vx)>40&&(h.left||h.right))p.landing=0;
          this.paceTick(p,startX,startV,dt);
          this.stepOn(p,Math.abs(p.x-startX),true);
        }else p.paceChange=null;
        if(wasGround&&!p.onGround)p.takeoffY=startY;
        if(!wasGround && p.onGround){
          if(p.vyBeforeLanding>120){
            p.landing=Math.abs(p.vx)>40&&(h.left||h.right)?0:.15;
            this.sound('footstep_stone',.1);
          }
          p.stride=0;
        }
        p.vyBeforeLanding=p.vy;
        if(p.onGround) this.inAirStep=false;
        if(this.room==='S05' && !p.onGround) p.x+=dt*47;
        if(winding && !(ladder && t.key==='W')){
          this.charge+=dt;
          if(this.room==='S06')p.y=this.cageY;
          if(this.progress>=1)this.advance();
        }else if(this.room!=='S06')this.charge=Math.max(0,this.charge-dt*.45);
      }
      if(this.waiting && this.elapsed>1.5) this.retryBoss();
      if(this.stunned && this.timer>(this.assist?3.6:2.4)) this.retryBoss();
      if(this.boss)this.kilnTick();
      if(this.rumble&&this.dangerTime>1.1&&this.dangerTime<1.2&&Math.abs(p.x-this.task.x)<66&&Math.abs(p.y-this.task.y)<50)this.hurt();
      if(this.activeEnemy)this.fightTick(dt);
      if(this.player!==p)return;
      this.fly(dt);
      if(this.room==='T07'){
        const advance=Math.min(Math.max(0,p.x-this.escort),181*dt);
        this.escort+=advance;
        this.marching=advance>.05;
      }
      if(this.seat && this.room!=='S09'){
        const over=near(this.seat,this.az)>387;
        this.strain=clamp(this.strain+dt*(over?1:-1.5),0,1);
        if(this.strain>.8) this.charge=0;
      }else this.strain=Math.max(0,this.strain-dt*1.4);
      const f=this.follower;
      if(this.mine.apart||this.mine.seat||this.down||this.command==='wait'||this.seat||this.solo||this.boss&&this.step===8)return;
      if(this.post!=null)return this.orderTick(dt);
      f.trail.push([this.seconds,p.y,p.onGround,p.x,p.vy,p.climbing]);
      while(f.trail.length>1 && f.trail[1][0]<=this.seconds-.25)f.trail.shift();
      // An in-place dodge is not a route to follow. Keep the delayed jump
      // available until it is clear whether the player is crossing a gap.
      if(!p.onGround&&!p.climbing&&f.onGround&&f.trail[0][2]&&Math.abs(p.vx)<85&&
        Math.abs(p.y-f.y)<32&&p.vy<0&&f.holdX==null)f.holdX=p.x;
      if(f.holdX!=null){
        if(Math.abs(p.x-f.holdX)>(this.room==='S05'?43:24)||p.climbing||p.onGround&&Math.abs(p.y-f.y)>26)f.holdX=null;
        else{
          f.vx=0;f.face=Math.sign(p.x-f.x)||f.face;
          if(p.onGround){f.holdX=null;f.trail.length=0;}
          return;
        }
      }
      const gap=p.x-f.x;
      const surfaces=this.solids();
      const stepAcross=p.onGround&&f.onGround&&f.trail[0][4]>=0&&Math.abs(p.y-f.y)<=26&&
        Math.abs(p.y-f.trail[0][1])<=26&&surfaces.some(a=>Math.abs(a.y-p.y)<=26&&
          (p.x+f.x)/2>=a.x&&(p.x+f.x)/2<a.x+a.w);
      const flat=stepAcross||this.onRoute&&p.onGround&&f.onGround&&f.trail[0][2];
      const ahead=(flat&&this.activeEnemy?Math.sign(this.task.x-p.x):0)||Math.sign(gap)||p.face;
      const spacing=(this.command==='escort'&&flat?51:36)*(this.personScale+this.scaleAt(f.x));
      const behind=p.x-ahead*spacing;
      const trailX=f.trail[0][3];
      // A time delay alone leaves almost no space when walking slowly.
      // On the narrow gangway keep Qi on the seaward side even when backing up.
      const support=p.onGround&&surfaces.some(a=>behind>=a.x&&behind<a.x+a.w&&Math.abs(a.y-p.y)<=26);
      // Reserve space on the actual landing. A boot can straddle the lip,
      // but a lower floor in the same column is not part of the runway.
      const approach=p.onGround&&f.air&&f.vy>=0&&surfaces.find(a=>Math.abs(a.y-p.y)<1&&
        p.x>a.x-17&&p.x<a.x+a.w+17);
      const sameRunway=!p.onGround&&!p.climbing&&surfaces.some(a=>Math.abs(a.y-p.takeoffY)<1&&
        Math.min(p.x,f.x)>=a.x&&Math.max(p.x,f.x)<a.x+a.w);
      let target=trailX;
      if(this.area.art==='quay')target=Math.max(p.x+spacing,trailX);
      else if(support&&flat&&this.activeEnemy)target=behind;
      else if(approach){
        // Spend the remaining travel across the delayed descent instead of
        // stopping in midair when the leader brakes on landing.
        const landing=f.trail.find(a=>a[2]);
        const airTime=landing?Math.max(dt,landing[0]+.25-this.seconds):0;
        const room=Math.min(spacing*.78,Math.max(42,Math.abs(gap)-36*airTime));
        const stop=clamp(p.x-ahead*room,approach.x+7,approach.x+approach.w-7);
        const remaining=Math.max(0,(stop-f.x)*ahead);
        const travel=remaining/Math.max(1,18*airTime);
        target=f.x+ahead*clamp((trailX-f.x)*ahead,0,travel);
      }else if(flat&&Math.abs(gap)<spacing)target=f.x;
      else if(flat&&ahead*(trailX-behind)>0)target=behind;
      const x=clamp(target,...(this.area.bounds||[30,1250]));
      const speed=sameRunway?Math.max(196,285-(spacing-70)*1.3):335;
      f.vx=clamp((x-f.x)*18,-speed,speed);
      f.x+=f.vx*dt;
      if(Math.abs(f.vx)>5) f.face=Math.sign(f.vx);
      const landed=f.air&&f.trail[0][2]&&f.vy>120;
      f.y=f.trail[0][1];f.vy=f.trail[0][4];
      f.climbing=f.trail[0][5];
      f.air=!stepAcross&&!f.trail[0][2];
      f.onGround=!f.air;
      if(landed){
        f.stride=0;
        f.landing=Math.abs(f.vx)>95?0:.15;
      }
      if(f.onGround&&Math.abs(f.vx)>95)f.landing=0;
      if(!this.qi&&f.onGround&&!f.landing){
        const lift=f.trail.findIndex(a=>!a[2]&&!a[5]&&a[4]<-300);
        if(lift>0){
          const remaining=f.trail[lift][0]+.25-this.seconds;
          if(remaining<.09)f.prepare=1-clamp(remaining/.09,0,1);
        }
      }
      if(!f.air&&!landed)this.stepOn(f,Math.abs(f.vx*dt),false);
      if(!f.air){
        const surface=surfaces.filter(a=>f.x>=a.x && f.x<a.x+a.w).sort((a,b)=>Math.abs(a.y-f.y)-Math.abs(b.y-f.y))[0];
        if(surface && Math.abs(surface.y-f.y)<130) f.y=surface.y;
      }
    }
  }
  if(node)module.exports=Chapter;
  else root.MountainChapter=Chapter;
})(globalThis);
