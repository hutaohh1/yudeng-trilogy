(function(root){
  'use strict';
  const rooms=['T04','T05','T06','T08','T09'];
  const names=['初更','二更','三更','四更','五更'];
  const crews=['甲 · 抬门','乙 · 抬门','丙 · 医护','丁 · 绞盘','戊 · 水路','己 · 抢修','矿队 · 接替'];
  const shifts=[
    [['北门抬门','016'],['中街抬门','016'],['院内点名','2'],['守轮升架','36'],['渡口接船','46'],['医舍抢修','56']],
    [['岔口护送','0156'],['檐下救护','2'],['屋顶护灯','0156'],['压低灯架','36'],['抢修晒板','56'],['外滩接船','46']],
    [['渡口候令','46'],['护送担架','016'],['医舍接人','2'],['高街绞盘','36'],['守安置院','0156'],['抢修支线','56']],
    [['院内救护','2'],['北街撤离','016'],['水巷撤离','46'],['诱灯绞盘','36'],['医舍撤离','016'],['拆楼抢修','56']],
    [['北门抬门','016'],['中台接棒','016'],['院灯点名','2'],['锁轮守街','36'],['水巷接灯','46'],['护送师父','56']]
  ];
  const order=[[0,1,2,3,4,5],[0,2,1,3,5,4],[4,0,2,3,1,5],[2,0,4,3,1,5],[0,1,2,3,4,5]];
  const tips=[
    '两队抬门，一队在院里点名。医舍和绞盘都要有人照看。',
    '屋顶、岔口各留一队。灯架压到檐下，伤员从外滩走。',
    '高街大灯另用两份油。渡口这队待命，等沈砚秋回信。',
    '三路同时撤离。移动原来的巡灯架引开铜偶，不再另扣灯油。',
    '两队在中台交接，省下回头的两格。丙守院灯，绞盘落锁后由守轮人接街灯。'
  ];
  const watchIndex=room=>rooms.indexOf(room==='T07'?'T06':room);
  const stageCount=room=>room?.startsWith('F')||/^T1[012]$/.test(room)?5:watchIndex(room)+1;
  class Night{
    constructor(game,saved){
      this.plans=[];
      const max=stageCount(saved?.room);
      const plans=saved?.night;
      if(plans!=null){
        if(!Array.isArray(plans)||plans.length>max||plans.length<max-Number(!saved.step&&rooms.includes(saved.room)))throw Error('更次不符');
        for(const p of plans){
          if(!Array.isArray(p?.staff)||typeof p.beacon!=='boolean'||this.issue(game,p.staff,p.beacon))throw Error('班次不符');
          this.commit(p.staff,p.beacon);
        }
      }else{
        // Older saves have already passed the duty desk.
        for(let i=0;i<max;i++)this.commit(order[i],false);
      }
    }
    static index(room){return watchIndex(room);}
    static start(room){return rooms[watchIndex(room)];}
    static name(room){return names[watchIndex(room)];}
    static remaining(step){return [12,10,7,6,4,2,1,0][step];}
    get next(){return this.plans.length;}
    get oil(){return this.plans.at(-1)?.left??8;}
    get startOil(){return Math.min(8,this.oil+4);}
    get cost(){return this.next===2?5:3;}
    get optional(){return this.next===2||this.next===3;}
    pending(room){return watchIndex(room)>=this.next;}
    arrive(g,saved){
      const index=watchIndex(g.room);
      if(index<0){this.origin=undefined;return;}
      if(g.room==='T07'&&!saved&&this.origin)return;
      const start=saved?.beforeWatch;
      this.origin={
        lines:Math.max(0,Math.min(g.dialogue.length,start?.lines??g.dialogue.length)|0),
        seen:Math.max(0,Math.min(g.mine.data.seen.length,start?.seen??g.mine.data.seen.length)|0)
      };
    }
    rewind(g){
      const d=g.snapshot(),index=watchIndex(g.room);
      if(index<0)return;
      d.room=rooms[index];d.step=0;d.qi=false;d.heroes=undefined;d.escort=undefined;
      d.visited=d.visited.filter(k=>k!=='T07'||index>2);
      d.dialogue.length=this.origin.lines;
      d.mine.seen.length=this.origin.seen;
      d.night.length=index;
      d.record.incense=12;
      if(index<=2)d.record.aid=null;
      delete d.puzzles.dark;delete d.puzzles.watch;
      return d;
    }
    issue(g,staff,beacon){
      const i=this.next;
      if(i>=5||staff.length!==6||beacon&&!this.optional)return '这班已经交接。';
      const assigned=new Set();
      for(const [k,[name,allowed]] of shifts[i].entries()){
        const who=staff[k];
        if(!Number.isInteger(who)||who<0||who>=g.supplies[0])return name+'还缺一队。';
        if(assigned.has(who))return crews[who].split(' ')[0]+'队不能同时守两处。';
        if(!allowed.includes(String(who)))return name+'需要'+[...allowed].filter(n=>n<g.supplies[0]).map(n=>crews[n].split(' · ')[1]).filter((n,i,a)=>a.indexOf(n)===i).join('或')+'。';
        assigned.add(who);
      }
      if(this.cost+(beacon?2:0)>this.startOil)return '油不够，先收引雷灯。';
      return '';
    }
    commit(staff,beacon){
      const oil=this.startOil,cost=this.cost+(beacon?2:0);
      this.plans.push({staff:staff.slice(),beacon,oil,cost,left:oil-cost});
    }
    confirm(g,staff,beacon){
      if(!this.pending(g.room)||rooms[this.next]!==g.room||this.issue(g,staff,beacon))return false;
      this.commit(staff,beacon);
      delete g.puzzles.watch;
      g.sound('return_bell',.26);
      g.save();
      return true;
    }
    snapshot(){return this.plans.map(({staff,beacon})=>({staff:staff.slice(),beacon}));}
    report(g){
      const i=watchIndex(g.room),row=this.plans[i];
      if(!row)return '';
      const tally=i===0?`入院 ${[0,1,4,9][g.step]} / 9`:
        i===1?['北门待命','北门已降灯','暗路连通'][g.step]:
        i===2?`到站 ${g.room==='T07'?Math.floor(g.step/2)*4:0} / 12`:
        i===3?`已卸 ${Math.max(0,g.step-2)} / 2 环`:`余香 ${g.record.incense} 格`;
      return `${tally}　余油 ${row.left}`;
    }
    posts(g){
      const i=watchIndex(g.room);
      return shifts[i].map(([name],n)=>{
        if(i===2&&n===0&&g.record.aid)return g.record.aid==='boat'?'调船赴长明城':'高街并院';
        if(i===4&&n===3&&g.step>=5)return '街口接灯';
        if(i===4&&n===0&&g.step>=3)return '已交门框';
        if(i===4&&n===1&&g.step>=5)return '门槛落稳';
        return name;
      });
    }
    static panel(j,review=false){
      const g=j.g,night=g.night,i=watchIndex(g.room);
      const $=id=>document.getElementById(id);
      const row=review?night.plans[i]:g.puzzles.watch;
      const staff=Array.isArray(row?.staff)&&row.staff.length===6?
        row.staff.map(n=>Number.isInteger(n)&&n>=0&&n<g.supplies[0]?n:-1):
        order[i].map((n,k)=>k===i||k===(i+2)%6||i>=2&&k===(i+3)%6?-1:n);
      let beacon=!!row?.beacon;
      const title=names[i]+' · '+['九户归来','留出兽道','分塔来信','空街引楼','接灯换班'][i];
      const posts=night.posts(g),count=g.supplies[0];
      const options=crews.slice(0,count).map((name,n)=>`<option value="${n}">${name}</option>`).join('');
      const available=review?row.oil:night.startOil;
      const notice=i===3&&g.record.aid?(g.record.aid==='boat'?'夜船归队，':'并院已妥，')+'十二人到齐。':'';
      const current=review&&i===2&&g.record.aid?(g.record.aid==='boat'?'夜船带队往低巷去，旧渡口暂时停航。':'高街的住户已并院，大灯送往医舍前街。'):tips[i];
      j.open('duty',title,`<div class="watch-art"><canvas width="1280" height="720" id="pan"></canvas>
          <div class="watch-caption"><strong>${notice}${current}</strong><span id="stock"></span></div></div>
        <div class="roster">${posts.map((name,k)=>`<label>${name}<select id="crew${k}" ${review?'disabled':''}>
          <option value="-1">待命</option>${options}</select></label>`).join('')}</div>
        ${i===2||i===3?`<label class="extra-light"><input type="checkbox" id="beacon" ${beacon?'checked':''} ${review?'disabled':''}>引雷铜灯　另用 2 油，抵挡每场一次袭击</label>`:''}
        <div id="checkShift" role="status"></div>
        <div class="buttons">${review?'<button class="primary" id="toPause">返回</button>':
          '<button class="icon" id="deskPause" aria-label="暂停" title="暂停"><i data-lucide="pause"></i></button><button class="command" id="suggest"><i data-lucide="lightbulb"></i>领班建议</button><button class="primary" id="ringBell"><i data-lucide="bell"></i>回钟开更</button>'}</div>`,true,false);
      j.cover=YuEnvironment.cover($('pan'),j.app.stage.images,'art-defense',g.lowMotion);
      const refresh=(save=true)=>{
        staff.forEach((n,k)=>$('crew'+k).value=n);
        const cost=(i===2?5:3)+(beacon?2:0);
        $('stock').textContent=`${i?'补油后':'库内'} ${available}　点灯 ${cost}　余油 ${available-cost}`+(review?'　'+night.report(g).split('　')[0]:'');
        const spare=crews.slice(0,count).filter((_,k)=>!staff.includes(k));
        $('checkShift').textContent=spare.length?'候命：'+spare.join('，'):'六处已落签。';
        if(save){g.puzzles.watch={staff:staff.slice(),beacon};j.app.persist();}
      };
      refresh(false);
      if(review){$('toPause').onclick=()=>j.back();return;}
      $('deskPause').onclick=()=>j.pause();
      staff.forEach((n,k)=>{
        const el=$('crew'+k);
        el.onchange=()=>{
          const value=Number(el.value),other=staff.indexOf(value);
          if(other>=0&&value>=0)staff[other]=staff[k];
          staff[k]=value;refresh();
        };
      });
      if($('beacon'))$('beacon').onchange=()=>{beacon=$('beacon').checked;refresh();};
      $('suggest').onclick=()=>{
        const k=staff.findIndex((who,k)=>!shifts[i][k][1].includes(String(who))||staff.indexOf(who)!==k);
        if(k<0){$('checkShift').textContent='人手都合适，等你回钟。';return;}
        const n=order[i][k],other=staff.indexOf(n);
        if(other>=0)staff[other]=staff[k];
        staff[k]=n;refresh();
        $('checkShift').textContent=posts[k]+'，请'+crews[n]+'来接。';
        $('crew'+k).focus();
      };
      $('ringBell').onclick=()=>{
        const issue=night.issue(g,staff,beacon);
        if(issue){$('checkShift').textContent=issue;return;}
        if(!night.confirm(g,staff,beacon))return;
        j.close();j.app.events();j.app.hud();
      };
      $('crew'+staff.indexOf(-1))?.focus({preventScroll:true});
    }
  }
  if(typeof module==='object')module.exports=Night;
  else root.YuNight=Night;
})(globalThis);
