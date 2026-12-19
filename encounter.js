(function(root){
  'use strict';
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const decks={
    river:['浪扑','卷潮','潜袭'],tide:['桥震','裂浪','回潮'],
    lock:['钳击','扫索','穿心扣'],tower:['镇压','焚线','落印'],
    stone:['撞肩','撼地','扑咬'],wing:['俯冲','掠地','落羽'],burrow:['破土','刨地','裂爪']
  };
  // Ground patrols never cross a step or a shaft. The two airborne encounters
  // use their own flight lanes, the river titan stays attached to its braces.
  const bounds={S01:[53,1085],S03:[140,1150],S05:[52,1228],S06:[530,827],S10:[55,616],S13:[50,1132]};
  class Encounter{
    constructor(g){
      const task=g.area.tasks[g.step];
      this.step=g.step;this.room=g.room;
      this.target={...task};
      this.kind=task.foe||({S03:'wing',S05:'wing',S06:'burrow',S10:'lock',S13:'lock'}[g.room]||'stone');
      this.bounds=bounds[g.room]||[62,1218];
      this.fixed=this.kind==='tide';
      this.face=g.player.x<task.x?-1:1;
      this.state='chase';
      this.clock=this.distance=this.round=0;
      this.floor=g.player.y;
      this.altitude=task.y-113;
      this.style=this.fixed?g.step-3:this.kind==='tower'?1:0;
    }
    releaseRing(previous){
      this.state='recoil';
      this.face=previous.face;
      this.target.x=this.from=previous.target.x;
      this.to=clamp(this.from-this.face*112,...this.bounds);
    }
    get name(){return decks[this.kind][this.style];}
    get focus(){
      const {x,y}=this.target;
      return {x,y:this.kind==='wing'?this.altitude:y-54};
    }
    flight(){
      if(this.kind!=='wing')return;
      const k=this.state==='hit'?1:this.state==='wind'?(this.progress-.62)/.38:
        this.state==='rest'?1-this.clock/.4:0;
      const u=clamp(k,0,1),dive=u*u*(3-2*u);
      let high=this.target.y-113;
      if(this.second&&this.state==='wind'){
        const rise=clamp(this.progress/.5,0,1);
        high+=(this.chainHeight-high)*(1-rise*rise*(3-2*rise));
      }
      this.altitude=high+((this.zone?.y??this.target.y)-(this.style===1?33:51)-high)*dive;
    }
    get progress(){return this.state==='chase'?0:this.state==='wind'?this.clock/this.wind:1+this.clock;}
    get label(){
      if(this.state==='chase')return this.fixed?'蓄潮':'追击';
      if(this.state==='recoil')return '铜环脱落';
      if(this.state==='rest')return '破绽';
      return (this.second?'连击 · ':'')+this.name;
    }
    start(g,chain=0){
      const p=g.player,x=this.target.x;
      this.chainHeight=this.altitude;
      this.clock=0;this.state='wind';this.chain=chain;this.second=chain>0;
      if(chain)this.style=(this.style+1)%3;
      this.wind=(chain?.59:[.84,.91,.77][this.style])*(g.heavy?1.15:1)*(this.rage?.86:1);
      this.face=Math.sign(p.x-x)||this.face;
      this.locked=false;
      this.aim(g);
    }
    aim(g){
      const p=g.player,x=this.target.x,sign=this.face;
      const radius=(g.heavy?1.25:1)*[76,142,61][this.style];
      const reach=(g.heavy?1.18:1)*[84,17,142][this.style];
      const follow=this.style===2||this.fixed||(this.kind==='tower'&&this.style===0);
      const predict=this.style===2?p.vx*.16:0;
      let cx=clamp(follow?p.x+predict:x+sign*reach,28,1252),y=this.target.y;
      if(this.kind==='wing'){
        // Stay on the takeoff tier when the player jumps over a sweep.
        const decks=g.solids();
        const under=decks.filter(f=>p.x>=f.x-12&&p.x<=f.x+f.w+12);
        const closest=list=>list.reduce((a,b)=>Math.abs(b.y-this.floor)<Math.abs(a.y-this.floor)?b:a);
        const deck=closest(under.length?under:decks);
        y=deck.y;
        cx=clamp(cx,deck.x+7,deck.x+deck.w-7);
      }
      this.zone={x:cx,y,r:radius,h:[76,37,113][this.style]};
      this.from=x;
      const forward=this.style===1||this.fixed?0:clamp(sign*(cx-x)-71,0,153);
      this.to=clamp(x+sign*forward,...this.bounds);
    }
    parry(g){
      this.state='rest';this.clock=0;this.connected=true;
      g.foeStun=g.heavy?.46:.36;
      g.player.counter=.78;
      g.player.blockHit=.25;
      g.emit('parry',{x:g.player.x+g.player.face*38*g.personScale,y:g.player.y-63*g.personScale});
      g.sound('lantern_ignite',.28);
    }
    tick(g,dt){
      const p=g.player,x=this.target.x,dx=p.x-x,dist=Math.abs(dx);
      this.rage=g.mode>0&&g.foeHits*2>=g.foePower;
      if(g.down||g.foeStun>0)return;
      if(p.onGround)this.floor=p.y;
      this.clock+=dt/g.pace;
      if(this.state==='recoil'){
        const k=clamp(this.clock/.46,0,1);
        this.target.x=this.from+(this.to-this.from)*(1-(1-k)**3);
        if(k===1){this.state='chase';this.clock=0;}
        return;
      }
      if(this.state==='chase'){
        this.face=Math.sign(dx)||this.face;
        if(!this.fixed){
          const speed=[116,189,226,260][g.mode]*(this.rage?1.24:1)*(this.kind==='wing'?1.15:g.heavy?.81:1);
          const stride=Math.min(speed*dt,Math.max(0,dist-(g.heavy?103:84)));
          this.target.x=clamp(x+stride*this.face,...this.bounds);
          this.distance+=Math.abs(this.target.x-x);
        }
        if(this.clock<.16)return;
        if(this.fixed||dist<=(this.style===2?251:153)+(g.heavy?35:0))this.start(g);
        else if(this.clock>1.55){
          this.style=2;
          this.start(g);
        }
        return;
      }
      if(this.state==='wind'){
        // Commit before the hit. Nothing follows a dodge after this point.
        if(!this.locked){
          this.face=Math.sign(dx)||this.face;
          this.aim(g);
          if(this.progress>=.43)this.locked=true;
        }
        // Start the lunge as the final wind-up cel leaves the ground. Reach
        // the locked position at contact, including on a successful parry.
        const lunge=clamp((this.progress-.82)/.18,0,1);
        this.target.x=this.from+(this.to-this.from)*lunge*lunge*(3-2*lunge);
        if(this.progress<1)return;
        this.state='hit';this.clock=0;this.connected=false;
        const {x:cx,y,r,h}=this.zone;
        g.emit('impact',{x:cx,y,r,h,kind:this.kind,style:this.style,water:g.room[0]==='R',heavy:g.heavy});
        g.sound(this.kind==='lock'?'lever_pull':'staff_swing',.23);
        if(!g.mine.data.seen.includes(this.name))g.mine.data.seen.push(this.name);
      }
      if(this.state==='hit'){
        const {x:cx,y,r,h}=this.zone;
        const sameLevel=this.kind!=='wing'||!p.onGround||Math.abs(p.y-y)<24;
        if(!this.connected&&sameLevel&&Math.abs(p.x-cx)<=r&&p.y>=y-h&&p.y<=y+48){
          this.connected=true;
          if(this.style!==1&&p.parry>0&&p.onGround&&g.canGuard)return this.parry(g);
          const shields=Number(!!(g.record.defense&8))+Number(!!g.night.plans.at(-1)?.beacon);
          if(g.area.chapter===3&&shields>(this.shieldsUsed||0)&&!p.invincible&&!(this.style!==1&&g.canGuard)){
            this.shieldsUsed=(this.shieldsUsed||0)+1;g.emit('stepLight',{x:p.x,y:p.y-60});
          }else g.hurt(g.mode>=2&&(g.heavy||this.rage)&&!this.second?2:1,this.style!==1);
        }
        if(this.clock<.18)return;
        const extra=g.mode===3&&this.rage?2:g.mode>0&&(g.heavy||g.mode>1||(this.rage&&this.round%2===1))?1:0;
        if(this.chain<extra){
          this.start(g,this.chain+1);
        }else{
          this.state='rest';this.clock=0;
        }
        return;
      }
      if(this.clock>=(g.heavy?1.12:.65)*(this.rage?.82:1)){
        this.state='chase';this.clock=0;this.round++;
        this.style=(this.style+1)%3;
      }
    }
  }
  if(typeof module==='object')module.exports=Encounter;
  else root.YuEncounter=Encounter;
})(globalThis);
