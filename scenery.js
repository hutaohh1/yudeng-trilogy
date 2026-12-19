(function(){
  'use strict';
  const {sin,cos,PI}=Math, tau=2*PI;
  const unit=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>unit(x)**2*(3-2*unit(x));
  const fract=x=>x-Math.floor(x);
  class Painting{
    constructor(canvas,images){
      this.c=canvas.getContext('2d',{alpha:false});
      this.images=images;
    }
    glow(x,y,r,color='255,159,40',power=.5,ratio=1){
      const c=this.c;
      c.save();
      c.translate(x,y);c.scale(1,ratio);
      c.globalCompositeOperation='screen';
      c.globalAlpha*=unit(power);
      const brush=c.createRadialGradient(0,0,0,0,0,r);
      for(const [at,a] of [[0,1],[.28,.52],[.65,.13],[1,0]]) brush.addColorStop(at,`rgba(${color},${a})`);
      c.fillStyle=brush;c.fillRect(-r,-r,2*r,2*r);c.restore();
    }
    line(points,color,w=1,alpha=1){
      const c=this.c;
      c.save();c.globalAlpha*=unit(alpha);c.strokeStyle=color;c.lineWidth=w;
      c.lineCap='round';c.lineJoin='round';c.beginPath();
      for(const [x,y] of points)c.lineTo(x,y);
      c.stroke();c.restore();
    }
    ring(x,y,r,h,color,power=1,width=1,start=0,end=tau){
      const c=this.c;
      c.save();c.globalAlpha*=unit(power);c.strokeStyle=color;c.lineWidth=width;
      c.beginPath();c.ellipse(x,y,r,h,0,start,end);c.stroke();c.restore();
    }
    layer(id,dx=0,dy=0,angle=0,px,py,sx=1,sy=1){
      const [u,v,w,h,x,y]=layerRects[id],c=this.c;
      px??=x+w/2;py??=y+h/2;
      c.save();c.translate(px+dx,py+dy);c.rotate(angle);c.scale(sx,sy);
      c.drawImage(this.images.layers,u,v,w,h,x-px,y-py,w,h);c.restore();
    }
    mist(id,x,y,width,height,opacity){
      const [u,v,w,h]=layerRects['mist'+id],c=this.c;
      c.save();c.globalAlpha*=unit(opacity);
      c.drawImage(this.images.layers,u,v,w,h,x-width/2,y-height/2,width,height);
      c.restore();
    }
    flame(x,y,r,phase,amount=1){
      const t=this.time+phase, f=amount*(.28+.06*sin(t*4)+.052*sin(t*7.7)+.03*sin(t*15));
      this.glow(x,y,r,'255,160,43',f);
      this.glow(x+sin(7*t)*1.7,y+2*cos(t*6),r*.23,'255,209,88',f*1.66,1.2);
    }
    dust(x,y,w,h,count,color,speed=1){
      const c=this.c,t=this.time;
      c.save();c.fillStyle=color;
      for(let i=0;i<count;i++){
        const u=fract(i*.6717+t*(.069+fract(i*.731)*.18)*speed),s=.7+fract(i*.511)*2;
        c.globalAlpha=(.45+.25*sin(7*i+t*3))*sin(u*PI);
        c.fillRect(x+fract(i*.618)*w+14*sin(t*1.4+i),y+u*h,s,s*1.37);
      }
      c.restore();
    }
    water(bg){
      const c=this.c,t=this.time;
      for(const [x,y,w,h] of [[0,652,1280,68],[87,336,239,26],[454,335,138,23],[0,372,139,52],[709,355,219,26]]){
        for(let i=0;i<h;i+=2){
          const dx=sin(t*2.6+i*.46)*2.95+sin(i*.73-t*4.5)*1.65;
          c.drawImage(bg,x+6+dx,y+i,w-12,2,x+6,y+i,w-12,2);
        }
      }
      this.layer('prowBase');
      this.layer('prow',0,sin(2.2*t)*.55,sin(2.2*t)*.0062,584,475);
    }
    well(g,bg){
      const c=this.c,m=g.mine,t=this.time;
      const air=m.echoAge(1);
      const wind=air<0?0:g.lowMotion?(m.data.rung===2?.57:0):
        1.08*sin(9.1*air)*Math.exp(-2.44*air)*(1-smooth((air-1.3)/.46));
      // Hang the silk by its knot, on the lower eyelet of the painted lamp.
      c.save();c.translate(445,292);c.rotate(.143-wind+(g.lowMotion?0:.08*sin(t*2.3)));
      c.drawImage(this.images['art-home-lamp'],637,78,19,33,-7,-1,25,44);
      c.restore();
      if(!m.echo)return;
      for(const [i,x] of [480,601,722].entries()){
        const age=m.echoAge(i);
        if(age<0||age>.78)continue;
        const u=age/.78;
        const tremor=g.lowMotion?0:1.92*sin(age*59)*Math.exp(-7*age);
        // Only the centre flexes. Leave the four pins and perimeter in place.
        c.save();c.translate(x,267);
        c.beginPath();c.roundRect(4,4,96,98,21);c.clip();
        if(tremor)c.drawImage(bg,x,267,104,106,tremor*.4,tremor,104,106);
        c.globalCompositeOperation='lighter';
        if(g.lowMotion){
          c.globalAlpha=.44;
          c.drawImage(bg,x,267,104,106,0,0,104,106);
        }else{
          const front=148*smooth(u*1.5)-18;
          for(let j=4;j<100;j+=3){
            c.globalAlpha=(1-smooth(u))*(.22+.79*Math.exp(-(((j-front)/23)**2)));
            c.drawImage(bg,x+j,267,3,106,j,0,3,106);
          }
        }
        c.restore();
      }
      const dust=m.echoAge(0);
      if(!g.lowMotion&&dust>=0&&dust<1.09){
        c.save();
        for(let i=0;i<63;i++){
          const u=unit((dust-.23*fract(i*.7143))/(.47+.38*fract(i*.381)));
          if(!u||u===1)continue;
          const x=481+fract(i*.617)*101+u*(11*sin(i*3.7)+7*u);
          const size=1.1+2.9*fract(i*.827);
          c.globalAlpha=.86*sin(PI*u)**.57;
          c.drawImage(bg,488+i%4,273+i%6,4,5,x,370+u*u*115,size,size*1.3);
        }
        c.restore();
      }
    }
    mineGate(g,bg){
      const c=this.c,after=g.room==='F03'||g.step>=14;
      const elapsed=g.releasedAt[13]==null?Infinity:g.roomTime-g.releasedAt[13];
      const open=!after?0:g.lowMotion?1:smooth((elapsed-.16)/1.48);
      const settle=after&&!g.lowMotion?.016*sin(PI*unit((elapsed-1.64)/.16)):0;
      const rise=Math.round((open-settle)*248);
      if(rise){
        // The gate slides behind its masonry arch. The side gallery of the
        // same painting supplies the dark track beyond the bars.
        c.save();c.beginPath();
        c.ellipse(1124,300,81,83,0,PI,tau);
        c.lineTo(1205,465);c.lineTo(1043,465);c.closePath();c.clip();
        c.drawImage(bg,79,204,207,268,1043,217,162,248);
        c.fillStyle='#0a1019a0';c.fillRect(1043,217,162,248);
        if(rise<248)c.drawImage(bg,1043,217+rise,162,248-rise,1043,217,162,248-rise);
        c.restore();
      }
      this.layer('pulley',0,0,-rise/27,1228,170);
    }
    street(g){
      const c=this.c,t=this.time;
      const angle=.17*sin(t*2.8)+.038*sin(t*4.5);
      this.layer('streetLanternBase');
      this.layer('streetLantern',0,0,angle,1174,222);
      this.flame(1174-angle*39,260,108,1,1.28);
      // The shadow pauses by the door. Only the translucent panes show it.
      const k=fract((t+1.2)/8.4);
      const dx=117*smooth(k*2.8)-109*smooth((k-.59)*2.6);
      const [u,v,w,h]=layerRects.windowFigure;
      c.save();c.beginPath();c.rect(0,410,89,78);c.clip();
      c.globalAlpha=.66;
      c.drawImage(this.images.layers,u,v,w,h,dx-74,421+sin(t*6)*1.7,56,153);
      c.globalAlpha=1;this.layer('lattice');
      c.restore();
      const echo=g.step===1?g.timer:-1;
      for(const [i,x] of [61,604,821,1072].entries()){
        const f=unit((echo-i*.34)*1.5);
        if(f>0 && f<1)this.glow(x,[451,383,389,336][i],82,'255,185,74',.69*sin(PI*f));
      }
    }
    page(id,offset){
      const t=this.time+offset;
      const lift=(.5+.5*sin(t*2.35))**3*(.68+.32*cos(7*t));
      const [,,w,h,x,y]=layerRects[id];
      this.layer(id+'Base');
      this.layer(id,0,0,-.20*lift,x+w*.16,y+h-5,1,1+.53*lift);
    }
    bridge(g){
      const t=this.time,c=this.c;
      this.layer('flagBase');
      const [u,v,w,h,x,y]=layerRects.flag;
      for(let i=0;i<w;i+=3){
        const offset=i/w*(sin(7*t-.076*i)*7+sin(t*4-i*.035)*4);
        c.drawImage(this.images.layers,u+i,v,3,h,x+i,y+Math.round(offset),3,h);
      }
      const k=g.step>2?1:g.progress;
      this.layer('basketBase');
      const dx=k*132,dy=24*k;
      this.line([[1004+dx,172],[1004+dx,209+dy]],'#271d19',5);
      this.line([[1005+dx,172],[1005+dx,209+dy]],'#bc8246',1);
      this.layer('basket',dx,dy,(.11-.092*k)*sin(2.56*t),1004,197);
      this.layer('capstan',0,0,-k*5+sin(t*2.56)*.061);
    }
    lift(g){
      const d=g.cageY-397;
      this.layer('cageBase');
      for(const x of [544,554,679,692]){
        this.line([[x,210],[x,223+d]],'#201914',4);
        this.line([[x,210],[x,223+d]],'#ab8559',.9);
      }
      this.layer('cage',0,d);
      if(g.step>=1 && g.step<=3){
        for(let i=0;i<24;i++){
          const p=fract(i*.327+this.time*.84),x=776+cos(i*7)*46,y=419-33*sin(PI*p);
          this.line([[x,y],[x+4,y+2]],'#997452',3,sin(p*PI));
        }
      }
    }
    shadowLamp(g){
      const c=this.c,t=this.time,dx=sin(t*1.74)*5;
      this.layer('globeBase');
      c.save();
      c.translate(625+dx,247);c.rotate(dx*.004);
      this.layer('globe',-625,-247);
      c.save();c.beginPath();c.ellipse(0,0,85,76,0,0,tau);c.clip();
      const [u,v]=layerRects.shade,phase=t*1.33;
      const frame=Math.floor(t*8)%12;
      const escape=g.step===3?smooth(g.timer*1.15):0;
      c.translate(sin(phase)*28+escape*168,45+sin(t*5)*2-18*sin(PI*escape));
      c.scale((cos(phase)>0 || escape>.05?1:-1)*(.61+.39*Math.abs(cos(phase))),1);
      c.globalAlpha=.52+.14*cos(phase);
      c.drawImage(this.images.layers,u+112*(frame%4),v+112*Math.floor(frame/4),112,112,-47,-94,94,94);
      c.restore();
      if(escape){
        c.fillStyle=`rgba(16,30,41,${.55*escape})`;
        c.beginPath();c.ellipse(0,0,90,75,0,0,tau);c.fill();
      }
      this.layer('ribs',-625,-247);
      c.restore();
      this.flame(625+dx,245,192,0,1.12-.9*escape);
      if(g.step===3){
        const k=unit((g.timer-.65)/1.58);
        c.save();c.beginPath();c.rect(1039,221,98,90);c.clip();
        const x=993+k*164,y=266-24*sin(k*PI);
        this.glow(x+29,y+25,61,'135,229,255',.74);
        c.globalAlpha=.87;
        c.drawImage(this.images.layers,u+112*(frame%4),v+112*Math.floor(frame/4),112,112,x,y,56,56);
        c.restore();
      }
    }
    eye(g,bg){
      const c=this.c,t=this.time;
      const blink=smooth(1-Math.abs((t+3.4)%8-6)*1.95);
      const close=g.step===7?.48+.15*sin(t*1.2):blink;
      c.save();c.translate(811,201);c.rotate(-.335);
      c.beginPath();c.moveTo(-130,2);c.quadraticCurveTo(-5,-58,139,-1);
      c.quadraticCurveTo(10,60,-130,2);c.clip();
      const track=(g.player.x-680)*.022;
      c.translate(track,0);c.rotate(.335);
      c.drawImage(bg,-811,-201);
      this.glow(9,5,90,'255,153,38',.26+.18*sin(t*2),.56);
      c.rotate(-.335);c.translate(-track,0);
      if(close>0){
        c.beginPath();c.moveTo(-150,-70);c.lineTo(-150,0);
        c.quadraticCurveTo(12,-66+close*131,150,0);c.lineTo(150,-70);c.clip();
        c.drawImage(bg,654,63,322,104,-150,-60,300,106);
        c.fillStyle='rgba(3,10,19,.46)';c.fillRect(-150,-60,300,110);
      }
      c.restore();
      for(const [name,step] of [['leftWheel',3],['rightWheel',6]]){
        const k=g.step>step?1:g.step===step?g.progress:0;
        this.layer(name,0,0,k*4.2+sin(t*8)*.033*(1-k));
      }
      if(g.rumble){
        const k=g.dangerTime/1.16;
        if(k<1){
          for(let i=0;i<25;i++){
            const x=g.task.x+sin(i*6.71)*68,h=38+fract(i*.618)*100;
            const y=517-h*(k<.73?smooth(k/.73):1-smooth((k-.73)/.27));
            this.line([[x,y],[x+4*cos(i+t*3),y+4]],'#887566',3+i%5);
            this.line([[x-2,y-1],[x+2,y]],'#e5bd82',1.3);
          }
        }
      }
    }
    dawn(g){
      const t=this.time,c=this.c;
      const after=g.cleared||g.crossed?g.timer:0;
      const pull=sin(6*after)*Math.exp(-after*1.35);
      const angle=.073*sin(2.55*t)+.28*pull;
      this.layer('bellBase');this.layer('bell',0,0,angle,371,275);
      this.flame(371-angle*54,325,95,0);
      c.save();
      c.translate(371-90*sin(angle),275+90*cos(angle));
      c.rotate(.06*sin(2.55*t-.53)-angle*.45);
      this.line([[0,0],[0,51]],'#562813',3.4);
      this.line([[1,0],[1,51]],'#c98645',1);
      this.ring(0,56,5,7,'#522716',1,3.5);
      this.ring(0,56,5,7,'#f5bc65',1,1.5);
      for(let j=-2;j<=2;j++)this.line([[j,63],[j*2+sin(t*3)*3,79-j*j]],j===1?'#fb965a':'#a43620',2);
      c.restore();
      if(g.cleared||g.crossed){
        for(let i=0;i<3;i++){
          const p=unit((after-i*.52)/1.25);
          if(p>0 && p<1){
            this.ring(371,331,26+174*p,10+71*p,'#fff0b2',(1-p)*.8,2);
            this.glow(371,331,210,'255,197,81',(1-p)**3*.91);
          }
        }
      }
      if(g.step===2){
        const p=g.cleared||g.crossed?1:smooth(g.timer/.87);
        c.save();c.beginPath();c.rect(692,488,115*p,24);c.clip();
        this.line([[694,498],[725,502],[754,494],[765,497],[804,494]],'#a43020',2);
        c.restore();
        if(p<1)this.glow(692+115*p,497,30,'255,213,82',sin(PI*p));
      }
    }
    scenery(g,time){
      const c=this.c,t=this.time=g.lowMotion?0:time,id=g.area.art,bg=YuEnvironment.source(this,YuEnvironment.art(g)),s=g.step;
      c.drawImage(bg,0,0);
      YuEnvironment.draw(this,g);
      if(!id.startsWith('S')){
        RiverScene.draw(this,g,bg);
        this.time=time;
        return;
      }
      switch(id){
        case 'S01':this.water(bg);break;
        case 'S03':{
          const rock=s===0?.12*sin(t*3.48)+.032*sin(7*t):0;
          this.layer('cartWheel',0,0,rock);
          if(s===1){
            this.glow(811,508,88,'255,199,83',.4+.13*sin(4*t));
            this.dust(688,441,136,114,25,'#ffd088',1.85);
          }
          break;
        }
        case 'S04':
          this.layer('blindBase');
          this.layer('blind',0,0,sin(3*t)*.045,506,251,1,1+.036*sin(4*t));
          if(s===3 && g.timer<1.5){
            for(let i=0;i<16;i++){
              const f=unit((g.timer-i*.032)*1.18);
              const x=770+cos(i*2.4)*130*f,y=315+203*f*f;
              this.line([[x,y],[x+cos(f*8+i)*12,y+sin(f*8+i)*8]],'#855343',6,1-f**7);
              this.line([[x,y-2],[x+cos(f*8+i)*12,y-2+sin(f*8+i)*8]],'#ffb169',1.4,1-f**7);
              if(f>.88)this.mist(1,x,510,66,36,.28*(1-smooth(g.timer-.5)));
            }
          }
          break;
        case 'S05':this.bridge(g);break;
        case 'S06':this.lift(g);break;
        case 'S07':this.well(g,bg);break;
        case 'S08':
          for(const [index,x] of [651,956,799].entries()){
            const m=g.mine,lane=[0,2,1][index],id='lever'+index;
            const active=m.roll>0&&m.data.parked.at(-1)===lane;
            const phase=m.brakePhase;
            const latch=active&&!g.lowMotion?smooth(phase/.45)+.052*sin(PI*unit((phase-.45)/.21))
              -.016*sin(PI*unit((phase-.66)/.14)):1;
            const k=m.data.parked.includes(lane)?latch:0;
            this.layer(id+'Base');
            this.layer(id,0,0,[-1.31,.84,1.33][index]*k,x,467);
          }
          break;
        case 'S09':this.mineGate(g,bg);break;
        case 'S10':this.street(g);break;
        case 'S11':{
          const angle=sin(2.38*t)*.106;
          this.layer('innBase');this.layer('inn',0,0,angle,609,160);
          this.flame(609-55*angle,214,107,4,s===2?.35:1);
          this.glow(620+sin(t*2)*22,584,144,'255,179,79',s===2?.09:.26+.09*sin(4*t),.4);
          break;
        }
        case 'S12':{
          this.shadowLamp(g);
          this.page('deskPage',1.7);
          break;
        }
        case 'S13':
          this.page('ledger',0);this.page('slip',.67);
          break;
        case 'S14':{
          const open=s>=2?smooth(g.timer*1.4)+(s===3?1:0):0;
          this.layer('doorBase');
          this.glow(684,389,64,'255,159,36',.41+.15*sin(t*5)+.2*open);
          this.layer('door',0,0,0,745,408,1-.31*unit(open)+.052*sin(t*2.7));
          break;
        }
        case 'S15':this.eye(g,bg);break;
        case 'S16':this.dawn(g);break;
      }
      this.time=time;
    }
  }
  window.MountainPainting=Painting;
})();
