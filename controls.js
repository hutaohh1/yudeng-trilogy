(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const commands={KeyA:'左行',KeyD:'右行',KeyW:'攀上',KeyS:'下落',Space:'跳跃',KeyC:'步行',
    KeyE:'交互',KeyJ:'挥杆',KeyK:'格挡',ShiftLeft:'闪避',KeyF:'投灯',KeyQ:'收灯',
    Tab:'换人',KeyT:'报信',KeyH:'巡灯册',KeyR:'回安全点',KeyM:'静音',KeyZ:'撤回'};
  const valid=k=>/^(Key[A-Z]|Digit[0-9]|ShiftLeft|Tab|Space)$/.test(k);
  const label=k=>({ShiftLeft:'Shift',Space:'空格'}[k]||k.replace(/^(Key|Digit)/,''));
  const standard=()=>Object.fromEntries(Object.keys(commands).map(k=>[k,k]));
  const names={music:'乐曲',amb:'环境',fx:'动作'};
  const previous=(o,k)=>Number.isInteger(o?.[k])&&o[k]>=0&&o[k]<=100?o[k]:100;
  class Controls{
    constructor(app,pref){
      this.app=app;
      const keys=Object.keys(commands);
      this.map=keys.every(k=>valid(pref?.map?.[k]))&&new Set(keys.map(k=>pref.map[k])).size===keys.length?
        Object.fromEntries(keys.map(k=>[k,pref.map[k]])):standard();
      this.volumes=Object.fromEntries(Object.keys(names).map(k=>[k,previous(pref,k)]));
      this.large=pref?.large===true;
      this.fps=pref?.fps===30?30:60;
      this.preview(this.large);
      this.pressed=new Set();
      this.padIndex=null;
      window.addEventListener('gamepaddisconnected',e=>{
        if(e.gamepad.index===this.padIndex)this.disconnect();
      });
    }
    resolve(code){
      return Object.keys(this.map).find(k=>this.map[k]===code)??(Object.hasOwn(commands,code)?null:code);
    }
    name(key){
      const code=this.map[key.length===1?'Key'+key:key];
      return code?label(code):key;
    }
    preview(large){document.body.classList.toggle('large',large);}
    mix(id,level){
      const group=id.startsWith('amb_')?'amb':id.startsWith('music_')?'music':'fx';
      return Math.min(1,level*this.volumes[group]/100);
    }
    adjust(){
      for(const [id,a] of Object.entries(this.app.audio))a.volume=this.mix(id,Number(a.dataset.level)||0);
    }
    settings(j){
      const a=this.app,g=a.g;
      const draft={...this.map},before={...this.volumes};
      j.open('settings','巡灯设置',`<div class="tuning"><section>
        <label>声音<input id="music" type="checkbox" ${a.sound?'checked':''}></label>
        ${Object.entries(names).map(([k,name])=>`<label>${name}<input type="range" id="volume${k}" min="0" max="100" value="${before[k]}"><output id="out${k}">${before[k]}</output></label>`).join('')}
        <label>难度<select id="difficulty">${['观灯','巡灯','守灯','长夜'].map((v,i)=>`<option value="${i}" ${i===(j.fromSettings==='home'?j.preferred??g.mode:g.mode)?'selected':''} ${i===3&&!a.unlockedNight?'disabled':''}>${v}${i===3&&!a.unlockedNight?' · 通关后':''}</option>`).join('')}</select></label>
        <label>延长反应时间<input id="assist" type="checkbox" ${g.assist?'checked':''}></label>
        <label>减少动态<input id="motion" type="checkbox" ${a.lowMotion?'checked':''}></label>
        <label>画面帧率<select id="fps"><option>60</option><option>30</option></select></label>
        <label>对白与册页<select id="large"><option value="normal">100%</option><option value="large">130%</option></select></label></section>
        <section><div id="bindings">${Object.entries(commands).map(([k,v])=>`<button id="bind${k}">${v}<kbd></kbd></button>`).join('')}</div>
        <div id="conflict" role="status"></div><div class="buttons"><button class="command" id="defaults">初始键位</button><button class="command" id="exchange" hidden>交换</button></div></section></div>
        <div class="buttons"><button class="command" id="discard">取消</button><button class="primary" id="done">确定</button></div>`,true);
      $('large').value=this.large?'large':'normal';
      $('large').onchange=()=>this.preview($('large').value==='large');
      $('fps').value=String(this.fps);
      for(const k of Object.keys(names))$('volume'+k).oninput=()=>{
        this.volumes[k]=$('out'+k).value=Number($('volume'+k).value);
        this.adjust();if(k==='fx')a.play('ui_confirm',.16);
      };
      const reset=()=>{
        this.capture=null;
        $('conflict').textContent='';$('exchange').hidden=true;
        for(const [k,v] of Object.entries(draft))$('bind'+k).querySelector('kbd').textContent=label(v);
      };
      for(const k of Object.keys(draft))$('bind'+k).onclick=()=>{
        reset();$('bind'+k).querySelector('kbd').textContent='…';
        this.capture=code=>{
          if(code==='Escape')return reset();
          if(!valid(code)){$('conflict').textContent='保留键，请另选字母或数字。';return;}
          const other=Object.keys(draft).find(s=>draft[s]===code);
          if(!other||other===k){draft[k]=code;reset();return;}
          $('conflict').textContent=`${label(code)} 已用于${commands[other]}。`;
          $('exchange').hidden=false;
          $('exchange').onclick=()=>{[draft[k],draft[other]]=[draft[other],draft[k]];reset();$('bind'+k).focus();};
          this.capture=null;$('exchange').focus();
        };
      };
      reset();$('defaults').onclick=()=>{Object.assign(draft,standard());reset();};
      this.cancel=()=>{
        this.capture=null;this.cancel=null;this.volumes=before;
        this.adjust();this.preview(this.large);
      };
      $('discard').onclick=()=>j.back();
      $('done').onclick=()=>{
        this.cancel=this.capture=null;this.map=draft;this.large=$('large').value==='large';this.fps=Number($('fps').value);
        if(a.sound!==$('music').checked)a.toggleSound();
        g.assist=a.assist=$('assist').checked;
        g.mode=j.preferred=Number($('difficulty').value);
        a.lowMotion=$('motion').checked;a.applyMotion();
        a.storeOptions({map:draft,large:this.large,fps:this.fps,mode:g.mode,assist:g.assist,...this.volumes});
        if(j.fromSettings!=='home')a.persist();
        j.back();
      };
    }
    disconnect(){
      this.padIndex=null;this.pressed.clear();
      this.app.rest();
      if(!this.app.paused)this.app.journal.pause();
    }
    poll(){
      const a=this.app,j=a.journal;
      let pad;
      try{
        const pads=navigator.getGamepads?.()||[];
        pad=this.padIndex==null?pads.find(p=>p?.mapping==='standard'&&p.connected):pads[this.padIndex];
        if(!pad?.connected)pad=null;
      }catch{
        // Some embedded browsers disallow the Gamepad API.
      }
      if(!pad){if(this.padIndex!=null)this.disconnect();return;}
      this.padIndex=pad.index;
      const down=i=>!!pad.buttons[i]?.pressed;
      const menu=!!j.type||a.gallery.active;
      const held=new Set();
      for(const [i,code] of ['Space','ShiftLeft','KeyJ','KeyE','Tab','KeyQ','KeyK','KeyF','KeyH','Escape','', '',
        menu?'ArrowUp':'KeyT','ArrowDown','ArrowLeft','ArrowRight'].entries())if(code&&down(i))held.add(code);
      const [x,y,u,v]=pad.axes;
      if(Math.abs(x)>.45)held.add(x>0?'ArrowRight':'ArrowLeft');
      if(Math.abs(y)>.45)held.add(y>0?'ArrowDown':'ArrowUp');
      for(const k of this.pressed)if(!held.has(k))a.keyUp({code:k,pad:true});
      for(const k of held){
        if(this.pressed.has(k))continue;
        if(a.gallery.active){
          if(k==='ShiftLeft'||k==='Escape')a.gallery.exit();
          else if(k==='Space')$('play').click();
          else if(k==='ArrowRight'||k==='ArrowLeft')a.gallery.step(k==='ArrowLeft'?-1:1);
          else if(k==='KeyQ'||k==='Tab')$(k==='Tab'?'last':'next').click();
        }else if(j.type){
          const panel=$('panel');
          const list=[...panel.querySelectorAll('button,select,input')].filter(b=>!b.disabled&&b.offsetWidth);
          const el=list.includes(document.activeElement)?document.activeElement:list.find(b=>b.id!=='close')||list[0];
          if(this.capture){
            if(k==='ShiftLeft'||k==='Escape')this.capture('Escape');
            continue;
          }
          if(k==='ShiftLeft'||k==='Escape')j.back();
          else if(k==='KeyJ'&&$('undo'))$('undo').click();
          else if(k==='Space'||k==='KeyE')el?.click();
          else if(k.startsWith('Arrow')&&el){
            const d=k==='ArrowLeft'||k==='ArrowUp'?-1:1;
            if((k==='ArrowLeft'||k==='ArrowRight')&&(el.matches('select,input[type=range]'))){
              if(el.matches('select')){
                const options=[...el.options].filter(o=>!o.disabled);
                el.value=options[(options.indexOf(el.selectedOptions[0])+d+options.length)%options.length].value;
              }else if(d<0)el.stepDown();else el.stepUp();
              el.oninput?.();el.onchange?.();
            }else{
              const i=list.indexOf(el);
              list[i<0?0:(i+d+list.length)%list.length]?.focus();
            }
          }
        }else if(!a.paused&&k==='KeyF'&&Math.hypot(u,v)>.25){
          const p=a.g.player;a.g.cast({x:p.x+340*u,y:p.y-75+290*v},false);a.events();
        }else a.keyDown({code:k,pad:true,preventDefault(){}});
        if(menu!==!!(j.type||a.gallery.active))break;
      }
      this.pressed=held;
    }
  }
  window.YuControls=Controls;
})();
