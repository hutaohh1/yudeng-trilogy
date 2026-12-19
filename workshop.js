(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const icon=name=>`<i data-lucide="${name}"></i>`;
  const branches={
    kite:['一只湿纸鸢','fly','解线还给阿绫','看看她父亲画的旧河口。','skipKite','先去验灯','纸翼留在窗边，等雨停再取。','art-kite','art-bridge'],
    grain:['水要往哪里走','safe','先搬粮','请渡婆再撑一阵，绕经粮台。','fast','先开闸','从外滩直奔旧闸，粮损入册。','art-cargo','art-flood'],
    aid:['分塔的十二人','boat','调来夜船','让出渡口，接应沈砚秋。','light','并院借灯','给十二人连起一条亮路。','art-flotilla','art-passage']
  };
  function choice(j){
    const id=j.g.task.choice,check=id==='routeCheck';
    const [title,a,A,one,b,B,two,left,right]=branches[check?'grain':id];
    const current=j.g.record.grain==='safe'?A:B;
    j.open('fork',check?'闸索入轮前':title,`${check?`<p>七两　·　册上记的是「${current}」。这根索一接，就回不了头了。</p>`:''}<div class="branches">${[[a,A,one,left],[b,B,two,right]].map(([key,label,detail,img])=>
      `<button id="${key}"><img src="assets/${img}.webp" alt=""><strong>${label}${icon('arrow-up-right')}</strong><span>${detail}</span></button>`).join('')}</div>`,true);
    for(const key of [a,b])$(key).onclick=()=>{j.close();j.g.choice(key==='skipKite'?'leave':key);j.app.events();};
    $(check&&j.g.record.grain==='fast'?b:a).focus();
  }
  const stone=['入口','上石','石室','中井','底槽','回水','渡口'];
  const relic=(tile,style='')=>`<i aria-hidden="true" class="relic" style="background-position:${(tile%4)*100/3}% ${Math.floor(tile/4)*100/3}%;${style}"></i>`;
  const projects=['巡灯架','报信钟','安置院','医舍护栏','备用索轮'];
  const costs=[[1,6,3],[1,1,0],[2,0,0],[2,2,0],[2,2,0]];
  const blocked=[[0,2],[0,1],[],[1,2],[0,2]];
  const token=(sheet,i)=>`<i aria-hidden="true" class="mini ${sheet}" style="background-position:${(i%2)*100}% ${Math.floor(i/2)*100}%"></i>`;
  const info={
    proof:['倒悬梯 · 两张副印','按先后排好四份凭据。检修单和调拨单的工号、日期都得对上。',[2,0,3,1],
      ['旧座有一道裂纹，先看拓片的工号。','检修在借调之前，封库在新座运走之后。','按裂纹拓片、检修副印、备件调拨、空仓回执的顺序放好。'],'合上副印'],
    ledger:['黄昏 · 半炷香','一炷香十二刻。两队共用一条窄巷，接灯时不能断火。',[0,0,0],
      ['两队要接着走，后一队不必等前队再走一次。','抬门走四刻，接人再走两刻。大灯撑五刻，最后一刻要借家灯。','第一队定四刻，第二队定两刻，末刻交给邻家的小灯。'],'核账'],
    bells:['报信钟楼 · 九户平安','三声短，一声长。短音隔一口换一口，头一响从最小的钟起。',[0,0,0,0],
      ['小钟声短，大钟余音最久。','右侧最小，中间最大。短音要在两口较小的钟之间交替。','从头敲右、左、右、中，等回信。'],'送出钟声'],
    wicktest:['修灯坊 · 两次试火','换芯还是通水？让同一根灯芯先暗后亮。',[0,0,1],
      ['灯架底下有一道槽。','槽闭时换芯，先看新芯能否燃起来。','依次换新芯、开水槽、换回旧芯，记下四种结果。'],'记入册中'],
    stones:['七石分水','西面来水，东面入河。石缝的金线是水道。',[0,0,0,1,3,2,3],
      ['水先上后下，中井的止回舌朝下。','上石带渡口，石室反带入口，中井反带回水。','复位后，上石转一格、石室两格、中井一格，再转入口一格、底槽一格、回水两格、渡口一格。'],'试水'],
    gate:['旧闸 · 分流','下游先接水，回水留一格。主闩全开时泄压口须留半扇。',[0,0,0,0],
      ['先看最远的出水口。','下游开足两格，再开回水和泄压。','从复位开始，下游两次、回水一次、泄压一次、主闩两次。'],'通水'],
    balance:['旧闸 · 吊砣','左臂两尺，右臂一尺。三枚吊砣都要挂好，横梁须回到白线。',[0,0,0],
      ['长臂更省力。','右篮得比左篮重一倍。','左篮挂二，右篮挂一和三。'],'拔销'],
    defend:['黄昏 · 排定值守','搭好巡灯架和报信钟，安置九户，再添一道后援。',[0,0,0,0,0],
      ['木料用来搭架，灯油在回钟开更时结算。','护栏挡第一击，备用索轮加快送线。','巡灯架、报信钟、安置院、医舍护栏能同时备齐。'],'落印'],
    dark:['北门 · 留暗','暗处首尾相接，每段最多升降一级。碎石和居民门前不能通行。',[0,1,2,2,0],
      ['两端都在中层，暗道不能断。','第二段要走低，第四段绕到最高处。','从左往右，把暗路移到中、下、中、上、中。'],'试行']
  };
  const quarry=[[0,1],[0,0],[1,0],[1,1],[1,2],[2,2],[2,1]];
  const compass=['北','东','南','西'];
  // Turns expose two adjacent ports. Only the well has a one-way flap.
  function testWater(v){
    const trail=[],offsets=[[0,-1],[1,0],[0,1],[-1,0]];
    let index=0,from=3;
    while(index>=0&&!trail.includes(index)){
      const a=v[index],b=(a+1)%4;
      if(index===3?from!==(a+2)%4:from!==a&&from!==b)break;
      const exit=index===3?a:from===a?b:a;
      trail.push(index);
      if(index===6&&exit===1&&trail.length===7)return {trail};
      const [x,y]=quarry[index],[dx,dy]=offsets[exit];
      from=(exit+2)%4;
      index=quarry.findIndex(([u,w])=>u===x+dx&&w===y+dy);
    }
    const stop=stone[index]||stone[trail.at(-1)];
    return {trail,error:`${stop}的${compass[index<0?(from+2)%4:from]}口没有接通。已流过 ${trail.length} / 7 室。`};
  }
  function puzzle(j,id){
    const g=j.g,[title,caption,initial,hints,submit]=info[id],old=g.puzzles[id];
    const max={proof:3,ledger:6,wicktest:1,stones:3,gate:2,balance:2,defend:1,dark:2,bells:3}[id];
    const valid=v=>Array.isArray(v)&&v.length===initial.length&&(id!=='proof'||new Set(v).size===4)&&
      v.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=(id==='wicktest'&&i===2?15:id==='ledger'&&i===2?1:max));
    let v=valid(old?.v)?old.v.slice():initial.slice();
    let history=Array.isArray(old?.history)?old.history.slice(-32).filter(valid):[];
    let level=Math.min(3,Math.max(0,old?.level|0)),flow=[],message='';
    const store=()=>{
      g.puzzles[id]={v:v.slice(),history:history.slice(-32),level};
      j.app.persist();
    };
    const balance=()=>g.supplies.map((n,i)=>n-v.reduce((sum,on,k)=>sum+on*costs[k][i],0));
    const tilt=(values=v)=>values.reduce((n,side,i)=>n+[0,-2,1][side]*(i+1),0);
    const darkOK=i=>!blocked[i].includes(v[i])&&(!i||Math.abs(v[i]-v[i-1])<=1);
    j.open('workshop',title,`<p>${caption}</p><div id="bench" class="${id}"></div>
      <div id="feedback" role="status"></div><div class="buttons">
      <button id="guide" class="command">${icon('lightbulb')}<span></span></button>
      <button id="undo" class="icon" aria-label="撤回一步" title="撤回一步">${icon('undo-2')}</button>
      <button id="revert" class="icon" aria-label="复位" title="复位">${icon('rotate-ccw')}</button>
      <button class="primary" id="solve">${submit}</button></div>`,true);
    const face=(i,body,attr='')=>`<button id="part${i}" data-part="${i}" ${attr}>${body}</button>`;
    function render(focus,previous){
      const rack=$('bench');
      if(id==='proof'){
        const pages=[['ring','裂纹拓片','旧座十七 · 勘痕','验单未填，座底已裂。'],['stamp','检修副印','旧座十七 · 五月初二','原座完好，备件可调。'],
          ['tags','备件调拨','新座十七 · 五月初六','凭检修单发往分塔。'],['case','空仓回执','新座十七 · 封库','新座已运走，旧座仍在。']];
        rack.innerHTML=v.map((index,i)=>{
          const [img,name,date,body]=pages[index];
          return face(i,`<img draggable="false" src="assets/folio-${img}.webp" alt=""><strong>${name}</strong><span>${date}</span><span>${body}</span>
            ${icon(i?'arrow-left':'arrow-right')}`,`draggable="true" title="${i?'前移一格':'后移一格'}"`);
        }).join('');
        for(const b of rack.querySelectorAll('button')){
          b.ondragstart=e=>e.dataTransfer.setData('text/plain',b.dataset.part);
          b.ondragover=e=>e.preventDefault();
          b.ondrop=e=>{
            e.preventDefault();const src=e.dataTransfer.getData('text/plain');
            if(/^[0-3]$/.test(src))change(Number(src),Number(b.dataset.part));
          };
          b.onkeydown=e=>{
            if(!['ArrowLeft','ArrowRight'].includes(e.code))return;
            e.preventDefault();const i=Number(b.dataset.part);
            change(i,i+(e.code==='ArrowLeft'?-1:1));
          };
        }
      }else if(id==='ledger'){
        rack.innerHTML=`<div class="burn">${Array.from({length:12},(_,i)=>`<i class="${i<v[0]?'first':i<v[0]+v[1]?'second':''}"></i>`).join('')}</div>`+
          [['tags','抬门队','两段坡，每段两刻。'],['case','接人队','走一段坡，再交给院里。'],['light','门槛灯','大灯只剩五刻油。']].map(([img,name,detail],i)=>
            face(i,`<img src="assets/folio-${img}.webp" alt=""><strong>${name}</strong><span>${detail}</span>
              <b>${i<2?v[i]+' 刻':v[2]?'家灯接手':'大灯独守'}</b>`)).join('');
      }else if(id==='bells'){
        rack.innerHTML=['中钟','大钟','小钟'].map((name,i)=>face(i,`<b>${name}</b>`,`title="${name}"`)).join('')+
          `<div class="chimes">${v.map(n=>`<span>${['·','中','大','小'][n]}</span>`).join('')}</div>`;
        if(focus&&previous&&!g.lowMotion){
          $(focus).animate([{filter:'brightness(1.65)',transform:'rotate(-2deg)'},{transform:'rotate(2deg)'},{transform:'none'}],{duration:560});
        }
      }else if(id==='stones'){
        rack.innerHTML=quarry.map(([x,y],i)=>{
          const wet=flow.indexOf(i),ports=i===3?'流向'+compass[v[i]]:compass[v[i]]+'通'+compass[(v[i]+1)%4];
          return face(i,
          `<span class="dial" style="transform:rotate(${v[i]*90}deg)">${relic(i===3?1:0)}${i===3?icon('arrow-up'):'<i class="bend"></i>'}</span><b>${stone[i]}</b>`,
          `style="left:${28+22*x}%;top:${18.2+30*y}%;--delay:${wet*.11}s" class="${wet>=0?'wet':''}" aria-label="${stone[i]}，${ports}" title="${stone[i]} · ${ports}"`);
        }).join('')+
          '<span class="inlet">西来水</span><span class="outlet">东入河</span>';
        if(previous&&!g.lowMotion)v.forEach((value,i)=>{
          const diff=(value-previous[i]+4)%4;
          if(!diff)return;
          const el=$('part'+i).querySelector('.dial');
          el.animate([{transform:`rotate(${(value-(diff===3?-1:1))*90}deg)`},{transform:el.style.transform}],
            {duration:230,delay:focus==='part'+i?0:140,fill:'backwards',easing:'ease-out'});
        });
      }else if(id==='wicktest'){
        rack.innerHTML=`<div class="trial ${v[1]?'lit':''}">${relic(v[1]?8:9)}<b>${v[1]?'灯焰稳了':'芯上无火'}</b></div>`+
          face(0,relic(10)+`<b>${v[0]?'新灯芯':'旧灯芯'}</b>`,`aria-pressed="${!!v[0]}"`)+
          face(1,relic(11)+`<b>${v[1]?'水槽已通':'水槽已封'}</b>`,`aria-pressed="${!!v[1]}"`)+
          `<div class="results">${['旧芯封槽','新芯封槽','旧芯通水','新芯通水'].map((s,i)=>`<span class="${v[2]&(1<<i)?'tested':''}">${s} · ${v[2]&(1<<i)?i<2?'暗':'明':'未试'}</span>`).join('')}</div>`;
      }else if(id==='gate'){
        rack.innerHTML=['主闩','回水','下游','泄压'].map((n,i)=>face(i,`<b>${n}</b><span class="lock"><i style="height:${v[i]*50}%"></i></span>${relic(2,`bottom:${25+v[i]*10}%`)}<strong>${['闭','半开','全开'][v[i]]}</strong>`,`style="left:${19.8+20.3*i}%"`)).join('');
      }else if(id==='balance'){
        const angle=Math.max(-9,Math.min(9,tilt()*2));
        const pan=side=>`<div class="pan">${relic(3)}<span>${v.map((where,i)=>where===side?relic(4+i):'').join('')}</span></div>`;
        rack.innerHTML=`<div class="scales" style="--tilt:${angle}deg"><div class="beam">${pan(1)}${pan(2)}</div></div>`+
          v.map((side,i)=>face(i,`${relic(4+i)}<b>${'一二三'[i]}斤</b>${['未挂','左篮','右篮'][side]}`,`aria-pressed="${side!==0}"`)).join('');
      }else if(id==='defend'){
        const left=balance();
        rack.innerHTML=`<div class="supplies">${left.map((n,i)=>`<span class="${n<0?'short':''}">${['人手','木料','灯油'][i]} ${n} / ${g.supplies[i]}</span>`).join('')}</div>`+
          projects.map((n,i)=>face(i,`${i===4?token('tokens',0):token('plans',i)}<b>${n}</b><small>${costs[i].join(' · ')}</small>`,
            `aria-pressed="${!!v[i]}" title="${n}：${costs[i][0]} 人、木料 ${costs[i][1]}、灯油 ${costs[i][2]}"`)).join('');
      }else{
        rack.innerHTML=v.map((n,i)=>{
          const name=['西口','石坡','北门','屋脊','东口'][i];
          const path=[0,1,2].map(k=>{
            const rock=blocked[i].includes(k),picked=n===k;
            return `<span data-height="${k}" class="${picked?darkOK(i)?'chosen':'blocked':''}">${token('tokens',rock?1:picked?3:2)}</span>`;
          }).join('');
          const end=i<4?v[i+1]-n:0;
          const link=i===4?'':`<i class="thread${darkOK(i)&&darkOK(i+1)?' clear':''}" style="top:${(n+.5)*100/3}%;--rise:${end}"></i>`;
          return face(i,`<span class="passage">${link}${path}</span><b>${name}</b>`,`aria-label="${name}，${['上','中','下'][n]}层，${darkOK(i)?'可通行':'不通'}"`);
        }).join('');
      }
      if(previous&&!g.lowMotion){
        const part=focus&&$(focus);
        const animate=(el,frames,ms=310)=>el?.animate(frames,{duration:ms,easing:'cubic-bezier(.22,.69,.24,1)'});
        if(id==='gate'&&part){
          const i=Number(part.dataset.part);
          animate(part.querySelector('.lock i'),[{height:previous[i]*50+'%'},{height:v[i]*50+'%'}]);
          animate(part.querySelector('.relic'),[{bottom:25+previous[i]*10+'%'},{bottom:25+v[i]*10+'%'}]);
        }
        if(id==='balance'){
          const from=Math.max(-9,Math.min(9,tilt(previous)*2)),to=Math.max(-9,Math.min(9,tilt()*2));
          animate(rack.querySelector('.beam'),[from,to+(to-from)*.14,to].map(d=>({transform:`rotate(${d}deg)`})),440);
        }
        if(id==='defend'||id==='dark'||id==='wicktest'){
          const node=id==='wicktest'?rack.querySelector('.trial .relic'):part?.querySelector(id==='dark'?'.chosen .mini,.blocked .mini':'.mini');
          animate(node,[{transform:'translateY(-9px)',opacity:.45},{transform:'translateY(1px)'},{transform:'none',opacity:1}]);
        }
      }
      $('feedback').textContent=message||hints[level-1]||(id==='stones'&&g.record.kite?'纸鸢图上，入口连西与北，渡口连南与东。':'');
      $('guide').querySelector('span').textContent=`线索 ${level} / 3`;
      $('undo').disabled=!history.length;
      lucide.createIcons();
      if(focus)$(focus)?.focus({preventScroll:true});
    }
    function change(i,height){
      const prev=v.slice();
      flow=[];message='';
      if(id==='proof'){
        const to=height??(i?i-1:1);
        if(to<0||to>=v.length||to===i)return;
        v.splice(to,0,...v.splice(i,1));i=to;
      }else if(id==='ledger'){
        v[i]=(v[i]+1)%(i===2?2:7);
        message=`两班共 ${v[0]+v[1]} 刻，${v[2]?'第六刻由家灯接手。':'第五刻后大灯无油。'}`;
      }else if(id==='dark'){
        v[i]=height==null?(v[i]+1)%3:Number(height);
        if(v[i]===prev[i])return;
        if(blocked[i].includes(v[i]))message='这一层被碎石堵住了。';
        else if(!darkOK(i)||i<4&&Math.abs(v[i]-v[i+1])>1)message='坡太陡，担架过不去。';
      }else if(id==='bells'){
        const next=v.indexOf(0);
        if(next===-1){message='四响已经记满，撤下一响或送出钟声。';render('part'+i);return;}
        v[next]=i+1;
        j.app.play('return_bell',.26,false,[1.22,.83,1.6][i]);
      }else if(id==='stones'){
        v[i]=(v[i]+1)%4;
        const link={1:[6,1],2:[0,-1],3:[5,-1]}[i];
        if(link){
          const [to,d]=link;v[to]=(v[to]+4+d)%4;
          message=stone[to]+(d===1?'随动':'反转')+'了一格。';
        }
      }else if(id==='wicktest'){
        v[i]^=1;v[2]|=1<<(v[0]+v[1]*2);
      }else if(id==='defend'){
        v[i]^=1;
        const missing=balance().findIndex(n=>n<0);
        if(missing>=0)message=['人手','木料','灯油'][missing]+'不够，撤下一处再调配。';
        else if(i>=3&&v[i])message=i===3?'护栏能挡下迎面第一击。':'索轮接手，送线更快。';
      }
      else if(id==='gate'&&i===0&&v[0]<2&&(v[2]<2||v[1]!==1||v[3]!==1)){
        message='主闩回弹了。下游水位还没稳住。';render('part0');return;
      }else v[i]=(v[i]+1)%3;
      history.push(prev);if(history.length>32)history.shift();
      if(id!=='bells')g.sound('lever_pull',.11);
      j.app.events();store();render('part'+i,prev);
    }
    $('bench').onclick=e=>{
      const b=e.target.closest('[data-part]');if(b)change(Number(b.dataset.part),e.target.closest('[data-height]')?.dataset.height);
    };
    $('guide').onclick=()=>{level=Math.min(3,level+1);message=hints[level-1];store();render();};
    $('undo').onclick=()=>{if(!history.length)return;const prev=v;v=history.pop();flow=[];message='';store();render(null,prev);};
    $('revert').onclick=()=>{history.push(v);v=initial.slice();flow=[];message='已回到初始位置。';store();render();};
    $('solve').onclick=()=>{
      message='';
      if(id==='proof'){
        const before=(a,b)=>v.indexOf(a)<v.indexOf(b);
        if(!before(0,1))message='拓片上还没有验印，它应在检修单之前。';
        else if(!before(1,2))message='五月初二才准调拨，先核对两份副印。';
        else if(!before(2,3))message='回执写着空仓，备件应该已经运走。';
      }else if(id==='ledger'){
        if(v[0]!==4)message='门框宽，抬门队要走足两段坡。';
        else if(v[1]!==2)message='接人队只走一段坡，别把回程重算一遍。';
        else if(v[0]+v[1]>5+v[2])message='大灯灭了，有一刻门槛没人照看。';
      }else if(id==='bells'){
        const wrong=v.findIndex((n,i)=>n!==[3,1,3,2][i]);
        if(wrong!==-1)message=v.includes(0)?'还有空拍，四响才是完整的一句。':`第${'一二三四'[wrong]}响不对。${wrong===3?'最后要让余音过河。':'前面三响要轻、短、交替。'}`;
      }else if(id==='stones'){
        const result=testWater(v);
        flow=result.trail;message=result.error;
      }else if(id==='wicktest'&&v[2]!==15)message='账页还缺一项。两根芯都要试过明暗。';
      else if(id==='gate'&&(v[0]!==2||v[2]!==v[0]||v[1]+v[3]!==v[0]||v[1]!==v[3]))message='闸门尚未分压，主闩和下游须开足。';
      else if(id==='balance'&&(v.includes(0)||tilt()))message=v.includes(0)?'托盘里还有吊砣。':tilt()>0?'右篮沉下去了。':'左篮沉下去了。';
      else if(id==='defend'){
        if(balance().some(n=>n<0))message='余量不足，撤下一处再核对。';
        else if(!v[0]||!v[1]||!v[2]||!v[3]&&!v[4])message='巡灯、报信、安置都要有人，再留一处后援。';
        else g.record.defense=v.reduce((n,b,i)=>n|(b<<i),0);
      }else if(id==='dark'){
        const gap=v.findIndex((_,i)=>!darkOK(i));
        if(gap!==-1)message=`第${gap+1}段走不通。看一看石坡与前一段的高低。`;
      }
      if(message){render();return;}
      delete g.puzzles[id];
      j.close();g.sound('quest_complete');g.advance();j.app.events();j.app.hud();
    };
    render('part0');
  }
  window.Journey={choice,puzzle};
})();
