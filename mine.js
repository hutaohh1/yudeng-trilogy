(function(root){
  'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const lanes=[651,799,956],weights=[3,1,2],names=['左','中','右'];
  const resonance=2.6,interval=.83,brakeTime=1.1;
  const pushStart=229,pushTime=1.2;
  // Contact edge of the return rail in the 1280 x 720 painting.
  const track=[[0,211],[200,217],[425,222],[603,224],[697,221],[780,213],[849,201],
    [921,182],[975,162],[1024,138],[1075,105],[1114,68],[1146,26],[1190,-55],[1330,-350]];
  function railY(x){
    if(x<0)return track[0][1];
    for(let i=1;i<track.length;i++){
      const [r,y]=track[i];
      if(x<=r){
        const [l,h]=track[i-1];
        return h+(y-h)*(x-l)/(r-l);
      }
    }
    return -350;
  }
  const innerSteps=[0,2,4,6,8,9];
  const floor=(x,y,w)=>({x,y,w,h:16,oneWay:true});
  const stand=(p,x,y)=>Object.assign(p,{x,y,vx:0,vy:0,onGround:true,air:false,climbing:false});
  const empty=()=>({
    parked:[],rails:[3,2,1],damaged:-1,chock:-1,outer:false,wedge:false,checked:false,
    sight:false,hook:false,discovery:'',caught:false,load:0,pries:0,hooked:false,
    cage:635,rig:false,plate:[1,-1,1],glass:[2,1,3],shade:0,seen:[],rung:0
  });
  const validRail=m=>Array.isArray(m.rails) && m.rails.length===3 &&
    m.rails.every(n=>Number.isInteger(n)&&n>=1&&n<=4) && m.rails.reduce((a,b)=>a+b,0)===6 &&
    Array.isArray(m.parked) && m.parked.length<=3 && new Set(m.parked).size===m.parked.length &&
    m.parked.every((i,k)=>lanes[i] && m.rails[i]>=weights[k]) &&
    m.rails.reduce((sum,n,i)=>sum+(m.parked.includes(i)?0:n),0)>=weights.slice(m.parked.length).reduce((a,b)=>a+b,0);
  function restore(saved={}){
    const m=empty();
    for(const [key,value] of Object.entries(m)){
      const v=saved?.[key];
      if(typeof value==='boolean')m[key]=v===true;
      if(typeof value==='number'&&Number.isFinite(v))m[key]=v;
    }
    for(const k of ['parked','rails','plate','glass','seen'])if(Array.isArray(saved?.[k]))m[k]=saved[k].slice();
    if(!validRail(m))throw Error('挡木与停车位置不符。');
    if(![m.plate,m.glass].every(a=>a.length===3&&a.every(n=>Number.isInteger(n)&&Math.abs(n)<=4)))throw Error('铜片方向无效。');
    m.seen=m.seen.filter(s=>typeof s==='string'&&s.length<18).slice(0,30);
    m.cage=clamp(m.cage,366,650);
    if(['early','late','inside'].includes(saved?.discovery))m.discovery=saved.discovery;
    return m;
  }
  function migrate(s){
    if(s.version!==21)return s;
    const m=empty(),old=Math.max(0,Math.trunc(Number(s.step)||0));
    let step=old;
    if(s.room==='S08'){
      m.parked=[0,2,1].slice(0,clamp(old-2,0,3));
      m.sight=old>0;
      step=[0,1,7,7,7,12][Math.min(old,5)];
      if(step===12){m.caught=true;m.load=2;}
    }
    if(s.room>='S09'){
      m.parked=[0,2,1];
      m.discovery='late';
      if(s.room==='S09'){
        step=[0,12,14][Math.min(2,old)];
        m.caught=step===0;
        m.load=m.caught?2:0;
      }
    }
    return {...s,version:31,step,mine:m};
  }
  function moveWood(m,from,to){
    if(!lanes[from]||!lanes[to]||from===to||m.parked.includes(from)||m.parked.includes(to))return '只能在两条空坡之间移动。';
    if(m.damaged!==-1)return '挡木松了，先把它钉回去。';
    if(m.rails[from]<=1||m.rails[to]>=4)return '每坡要留一根挡木，最多放四根。';
    m.rails[from]--;m.rails[to]++;
    return '';
  }
  function route(m,i){
    if(!lanes[i]||m.parked.includes(i))return '那条坡上已经有车了。';
    if(m.damaged!==-1)return `${names[m.damaged]}坡的挡木松了，回铜座修好再试。`;
    const weight=weights[m.parked.length], capacity=m.rails[i];
    if(weight>capacity){
      m.damaged=i;
      return `过重，${names[i]}坡抬爪退车。铜座旁有备用木。`;
    }
    if(weight<capacity){
      if(m.chock!==i)return '车轮倒滑了。要加防滑楔，或把多余挡木移走。';
      const other=m.rails.findIndex((v,j)=>i!==j&&!m.parked.includes(j)&&v+capacity-weight<=4);
      if(other<0)return '另两坡都腾不出地方。';
      m.rails[other]+=capacity-weight;
      m.rails[i]=weight;
    }
    m.parked.push(i);
    m.chock=-1;
    m.load=1;
    return '';
  }
  class Mine {
    constructor(game,saved){
      this.g=game;
      this.data=restore(saved);
    }
    get bridge(){const g=this.g;return g.room==='S08'&&g.step>=1&&g.step<=6;}
    get inner(){return this.g.room==='S09'&&this.g.step<=10&&this.g.qi;}
    get apart(){return this.bridge||this.g.room==='S09'&&this.g.step<=10;}
    get seat(){return this.g.room==='S08'&&this.g.step>=8&&this.g.step<=12;}
    get duty(){
      const g=this.g,s=g.step;
      if(g.room==='S08'){
        if(s===11||s===12)return null;
        return s>=2&&s<=5||s===9;
      }
      if(g.room==='S09'&&s<=10)return innerSteps.includes(s);
      if(g.room==='S07'&&s===1)return false;
      return null;
    }
    get wrongSide(){return this.duty!==null&&this.duty!==this.g.qi;}
    get cycle(){return (this.g.timer/this.g.pace)%9;}
    echoAge(index){return this.echo>0?resonance-this.echo-index*interval:-1;}
    get brakePhase(){return 1-this.roll/brakeTime;}
    get pushing(){return this.bridge&&this.g.step===2&&this.pending?.step===2;}
    get pushAge(){return this.pushing?pushTime-this.pending.time:0;}
    get boxX(){
      const g=this.g,z=g.scaleAt(pushStart);
      const x=g.step>2?pushStart+72*z:this.pushAge>.2?g.qiBody.x:pushStart;
      return x+31*z+35.5;
    }
    get sentry(){
      const g=this.g,s=g.step;
      const ease=u=>{const k=clamp(u,0,1);return k*k*(3-2*k);};
      if(s<3)return {x:451,y:146+87*ease((this.pushAge-.53)/.67),phase:0};
      if(s>=4){
        const u=g.releasedAt[3]==null?1:clamp((g.roomTime-g.releasedAt[3])/1.02,0,1);
        return {x:451-225*ease(u/.61),y:160+206*ease((u-.61)/.39),phase:0,close:ease((u-.71)/.29)};
      }
      if(this.pending?.sentry){
        const start=this.pending.sentry,k=ease(1-this.pending.time/.64);
        return {x:start.x+(451-start.x)*k,y:start.y+(160-start.y)*k,phase:start.phase*(1-k)};
      }
      const t=this.attack?.t||0,reach=ease((t-.53)/.47)-ease((t-1.04)/.4);
      const x=this.attack?.x||451;
      return {x:451+(x-451)*reach,y:233+133*reach,phase:t<1?.47*t:.47+.53*ease((t-1)/.44)};
    }
    pushBox(dt){
      const g=this.g,p=g.qiBody;
      if(this.pending.time>pushTime){
        const dx=pushStart-p.x,move=clamp(dx,-127*dt,127*dt);
        p.face=Math.sign(move)||1;
        p.x+=move;p.vx=move/dt;g.stepOn(p,Math.abs(move),true);
        return;
      }
      const u=clamp((this.pushAge-.2)/.78,0,1);
      const stride=72*g.scaleAt(pushStart),old=p.x;
      p.x=pushStart+stride*u*u*(3-2*u);
      p.face=1;p.vx=(p.x-old)/dt;
      p.cycle=stride;p.stride=p.x-pushStart;
      for(const step of [.5,1])if(old<pushStart+stride*step&&p.x>=pushStart+stride*step)g.sound('footstep_wood',.1);
      if(this.pushAge>=.2&&this.pushAge-dt<.2)g.sound('lever_pull');
    }
    get depart(){return this.data.hook&&this.g.timer/this.g.pace>=this.hookAt?8.85:7.1;}
    get braking(){return this.cycle>=5.65&&this.cycle<this.depart;}
    train(){
      const t=this.cycle,parts=[];
      // Cars keep their coupling distance through the offscreen turnaround.
      // The two low strikes meet the front and rear car on the same rail.
      if(t<3.6){
        const u=t-1,v=t-2.53;
        const front=u<=0?739-716*u:u<.55?739-716*u+616*u*u:
          v<0?494-37.54*v/.98:494-1240*(v<.18?v*v/.36:v-.09);
        for(let i=0;i<3;i++){
          const x=front+236*i;
          if(x>-129&&x<1410)parts.push({i,x,y:416,angle:0,scale:1.03,face:1,brake:0});
        }
      }
      const upper=phase=>{
        const leave=Math.max(0,phase-this.depart);
        const front=925-1075*Math.max(0,(5.65-phase)/2.47)**3.97+710*leave**1.32;
        for(let i=0;i<3;i++){
          const x=front-i*199;
          if(x< -122||x>1260)continue;
          const l=railY(x-48),r=railY(x+48);
          const brake=clamp((phase-5.49-i*.053)/.57,0,1)*(1-clamp(leave/.34,0,1));
          parts.push({i,x,y:(l+r)*.5+2,angle:Math.atan2(r-l,96),scale:.82,face:-1,brake});
        }
      };
      if(t>=3.18)upper(t);
      if(this.depart>8&&t<1.17&&this.g.timer/this.g.pace>=this.hookAt+9)upper(t+9);
      return parts;
    }
    get railOpen(){return this.cycle>1 && this.cycle<6.3;}
    get sweep(){return this.g.roomTime*2.5/this.g.pace;}
    get wheel(){return 452+77*Math.cos(this.sweep);}
    get wheelFront(){return this.inner&&this.g.step===2&&Math.sin(this.sweep)<0;}
    get nearbyLane(){
      const x=this.g.player.x;
      return lanes.reduce((best,v,i)=>Math.abs(x-v)<Math.abs(x-lanes[best])?i:best,0);
    }
    get sightName(){
      const g=this.g;
      if(this.inner)return ['铜齿深处','流火长廊','记忆残片','里外松锁'][g.step<2?0:g.step<4?1:g.step<6?2:3];
      return this.bridge?'断桥检修架':g.area.name;
    }
    task(t){
      const g=this.g,s=g.step,m=this.data;
      if(this.wrongSide)return {key:'Tab',x:g.player.x,y:g.player.y,label:this.duty?'听听七两那边':'看看阿照那边',hint:'两边的动作会互相影响。',lines:[]};
      if(g.room==='S08'){
        if(s===0&&!m.sight)return {...t,label:'循着震动找车'};
        if(s===4&&m.rig)return {...t,label:'调整吊笼，踩住制动'};
        if(s===8){
          const repair=m.damaged>=0;
          return {...t,x:repair?772:lanes[this.nearbyLane],label:repair?'回铜座修好挡木':`${['一','二','三'][m.parked.length]}痕车 · 择坡扳轨`};
        }
        if(s===11&&g.qi)return {...t,x:772,label:'稳住旁通，呼应阿照'};
      }
      if(g.room==='S09'&&s===5)return {...t,label:`试探反扣 · ${m.pries} / ${this.pries}`};
      return t;
    }
    get pries(){return Math.max(1,4-Number(this.data.outer)-Number(this.data.wedge)-Number(this.data.discovery==='early'));}
    platforms(){
      if(this.bridge)return [floor(0,366,552),floor(675,541,595)];
      if(this.inner){
        const list=[floor(48,506,306)];
        const s=this.g.step;
        if(s>=2)list.push(floor(425,432,199));
        if(s>=4)list.push(floor(712,503,204));
        if(s>=8)list.push(floor(987,427,258));
        return list;
      }
      return null;
    }
    place(){
      const g=this.g,s=g.step,m=this.data;
      this.echo=0;this.attack=null;this.impact=0;this.signal=0;this.pending=null;this.release=0;
      this.hitAt='';this.roll=0;this.boardX=0;this.hookAt=0;
      if(this.bridge){
        stand(g.az,s===1?790:823,s===1?440:541);
        stand(g.qiBody,s<3?138:s===3?278:461,366);
        if(s>=5){m.cage=583;m.rig=false;}
      }else if(g.room==='S08'&&s>=7){
        stand(g.az,s===12?1010:703,522);
        stand(g.qiBody,772,522);
      }else if(g.room==='S09'&&s<=10){
        stand(g.az,708,502);
        const [x,y]=s<=2?[197,506]:s<=4?[513,432]:s<=8?[805,503]:[1083,427];
        stand(g.qiBody,x,y);
      }
    }
    seatAction(action){
      const g=this.g,m=this.data;
      if(action==='outer'){m.checked=m.outer=true;}
      if(action==='wedge')m.wedge=true;
      if(action==='repair')m.damaged=-1;
      if(action==='test')m.checked=true;
      if(action==='enter'&&g.step===7){
        if(m.damaged>=0)return '先钉牢松掉的挡木。';
        stand(g.qiBody,772,522);
        g.advance();
      }
      if(action==='back'&&g.step===8){
        g.step=7;
        g.timer=0;
        m.load=0;
        g.note('座是空的，铜环弹回了。');
      }
      if(action==='bypass'&&g.step===10&&m.load===1){
        m.load=2;
        g.advance();
      }
      g.save();
      return '';
    }
    discover(how){
      const g=this.g;
      if(g.room!=='S08'||g.step!==12)return;
      this.data.discovery=how;
      g.loadRoom('S09',0);
      g.switchTo(true,true);
      g.save();
      g.emit('talk',{lines:how==='inside'?['七两|刚才还是桥。脚下怎么成了灯芯？']:[how==='early'?'阿照|卡住一齿了！七两，你在这儿？':'阿照|七两？……怎么只剩我一个人的脚步了？','七两|我还在！']});
    }
    tug(n){
      const g=this.g;
      if(this.release||this.pending||this.echo||g.knocking||g.working)return;
      if(g.room==='S08'&&g.step===12)return this.discover('late');
      this.signal=1.1;
      this.tugs=n;
      g.player.pull=.78;
      g.sound('lever_pull');
      g.note(n===1?'一拉 · 等我':n===2?'两拉 · 我还在':'急拉 · 有险');
      if(this.wrongSide||g.task.key!=='T'||!g.canReach())return;
      if(n!==(g.room==='S09'&&[2,6].includes(g.step)?1:2))return;
      this.pending={time:.68,step:g.step};
    }
    act(k){
      const g=this.g,s=g.step,m=this.data,p=g.player;
      if(this.pending||this.echo||this.release)return true;
      if(g.room==='S07'){
        if(s===0&&k==='E'&&g.canReach()){g.emit('puzzle',{id:'echo'});return true;}
        if(s===1&&k==='J'&&g.canReach()&&!g.qi){
          this.echo=resonance;m.rung=0;g.sound('staff_hit');return true;
        }
        return false;
      }
      if(g.room==='S08'&&s===12){
        if((k==='E'||k==='Q')&&Math.abs(p.x-772)<98)this.discover('early');
        else if(k==='E'&&p.x>1050)this.discover('late');
        else g.note('脚下只有一串回音。');
        return true;
      }
      if(this.wrongSide){g.note(this.duty?'七两那边有动静。':'等阿照那边接手。');return true;}
      if(g.room==='S08'){
        if(s===0&&k==='J'&&Math.abs(p.x-925)<125){
          if(!m.hook&&this.cycle>=7.1)this.hookAt=9*(1+Math.floor(g.timer/g.pace/9));
          p.attack=.36;m.hook=true;g.sound('staff_swing');g.note('挡板挂住了。等车停稳。');return true;
        }
        if(s===8&&k==='Q'){this.seatAction('back');return true;}
        if(!g.canReach()||k!==g.task.key)return false;
        if(s===0&&!this.braking){g.note('铁足还没收。');return true;}
        if(this.roll>0&&(s===9||s===10)){g.note('车还没停稳。');return true;}
        if(s===1){p.vy=-185;p.vx=112;p.onGround=false;this.release=.42;g.sound('footstep_wood');return true;}
        if(s===2){
          p.pull=p.landing=p.vx=p.dodge=g.jumpBuffer=0;
          this.pending={time:pushTime+Math.abs(p.x-pushStart)/127,step:s};
          return true;
        }
        if(s===3){
          p.face=-1;p.vx=0;
          p.pull=.78;this.pending={time:.64,step:s,sentry:this.sentry};
          this.attack=null;g.sound('lantern_ignite');return true;
        }
        if(s===4){
          if(!m.rig){m.rig=true;g.sound('lever_pull');g.note('配重已放。白标在护栏下方。');return true;}
          if(Math.abs(m.cage-583)>13){g.note(m.cage>583?'还低了些。':'笼底高过白线了。');return true;}
          m.cage=583;m.rig=false;g.sound('lever_pull');g.advance();return true;
        }
        if(s===6){
          if(p.x>738){g.note('再往梁端挪一点。');return true;}
          this.boardX=p.x;p.face=-1;p.onGround=false;p.vx=0;
          this.release=1.64;g.sound('lever_pull');return true;
        }
        if(s===7||s===10||s===8&&m.damaged>=0){
          g.emit('puzzle',{id:'rail'});return true;
        }
        if(s===8){
          if(!this.railOpen){g.note('爪已落下，等它再绕一圈。');return true;}
          if(g.strain>.65){g.note('绳太紧，让出一步。');return true;}
          const i=this.nearbyLane,issue=route(m,i);
          if(issue){g.note(issue);g.sound('staff_hit');g.save();return true;}
          this.roll=brakeTime;
          g.sound('lever_pull');
          g.step=m.parked.length===3?10:9;g.timer=0;g.save();
          return true;
        }
        if(s===9){
          m.load=0;
          g.step=7;g.timer=0;
          stand(g.qiBody,834,522);
          g.switchTo(false,true);
          g.emit('talk',{lines:m.parked.length===1?['七两|你看，我也能干这个。']:['七两|刚才紧了一下……','阿照|手腕给我看看。','七两|瞧，止回舌弹开了。']});
          g.save();return true;
        }
        if(s===11&&m.load===2){
          m.caught=true;
          if(g.qi)stand(g.az,1070,522);
          g.advance();
          if(g.qi)this.discover('inside');
          return true;
        }
      }
      if(g.room==='S09'&&g.canReach()&&k===g.task.key){
        if(s===3||s===4){g.emit('puzzle',{id:s===3?'shade':'memory'});return true;}
        if(s===5){
          this.impact=.28;
          p.attack=.36;g.sound('staff_hit');g.emit('strike',{x:640,y:438});
          if(++m.pries<this.pries){g.save();return true;}
        }
        if(s===8){
          p.face=p.x>1105?-1:1;
          p.pull=.78;
        }
        if(s===10){
          m.caught=false;m.load=0;g.lamp=g.flight=null;
          this.arrivalFace=p.face;
          const face=p.x>660?-1:1;
          p.attack=p.dodge=p.landing=g.hitDelay=0;
          stand(p,p.x,502);p.face=face;p.paceChange=null;
          stand(g.qiBody,p.x+54*face,502);g.qiBody.face=-face;
          g.qiBody.trail.length=0;
          g.advance();
          g.emit('talk',{lines:[m.discovery==='early'?'七两|你在这儿。':'七两|你别走远。','阿照|在呢。慢慢来。']});
          return true;
        }
      }
      return false;
    }
    tick(dt){
      const g=this.g,s=g.step,m=this.data,p=g.player;
      this.signal=Math.max(0,this.signal-dt);
      this.impact=Math.max(0,this.impact-dt);
      const rolling=this.roll>0;
      this.roll=Math.max(0,this.roll-dt);
      if(rolling&&!this.roll)g.sound('staff_hit',.15);
      if(g.room==='S07'&&s===1&&g.hitDelay>0)return true;
      if(this.pending){
        this.pending.time-=dt;
        if(this.pushing){
          this.pushBox(dt);
          if(this.pending.time>0)return true;
          p.vx=0;
        }
        if(this.bridge&&s===3&&this.pending.time>0)return true;
      }
      if(this.pending&&this.pending.time<=0){
        const done=this.pending.step===s;
        this.pending=null;
        if(done)g.advance();
        return true;
      }
      if(this.echo>0){
        this.echo=Math.max(0,this.echo-dt);
        const rung=Math.min(3,1+Math.floor((resonance-this.echo)/interval));
        if(m.rung<rung){
          m.rung=rung;g.sound('return_bell',.19);g.note(['一响 · 灰落','二响 · 穗偏','三响 · 影斜'][rung-1]);
        }
        if(!this.echo)g.advance();
        return true;
      }
      if(this.release>0){
        this.attack=null;
        this.release=Math.max(0,this.release-dt);
        if(s===1){
          const k=1-this.release/.42;
          g.az.x=790+42*k;g.az.y=440+101*k*k-23*Math.sin(Math.PI*k);
        }else{
          const k=1-this.release/1.64;
          const land=clamp(k/.29,0,1),lift=clamp((k-.36)/.64,0,1);
          m.cage=583-217*lift*lift*(3-2*lift);
          g.az.x=this.boardX+(610-this.boardX)*Math.sin(land*Math.PI*.5);
          g.az.y=m.cage-42*(1-land*land)-32*Math.sin(land*Math.PI);
          if(land===1&&!g.az.onGround){
            g.az.onGround=true;g.az.landing=.15;g.sound('footstep_wood',.15);
          }
        }
        if(!this.release){
          if(s===6){stand(g.az,673,522);stand(g.qiBody,772,522);}
          else{stand(g.az,832,541);g.az.landing=.15;g.sound('footstep_wood',.14);}
          g.advance();
        }
        return true;
      }
      if(g.room==='S08'&&s===4&&m.rig&&g.qi){
        m.cage=clamp(m.cage+((g.held.down?1:0)-(g.held.up?1:0))*91*dt,425,650);
      }
      if(g.room==='S08'&&s===12){
        if(p.x<876)this.turned=true;
        if(p.x>1154||g.timer>6&&!this.turned&&Math.abs(p.vx)<3){this.discover('late');return true;}
      }
      if(g.room==='S08'&&s===0&&this.braking&&!m.sight){m.sight=true;g.save();}
      this.danger();
      return false;
    }
    danger(){
      const g=this.g,p=g.player,s=g.step,m=this.data;
      this.attack=null;
      if(this.inner&&s===2){
        if(this.wheelFront&&Math.abs(p.x-this.wheel)<31&&p.y>380&&p.y<477)g.hurt();
        return;
      }
      if(g.room!=='S08')return;
      const list=s===0?[
        [0,'碾轨冲撞',739,151,72],[1.53,'铁足扫台',966,127,50],[3.04,'翻上天顶',730,72,320],[4.54,'倒挂落矿',915,86,320]
      ]:s===1?[[0,'岩足穿梁',790,90,96],[1.64,'尾钩横拖',804,113,120]]:
        s===3?[[0,'合罩',354,91,92],[3.5,'追灯',304,87,95]]:
        s===8?(m.parked.length<2?[[.05,'车节分离',804,71,76],[3.45,'岔口抢轨',951,67,53]]:
          [[.15,'制动火带',735,119,63],[3.56,'重载倒滑',916,93,73]]):[];
      for(const [start,name,x,r,height] of list){
        const t=this.cycle-start;
        if(t<0||t>1.44)continue;
        if(!m.seen.includes(name))m.seen.push(name);
        const y=s===3?366:s===1?440:522;
        this.attack={name,x,r,y,height,t};
        const id=[s,Math.floor(g.timer/g.pace/9),name].join('.');
        if(t>=1&&this.hitAt!==id){
          this.hitAt=id;this.impact=.28;
          g.emit('strike',{x,y:y-24});g.sound('staff_hit',.14);
          if(s===1){
            if(t>=1&&name==='尾钩横拖'){this.release=.42;g.az.onGround=false;g.note('断梁松了！落进下层护栏。');}
            continue;
          }
          if(Math.abs(p.x-x)<r&&p.y>y-height)g.hurt(height>120?2:1,height<=96);
        }
      }
    }
  }
  const api={Mine,migrate,empty,validRail,route,moveWood,weights,lanes,names,railY};
  if(typeof module==='object')module.exports=api;
  else root.MountainMine=api;
})(globalThis);
