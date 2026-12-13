'use strict';
(() => {
  const el = id => document.getElementById(id);
  const canvas = el('canvas');
  const arcade = el('arcade');
  const preference = 'maai.frameMeter';
  // Keep the controls usable even if browser storage is blocked.
  function trainingPreference(name, count) {
    const key = 'maai.training' + name;
    const attr = 'data-training-' + name.toLowerCase();
    let value = '0';
    try {
      const saved = localStorage.getItem(key);
      if (/^\d$/.test(saved) && Number(saved)<count) value = saved;
    } catch {}
    canvas.setAttribute(attr,value);
    new MutationObserver(() => {
      try { localStorage.setItem(key,canvas.getAttribute(attr)); } catch {}
    }).observe(canvas,{attributes:true,attributeFilter:[attr]});
  }
  trainingPreference('Guard',4);
  trainingPreference('Reversal',8);
  trainingPreference('Wakeup',8);
  try {
    canvas.dataset.frameMeter = localStorage.getItem(preference)==='off' ? 'off' : 'on';
  } catch { canvas.dataset.frameMeter = 'on'; }
  new MutationObserver(() => {
    try { localStorage.setItem(preference,canvas.dataset.frameMeter); } catch {}
    syncMeter();
  }).observe(canvas,{attributes:true,attributeFilter:['data-frame-meter']});
  const focus = () => canvas.focus({preventScroll:true});
  const pointers = new Map();
  const keys = new Set();
  const keyNames = {Space:' ',Escape:'Escape',Enter:'Enter'};
  const touchDevice = matchMedia('(pointer:coarse)');
  let launched = false;
  let watch;
  function fail(message) {
    if (launched) return;
    clearTimeout(watch);
    el('status').textContent = message;
    el('progress').hidden = true;
    el('retry').hidden = false;
  }
  el('retry').onclick = () => location.reload();
  function send(code,down) {
    canvas.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', {
      code, key:keyNames[code] || code.slice(-1).toLowerCase(),
      bubbles:true, cancelable:true, view:window
    }));
  }
  function tap(code) {
    focus();
    send(code,true);
    send(code,false);
  }
  const meter = document.createElement('button');
  meter.id = 'frame-meter';
  meter.setAttribute('aria-label','フレームメーター');
  meter.setAttribute('aria-keyshortcuts','J');
  meter.title = 'フレームメーターを切り替える（J）';
  meter.innerHTML = '<kbd>J</kbd> メーター <b></b>';
  meter.addEventListener('pointerdown',e=>e.preventDefault());
  meter.onclick = () => tap('KeyJ');
  function syncMeter() {
    const visible = canvas.dataset.frameMeter !== 'off';
    meter.setAttribute('aria-pressed',String(visible));
    meter.querySelector('b').textContent = visible ? 'ON' : 'OFF';
  }
  syncMeter();
  function syncKeys() {
    const next = new Set([...pointers.values()].flat());
    keys.forEach(key => { if (!next.has(key)) send(key,false); });
    next.forEach(key => { if (!keys.has(key)) send(key,true); });
    keys.clear();
    next.forEach(k => keys.add(k));
    document.querySelectorAll('[data-direction]').forEach(n => n.classList.toggle('down',keys.has(n.dataset.direction)));
    document.querySelectorAll('[data-code]').forEach(n => n.classList.toggle('down',n.dataset.code.split(' ').every(k=>keys.has(k))));
  }
  function releaseAll() {
    pointers.clear();
    syncKeys();
  }
  function controls(show) {
    releaseAll();
    arcade.classList.toggle('pad', show);
    canvas.dataset.controls = show ? 'touch' : 'keyboard';
    canvas.dispatchEvent(new Event('maai-controls'));
    el('pad').setAttribute('aria-pressed', String(show));
    updateUI();
  }
  function updateUI() {
    const screen = canvas.dataset.screen;
    const battle = screen === 'battle';
    const muted = canvas.dataset.muted === 'yes';
    const hasPad = arcade.classList.contains('pad');
    if (battle !== arcade.classList.contains('battle')) releaseAll();
    arcade.classList.toggle('battle',battle);
    el('sound').classList.toggle('off',muted);
    el('sound').setAttribute('aria-label',muted ? '音を出す' : '音を消す');
    el('weak').dataset.code = battle ? 'KeyF' : 'Escape';
    el('strong').dataset.code = battle ? 'KeyG' : screen==='help' ? 'KeyQ' : 'Enter';
    el('weak').textContent = battle ? '弱' : '戻る';
    el('strong').textContent = battle ? '強' : screen==='help' ? '閉じる' : '決定';
    el('guide').disabled = !['title','select','battle','pause','help'].includes(screen);
    el('skip').hidden = el('pause').hidden = !battle;
    el('instructions').innerHTML = screen==='help' ? (hasPad ? '「閉じる」でゲームに戻ります' : '<kbd>Q</kbd> ガイドを閉じる') : hasPad
      ? (battle ? '後ろでガード　同方向を2回でステップ　↓↘→ ＋ 弱で必殺、満タン時は ＋ 強で超必殺' : '方向パッドで選択して「決定」を押してください')
      : (battle ? '<kbd>W A S D</kbd> 移動 <kbd>F</kbd> 弱 <kbd>G</kbd> 強 <kbd>F + G</kbd> 投げ <kbd>S → D → F</kbd> 必殺 <kbd>S → D → G</kbd> 超必殺 <kbd>Space</kbd> ポーズ'
        : '<kbd>↑ ↓ ← →</kbd> 選択 <kbd>Enter</kbd> 決定 <kbd>Esc</kbd> 戻る');
    if (!hasPad && (battle || screen==='pause' || screen==='settings')) el('instructions').append(meter);
    if (screen && !launched) {
      launched = true;
      clearTimeout(watch);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el('loading').hidden = true;
        focus();
      }));
    }
  }
  new MutationObserver(updateUI).observe(canvas,{attributes:true,attributeFilter:['data-screen','data-muted']});
  controls(touchDevice.matches);
  el('guide').onclick = () => tap('KeyQ');
  el('sound').onclick = () => tap('KeyM');
  el('pad').onclick = () => { controls(!arcade.classList.contains('pad')); focus(); };
  el('expand').onclick = async () => {
    focus();
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (arcade.requestFullscreen && document.fullscreenEnabled) await arcade.requestFullscreen();
      else arcade.classList.toggle('expanded');
    } catch (_) { arcade.classList.toggle('expanded'); }
    focus();
  };
  document.addEventListener('fullscreenchange', () => { releaseAll(); focus(); });
  document.querySelectorAll('nav button').forEach(b => b.addEventListener('pointerdown',e => e.preventDefault()));
  window.addEventListener('blur',releaseAll);
  window.addEventListener('pagehide',releaseAll);
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape') arcade.classList.remove('expanded');
    if(launched && e.target===document.body && !e.ctrlKey && !e.metaKey && !e.altKey && e.key!=='Tab') {
      focus(); send(e.code,true);
    }
  });
  document.addEventListener('contextmenu',e=>{if(arcade.contains(e.target))e.preventDefault()});
  const stick = el('stick');
  function steer(e) {
    const rect = stick.getBoundingClientRect();
    const dx = (e.clientX-rect.left)/rect.width-.5;
    const dy = (e.clientY-rect.top)/rect.height-.5;
    const pressed = [];
    const ratio = arcade.classList.contains('battle') ? .44 : 1;
    if(Math.abs(dx)>.092 && Math.abs(dx)>=Math.abs(dy)*ratio) pressed.push(dx<0?'KeyA':'KeyD');
    if(Math.abs(dy)>.092 && Math.abs(dy)>Math.abs(dx)*ratio) pressed.push(dy<0?'KeyW':'KeyS');
    pointers.set(e.pointerId,pressed);
    syncKeys();
  }
  for(const target of [stick,...document.querySelectorAll('#controls button')]) {
    target.addEventListener('pointerdown',e=>{
      e.preventDefault();
      if(!launched || e.button!==0) return;
      focus();
      target.setPointerCapture(e.pointerId);
      if(target === stick) return steer(e);
      pointers.set(e.pointerId,target.dataset.code.split(' '));
      syncKeys();
    });
    if (target===stick) target.addEventListener('pointermove', e=>{
      if (pointers.has(e.pointerId) && stick.hasPointerCapture(e.pointerId)) steer(e);
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      target.addEventListener(type,e=>{if(pointers.delete(e.pointerId)) syncKeys()});
    }
  }
  // Only the two Godot game assets pass through this loader.
  window.maaiFetch = async file => {
    const wasm = file==='maai.wasm';
    const path = wasm ? 'engine.bin' : file;
    const res = await fetch(path+'?v='+window.maaiVersion);
    if(!res.ok || !wasm) return res;
    return new Response(res.body.pipeThrough(new DecompressionStream('gzip')), {
      headers: {'Content-Type':'application/wasm'}
    });
  };
  async function boot(){
    try {
      if (!window.Engine) throw new Error('Engine not loaded');
      const missing = Engine.getMissingFeatures({threads:false});
      if(missing.length || !window.DecompressionStream) {
        fail('WebGL 2対応の新しいブラウザで開いてください。');
        return;
      }
      const game = new Engine({...window.maaiConfig,canvas});
      await game.startGame({
        onProgress(current,total){
          if (!total || launched) return;
          const done = Math.min(100, Math.floor(current/total*100));
          el('progress').value=done;
          el('status').textContent=done>=100 ? '対戦準備中…' : '読み込み中　'+done+'%';
        },
        onExit: () => fail('ゲームを起動できませんでした。')
      });
      if (!launched) watch = setTimeout(()=>fail('起動に時間がかかっています。再読み込みをお試しください。'), 45000);
    }catch(e){
      console.error(e);
      fail('読み込みに失敗しました。通信環境を確認して再度お試しください。');
    }
  }
  boot();
})();
