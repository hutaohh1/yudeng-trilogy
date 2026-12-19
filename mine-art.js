(function(){
  'use strict';
  const {sin,cos,PI}=Math;
  const unit=x=>Math.max(0,Math.min(x,1)),ease=x=>unit(x)**2*(3-2*unit(x)),fract=x=>x-Math.floor(x);
  const gold='255,165,56',ice='133,240,225';
  const frontAxle=[118,118,119,119,119,120,121,121,128,125,125,125,120,120,117,117];
  const grips=[[18,33],[21,33],[23,32],[19,29],[20,36],[17,42],[13,45],[13,47],
    [12,55],[15,51],[15,53],[18,52],[20,51],[20,37],[19,33],[18,32]];
  class MinePainting extends MountainPainting{
    print(text,x,y,color='#fff2c9',size=18){
      const c=this.c;
      c.save();c.font=`bold ${size}px Microsoft YaHei`;c.textAlign='center';
      c.lineWidth=4;c.strokeStyle='#0f1619dd';c.lineJoin='round';
      c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);c.restore();
    }
    sprite(id,x,y,w,h,rotation=0){
      const c=this.c;
      c.save();c.translate(x,y);c.rotate(rotation);
      c.drawImage(this.images[id],-w/2,-h/2,w,h);c.restore();
    }
    hoist(x,top,bottom){
      for(let y=top;y<bottom;y+=198){
        const h=Math.min(198,bottom-y);
        this.c.drawImage(this.images.S09,843,70,8,h,x-4,y,8,h);
      }
    }
    platform({x,y,w}){
      const c=this.c;
      // The outside ends are tied to the two wall chains in the painting.
      this.hoist(x===0?x+w-37:x+37,26,y+12);
      for(const px of [x+24,x+w/2,x+w-24]){
        c.drawImage(this.images.props,1165,260,36,143,px-11,y-92,22,96);
      }
      for(let j=0;j<2;j++){
        const length=w/2-24;
        for(const height of [39,78]){
          const path=Array.from({length:19},(_,i)=>[x+24+j*length+length*i/18,y-height+sin(PI*i/18)*10]);
          this.line(path,'#231912',5);this.line(path,'#b59367',2);
        }
        c.save();c.beginPath();c.rect(x+w*j/2,y-23,w/2,120);c.clip();
        this.prop('wood_dock',x+w*(.25+j*.5)+(j?-7:7),y+91,111,j?-1:1,w/2+16);
        c.restore();
      }
    }
    cage(y,front=false){
      const c=this.c,[u,v,w,h]=layerRects.cage;
      // Row 186 is the walking surface. The lip and lintel belong in front
      // of the passenger, while the interior and far post stay behind.
      c.save();
      c.translate(610,y);c.scale(.81,1);
      if(front){
        c.beginPath();c.rect(-112,-1,224,24);c.rect(-112,-186,224,34);
        c.rect(-112,-152,30,151);c.clip();
      }
      c.drawImage(this.images.layers,u,v,w,h,-112,-186,w,h);
      c.restore();
    }
    shaftFront(g){
      const m=g.mine,y=m.data.cage;
      if(g.step===6&&m.release&&g.az.onGround)this.cage(y,true);
      if(g.step!==4)return;
      const ready=Math.abs(y-583)<=13;
      this.line([[659,y+4],[680,y+4]],ready?'#a2ffe3':'#e8ac54',4);
      this.line([[683,587],[703,587]],'#fff4d9',4);
      this.print(`${Math.round(Math.abs(y-583))} 寸`,610,Math.min(690,y+46));
    }
    sentry(g){
      const m=g.mine,{x,y,phase,close}=m.sentry;
      const drop=y-146;
      this.hoist(x,26,y-53);
      this.sprite('wheel',x,28,39,39,(451-x-drop)/18);
      this.shadow(x,366,49,.7*ease((y-220)/146));
      const unfold=g.step<3?ease(drop/87):1;
      if(unfold<1||close>0){
        const k=close||1-unfold;
        this.motion('M32',.48+.52*k,x,y,1,.86);
      }else this.motion('puppet-lock',phase,x,y,1,.64);
    }
    shaft(g){
      const s=g.step,m=g.mine,d=m.data,c=this.c,t=this.time;
      c.drawImage(YuEnvironment.source(this,'shaft'),0,0);
      YuEnvironment.draw(this,g,'shaft');
      const y=d.cage;
      for(const x of [536,684]){
        this.hoist(x,31,y-168);
        this.sprite('wheel',x,31,58,58,(y-500)*.037);
      }
      const weight=148+(635-y)*.32;
      this.line([[536,9],[201,9],[180,31],[180,weight-16]],'#4a2f20',6);
      this.line([[536,8],[201,8],[179,31],[179,weight-16]],'#b7995c',2);
      this.sprite('chest',180,weight,72,40);
      this.sprite('wheel',198,34,91,91,-(y-500)*.024);
      this.sentry(g);
      this.cage(y);
      g.solids().forEach(f=>this.platform(f));
      this.shadow(m.boxX,366,45,.86);
      this.sprite('chest',m.boxX,344,71,44);
      this.sprite('wheel',483,304,94,94,-y*.022);
      this.prop('lever',446,366,69);
      c.drawImage(this.images.S08,164,230,11,40,274,32,8,149);
      const lure=s===3&&m.pending?ease(1-m.pending.time/.64):s>=4?1:0;
      const sway=g.lowMotion?0:-.28*sin(PI*lure)+.038*sin(t*2.17);
      const f=g.qiBody,z=g.scaleAt(f.x),pull=unit(1-(f.pull||0)/.78);
      const [handX,handY]=grips[Math.min(15,Math.floor(pull*16))];
      const palm=[f.x+f.face*handX*z,f.y-handY*z];
      const take=ease((pull-.05)/.16)*(1-ease((pull-.75)/.18));
      if(s<=3||s===4&&f.pull){
        const grip=s>=3?take:0;
        const tipX=296+grip*(palm[0]-296),tipY=319+grip*(palm[1]-319);
        const ax=278-54*sin(sway),ay=179+54*cos(sway);
        const length=Math.hypot(tipX-ax,tipY-ay);
        c.save();c.translate(ax,ay);c.rotate(Math.atan2(ax-tipX,tipY-ay));
        c.drawImage(this.images.S09,843,70,8,98,-2,0,4,length);
        c.drawImage(this.images['art-home-lamp'],637,78,19,33,-6,length-6,12,21);
        c.restore();
      }
      c.save();c.translate(278,179);c.rotate(sway);
      this.prop('lantern_on',0,59,59);
      this.flame(0,38,138,0,.4+1.8*lure);
      c.restore();
      const line=[],endX=g.az.x+12*g.az.face,endY=g.az.y-68;
      const grip=s>=5?take:0;
      const startX=473+(palm[0]-473)*grip,startY=292+(palm[1]-292)*grip;
      if(grip)this.line([[473,292],palm],'#703c23',4);
      for(let i=0;i<=30;i++){
        const u=i/30;
        const pulse=g.lowMotion?0:sin(t*16-u*6)*12*m.signal;
        line.push([startX+u*(endX-startX),startY+(endY-startY)*u+sin(u*PI)*(45-27*grip+pulse)]);
      }
      this.line(line,'#2e1714',3.5);this.line(line,'#b7663a',1.6);
      if(s===1){
        const drop=m.release?1-m.release/.42:0;
        c.save();c.translate(689,440+182*drop*drop);c.rotate(1.39*drop);
        this.prop('wood_dock',61,47,57,1,157);
        c.restore();
      }
    }
    gear(x,y,r,angle,solid=false){
      const c=this.c;
      c.save();c.translate(x,y);c.rotate(angle);
      c.drawImage(this.images['art-wick-gears'],solid?256:0,0,256,256,-r,-r,2*r,2*r);
      c.restore();
    }
    memory(g){
      const c=this.c,glass=g.mine.data.glass;
      const [u,v,w,h]=layerRects.lattice;
      c.save();c.translate(813,300);c.globalCompositeOperation='multiply';
      for(const [i,n] of glass.entries()){
        const x=30*(n-1.5)+(g.lowMotion?0:4*sin(1.8*this.time+i));
        c.globalAlpha=.32+.15*cos(this.time*2+i);
        if(i===0)c.drawImage(this.images['river-relics'],768,0,256,256,x-54,-100,108,92);
        if(i===1)c.drawImage(this.images.layers,u,v,w,h,x-51,-38,102,77);
        if(i===2)c.drawImage(this.images['art-wick-gears'],512,0,64,82,x-28,12,56,72);
      }
      c.restore();
    }
    wick(g){
      const c=this.c,t=this.time,m=g.mine,s=g.step,bg=YuEnvironment.source(this,'wick');
      c.drawImage(bg,0,0);
      YuEnvironment.draw(this,g,'wick');
      const undo=s<=8?0:g.lowMotion?1:ease((g.roomTime-(g.releasedAt[8]??-1)-.12)/.53);
      const drive=t*.31+undo*1.32;
      // The foreground ribbon crosses the rightmost gear. Put it back after
      // turning the three wheels behind it, not over the playable ledges.
      for(const [x,y,r,angle] of [[395,700,129,drive],[617,749,102,-drive*1.26],[893,766,191,drive*.68]]){
        c.save();c.beginPath();c.arc(x,y,r*.97,0,PI*2);c.clip();
        c.drawImage(bg,722,542,89,57,x-r,y-r,r*2,r*2);
        this.gear(x,y,r,angle,true);
        c.restore();
      }
      c.drawImage(this.images['art-wick-gears'],0,256,938,180,258,540,938,180);
      if(s>=4)this.memory(g);
      const retract=s<=2?0:g.lowMotion?1:ease((g.roomTime-(g.releasedAt[2]??-1))/.38);
      if(s>=2&&retract<1){
        const front=m.wheelFront,roll=s===2?m.sweep:2.5*g.releasedAt[2]/g.pace;
        const x=452+77*cos(roll)*(1-retract),y=404+75*ease(sin(roll)/.42)+150*retract;
        c.save();
        c.beginPath();c.rect(0,0,1280,506);c.clip();
        if(!front)c.globalAlpha=.67;
        this.gear(452,497+78*retract,66,-roll*.8-retract);
        c.translate(452,497);c.rotate(Math.atan2(y-497,x-452));
        c.drawImage(bg,369,506,133,31,0,-8,Math.hypot(x-452,y-497),16);
        c.restore();
        c.save();c.beginPath();c.rect(0,0,1280,506);c.clip();
        this.gear(x,y,42,roll*1.7+retract*1.3);
        if(front)this.flame(x,y,82,0,1.26);
        c.restore();
      }
      for(const [i,{x,y,w}] of g.solids().entries()){
        if(!i){
          // Light the actual tread without duplicating the skyline above it.
          c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.52;
          c.drawImage(bg,x,y,w,5,x,y,w,5);c.restore();
          this.gear(x+w-9,y+15,13,0,true);
          continue;
        }
        if(y<500)for(const pin of [x+24,x+w-24]){
          c.save();c.translate(pin,y+8);c.rotate(PI/2);
          c.drawImage(bg,383,506,152,30,0,-9,548-y,18);
          c.restore();
          this.gear(pin,550,23,drive*2.5);
        }
        c.drawImage(bg,355,506,w,31,x,y,w,31);
        for(const pin of [x+9,x+w-9])this.gear(pin,y+15,13,0,true);
      }
      if(s>=8){
        c.drawImage(bg,410,506,177,31,1016,367,177,27);
        this.gear(1105,372,59,undo*PI*.78);
        this.gear(1179,393,25,-undo*PI*1.91);
        this.flame(1105,372,66,0,.48+sin(PI*undo));
      }
      this.flame(187,490,130,t*.1);
    }
    cart({x,y,angle=0,scale=.61,face=-1,brake=0}){
      if(!brake&&face===-1&&angle<-.047){
        const u=unit((x-600)/563),c=this.c;
        c.save();c.translate(x,y);c.rotate(angle);
        this.motion('cart-wall',u,0,0,face,scale);
        c.restore();
        return;
      }
      const c=this.c,id=brake?'cart-brake':'cart-walk',a=actionSheets[id];
      const travel=x*face/scale;
      const u=brake||fract(-travel/260);
      const n=Math.min(15,Math.floor(u*16)),f=a.frames[n];
      c.save();c.translate(x,y);c.rotate(angle);c.scale(scale*face,scale);
      this.motion(id,u,0,0);
      // Rotate just the spokes. The lit rim, leg joints and hub follow the
      // vertical travel of each hand-painted suspension pose.
      c.scale(a.scale,a.scale);
      const sy=f.y+(brake?111:110),sx=320*(n%4)+(brake?frontAxle[n]:109);
      for(const px of [sx,sx+(brake?94:97)]){
        c.save();c.translate(px-f.x-f.anchor,sy-f.y-f.h);c.rotate(travel/24);
        c.beginPath();c.arc(0,0,27,0,2*PI);c.clip();
        c.drawImage(this.images[id],px-28,sy-28,56,56,-28,-28,56,56);
        c.restore();
      }
      c.restore();
    }
    signal(g){
      const c=this.c,m=g.mine;
      const k=g.lowMotion?0:sin(this.time*2.87)*.038;
      c.save();c.translate(945,213);c.rotate(k);
      if(m.braking)c.filter='grayscale(1) brightness(1.85)';
      c.drawImage(this.images['art-works'],256,256,256,256,-32,0,64,64);
      c.restore();
      if(m.braking){
        this.glow(945-36*k,251,58,'195,245,255',.67);
        this.print('白灯 · 急停',945,298,'#dcfff8',16);
      }
    }
    crane(x,top){
      const c=this.c,rail=MountainMine.railY(x)+14;
      const h=Math.min(50,top-rail+8);
      for(let y=rail;y<top-h+8;y+=18){
        const len=Math.min(18,top-h+8-y);
        c.drawImage(this.images.S08,164,230,11,len,Math.round(x-5),Math.round(y),11,len);
      }
      c.drawImage(this.images['art-works'],0,0,256,256,x-h*.5,top-h+8,h,h);
    }
    shoe(part,a){
      if(!a||a.height>96||a.t<.53||a.t>=1.38||part.i!==(a.name==='铁足扫台'?2:0))return;
      const c=this.c,extension=ease((a.t-.53)/.47)-ease((a.t-1)/.38);
      const x=part.x,y=part.y;
      const angle=(part.i?-1:1)*1.26*(1-extension);
      const reach=a.y-y+2,fold=ease((a.t-.53)/.21)*(1-ease((a.t-1.18)/.2));
      c.save();c.translate(x,y);c.rotate(angle);c.scale(fold,fold);
      c.drawImage(this.images.S08,164,230,11,37,-5,0,10,reach-64);
      c.drawImage(this.images['art-works'],0,0,256,256,-38,reach-76,76,76);
      this.sprite('wheel',0,0,28,28,-angle*2);
      c.restore();
      if(a.t>1)this.ink(7,x-Math.sin(angle)*reach,y+Math.cos(angle)*reach,86,46,1-ease((a.t-1)/.2));
    }
    copperTrain(g){
      const m=g.mine,d=m.data,s=g.step;
      if(s===0){
        this.signal(g);
        for(const part of m.train()){
          if(part.face===1)this.shoe(part,m.attack);
          this.cart(part);
          if(part.brake>0&&part.brake<.86&&!g.lowMotion){
            this.ink(5,part.x-40,part.y+5,91,32,.76*sin(PI*part.brake/.86),part.angle);
          }
        }
        return;
      }
      if(s<7)return;
      const phase=m.brakePhase,n=d.parked.length;
      for(const [i,x] of MountainMine.lanes.entries()){
        const index=d.parked.indexOf(i),moving=m.roll>0&&index===n-1;
        const color=index>=0?'#aef5dc':d.damaged===i?'#ff8962':'#ffdb99';
        if(!m.roll)this.print(`${MountainMine.names[i]}坡 · ${index>=0?(index+1)+' 痕':d.rails[i]+' 木'}`,x,304,color,17);
        if(index>=0&&!moving)this.cart({x,y:416,brake:1});
      }
      const waiting=381;
      if(n<3){
        const ready=g.lowMotion?1:ease((phase-.44)/.56);
        const x=waiting-469*(1-ready);
        this.cart({x,y:416,brake:unit((ready-.83)/.17)});
        if(!m.roll){
          this.crane(x,338);
          this.print(`${n+1} 痕  ·  簧压 ${MountainMine.weights[n]} 格`,waiting,191);
          this.print(s===8?(m.railOpen?'可接轨':'绕行中'):'制动爪托车',waiting,215,'#d9fff9',17);
        }
      }
      if(m.roll){
        const dest=MountainMine.lanes[d.parked.at(-1)];
        const lift=ease(phase/.21)-ease((phase-.73)/.2);
        const x=waiting+(dest-waiting)*ease((phase-.19)/.55);
        const y=416-94*lift-(g.lowMotion?0:2*sin(PI*unit((phase-.93)/.07)));
        this.crane(x,y-78-36*ease((phase-.9)/.1));
        this.cart({x,y,brake:1-.62*lift});
      }
      if(s===10||s===11){
        this.actor('A06_2',1101,540,98,1,undefined,-1.13);
        this.line([[997,446],[1192,524]],'#37211b',23);
        this.line([[998,437],[1193,515]],'#e8ab53',4);
      }
    }
    lockWheel(g){
      const m=g.mine,dt=g.roomTime-(g.releasedAt[10]??-10);
      const turn=g.step<=10?0:g.lowMotion?1:ease(dt/.54);
      const press=g.lowMotion?0:sin(PI*unit(m.impact/.28));
      this.sprite('wheel',640,420,49,49,-.36*m.data.pries-.1*press-1.62*turn);
      this.glow(640,442,47,ice,(.24+.13*press)*(1-turn));
    }
    railStrike(g){
      const a=g.mine.attack;
      if(!a)return;
      const {x,y,r,height,t}=a,c=this.c,wind=unit(t),hit=unit((t-1)/.44);
      if(height>100){
        // The chain pays out from the return rail, with the beak touching
        // the deck on the same tick that the falling strike becomes live.
        const drop=ease((t-.51)/.49)*(1-ease(hit));
        const drift=g.lowMotion?0:34*(1-drop)*sin(PI*wind*1.36);
        const rail=g.mine.bridge?31:MountainMine.railY(x)+9;
        const tip=rail+90+(y-rail-90)*drop;
        const tilt=Math.atan2(-drift,tip-rail);
        c.save();c.translate(x,rail);c.rotate(tilt);
        const length=Math.hypot(drift,tip-rail);
        for(let j=0;j<length-69;j+=32){
          const h=Math.min(32,length-69-j);
          c.drawImage(this.images.S08,164,230,11,h,-5,j,10,h);
        }
        c.drawImage(this.images['art-works'],0,0,256,256,-41,length-82,82,82);
        c.restore();
        this.sprite('wheel',x,rail,36,36,drop*4);
      }
      // Light up only the actual tread in range. The two hot edges advance
      // inward, leaving the character and the escape route unobscured.
      c.save();
      c.beginPath();c.rect(x-r,y-10,2*r,22);c.clip();
      c.globalCompositeOperation='screen';
      const heat=c.createLinearGradient(0,y-10,0,y+12);
      heat.addColorStop(0,'#e4571200');heat.addColorStop(.46,'#ff5b19');heat.addColorStop(1,'#ae200000');
      c.globalAlpha=(.53+.39*wind)*(1-hit);c.fillStyle=heat;c.fillRect(x-r,y-10,2*r,22);
      c.restore();
      for(const sign of [-1,1]){
        const edge=x+sign*r;
        this.ink(7,edge,y,31,28,.94*(1-hit),.4*sign);
        if(g.lowMotion)continue;
        this.ink(1,edge-sign*r*wind*.5,y-1,wind*r*1.36,19,.94*(1-hit),0,sign);
        this.ink(7,edge-sign*wind*r,y-2,58+30*wind,38,.72*(1-hit),wind*2);
        if(hit){
          const h=(height>100?112:height*1.18)*sin(Math.sqrt(hit)*PI);
          this.ink(2,x+sign*r*hit*.67,y-h*.43,r*1.43,h,.95*(1-hit),.32*sign,sign);
        }
      }
      if(hit&&!g.lowMotion){
        this.embers(x,y,r*1.27,hit,32,'#ffc674');
        this.ink(7,x,y-8,2.4*r,1.15*r,(1-hit)**2);
      }
    }
    mineEffects(g){
      const a=g.mine.attack;
      if(!a)return;
      const {x,y,height,name}=a;
      const top=y-Math.min(height+26,286);
      const near=Math.abs(g.player.x-x)<90&&g.player.y-148<top;
      this.print(name,x,near?Math.min(top,g.player.y-168):top,a.t>=1?'#fff0bb':'#ffad65',17);
    }
  }
  window.MinePainting=MinePainting;
})();
