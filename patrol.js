(function(root){
  'use strict';
  const node=typeof module==='object';
  const rooms=node?require('./story.js'):root.MountainRooms;
  const route=Object.keys(rooms).filter(id=>rooms[id].chapter===4);
  const last=id=>rooms[id].tasks.length-1;
  const phase=['清晨','午后','日暮','夜班'];
  const seasons=['春','夏','秋','冬'];
  const clamp=(v,max)=>Math.max(0,Math.min(max,v|0));
  const location=value=>route.includes(value?.room)?{room:value.room,x:Math.max(40,clamp(value.x,1170))}:null;
  class Patrol{
    constructor(saved){
      const p=saved?.patrol||{};
      this.clock=clamp(p.clock,1000000);
      this.firstRound=p.firstRound===true;
      this.completed=[1,3,7,15].includes(p.completed)?p.completed:0;
      this.season=clamp(p.season,this.completed===15?3:[0,1,3,7].indexOf(this.completed));
      this.other=location(p.other);
      this.work={};
      for(const [i,id] of route.entries()){
        const done=i<5?saved?.record?.repairs&(1<<i):i>=6?this.completed&(1<<(i-6)):false;
        this.work[id]=done&&!Number.isInteger(p.work?.[id])?last(id):clamp(p.work?.[id],last(id));
      }
    }
    get appointment(){return route[this.season+6];}
    get date(){return `${seasons[this.season]} · 第${Math.floor(this.clock/4)+1}日 · ${phase[this.clock%4]}`;}
    get next(){return (this.season+1)%4;}
    get ready(){return !!(this.completed&(1<<this.season));}
    open(g,id){
      const i=route.indexOf(id);
      if(i<0)return false;
      if(i>=6&&this.completed!==15&&id!==this.appointment)return false;
      if(id===g.room||g.visitedRooms.includes(id))return true;
      if(i<5)return !i||!!(g.record.repairs&(1<<(i-1)));
      if(i===5)return !!(g.record.repairs&8);
      return id===this.appointment&&!!(g.record.repairs&[2,1,8,16][this.season]);
    }
    arrive(g,id,qi,x){
      const saved={qi};
      if(x)saved.heroes=qi?[null,{x,y:rooms[id].y,ground:true}]:[{x,y:rooms[id].y,ground:true}];
      g.cleared=false;
      g.clearInput();
      g.loadRoom(id,this.work[id],saved);
    }
    leave(g,id,cost=1,alone=false){
      if(!this.open(g,id)||id===g.room)return;
      if(alone&&!this.other)this.other=location({room:g.room,x:g.follower.x});
      if(id===this.other?.room)this.other=null;
      this.clock+=clamp(cost,4);
      if(rooms[id].season!==undefined)this.season=rooms[id].season;
      this.arrive(g,id,g.qi);
    }
    swap(g){
      const target=this.other;
      this.other=location({room:g.room,x:g.player.x});
      this.arrive(g,target.room,!g.qi,target.x);
    }
    gather(g){
      if(!this.other)return;
      this.other=null;
      this.clock++;
      this.arrive(g,g.room,g.qi,g.player.x);
      g.note('交完手里的班，沿原路赶来了。');
    }
    handover(g){
      if(!this.ready||this.other||!['F04','F05'].includes(g.room))return;
      this.season=this.next;
      this.clock+=4-this.clock%4;
      if(this.completed===15)this.work[this.appointment]=0;
      g.save();
    }
    progress(g){
      const id=g.room,i=route.indexOf(id);
      this.work[id]=g.step;
      if(g.step!==last(id))return;
      if(i<5)g.record.repairs|=1<<i;
      if(i>=6)this.completed|=1<<(i-6);
      g.sound('quest_complete',.24);
    }
    finish(g){
      const next=g.area.next;
      if(next&&!g.visitedRooms.includes(next))return this.leave(g,next);
      if(g.room==='F05'&&!this.firstRound&&g.record.repairs===31){
        this.firstRound=true;
        g.cleared=true;
        g.save();
        return g.emit('end',{lines:['许守拙|五镇都接上班了。','七两|还有四件约好的事，我抄在背面了。']});
      }
      g.emit('itinerary');
    }
  }
  if(node)module.exports=Patrol;
  else root.YuPatrol=Patrol;
})(globalThis);
