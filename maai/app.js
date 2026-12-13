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
  trainingPreference('Reversal',9);
  trainingPreference('Wakeup',9);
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
  const pro = el('pro2');
  const panel = el('pro2-panel');
  const wake = el('pro2-wake');
  const add = el('pro2-add');
  const off = el('pro2-off');
  const savedUSB = 'maai.pro2';
  let choosing = false;
  const hub = new window.MaaiPro2Hub(navigator.hid, navigator.usb, () => {
    syncPro();
    updateUI();
  });
  if (hub.hid) window.maaiPro2 = hub;
  pro.hidden = touchDevice.matches && !hub.hid;
  function showPanel(visible) {
    panel.hidden = !visible;
    pro.setAttribute('aria-expanded',String(visible));
  }
  function syncPro(message = '', open = false) {
    const ready = hub.slots.flatMap((s,i)=>s?.status === 2 ? [(i+1)+'P'] : []);
    // USB slots and player numbers differ when a generic pad joined first.
    const seats = (canvas.dataset.pads || '').split(',').flatMap((type,i)=>type==='pro'?[(i+1)+'P']:[]);
    if (seats.length === ready.length) ready.splice(0,ready.length,...seats);
    const active = hub.slots.filter(Boolean);
    const silent = active.some(s=>s.status === 4);
    const failed = active.some(s=>s.status === 5);
    const starting = active.some(s=>s.status === 1);
    const label = ready.length ? 'プロコン '+ready.join('・') : 'プロコン接続';
    pro.dataset.ready = String(ready.length);
    pro.querySelector('span').textContent = label;
    pro.classList.toggle('waiting',silent || failed);
    pro.setAttribute('aria-label','Switch 2 '+label);
    pro.title = ready.length ? label+' 接続中（追加・解除）' : 'Switch 2 Pro コントローラーをUSB接続';
    pro.disabled = wake.disabled = add.disabled = off.disabled = choosing;
    wake.hidden = !silent || !hub.usb;
    off.hidden = active.length === 0;
    add.hidden = !hub.hid || starting || silent || (ready.length === 2);
    add.textContent = failed || !active.length ? 'プロコンを選択' : 'もう1台接続';
    if (!message) {
      if (!hub.hid) message = 'USB接続にはPC版のChromeまたはEdgeを使い、HTTPSのゲームページを開いてください。';
      else if (failed) message = 'プロコンを開けません。ほかのゲームや操作アプリを閉じて、選び直してください。';
      else if (silent) message = hub.usb
        ? 'まだ入力が届いていません。「USB入力を開始」を押し、先ほどと同じ Switch 2 Pro Controller を選んでください。'
        : '入力の開始にはWebUSBが必要です。PC版のChromeまたはEdgeで開いてください。';
      else if (starting) message = 'USBからの入力を確認しています…';
      else if (ready.length) message = ready.join('・')+' に接続中。'+(ready.length===1 && !canvas.dataset.pads?.includes('pad') ? 'もう1台のプロコンを選ぶか、汎用パッドのボタンを押すと、ふたり対戦で使えます。' : '操作ガイドで各パッドの反応を確認できます。');
      else message = 'データ通信対応のUSBケーブルでPCにつなぎ、Switch 2 Pro Controller を選んでください。';
    }
    el('pro2-message').textContent = message;
    showPanel(open || silent || failed);
  }
  async function choosePro(start) {
    if (choosing) return;
    if (!hub.hid) return syncPro('',true);
    let message = '';
    try {
      choosing = true;
      syncPro();
      if (start) await hub.wake();
      else if (await hub.choose()) {
        try { localStorage.setItem(savedUSB,'on'); } catch {}
      } else message = '接続をキャンセルしました。機器が表示されない場合はUSBケーブルを確認してください。';
    } catch (e) {
      message = e.name === 'NotFoundError' ? '機器が選ばれませんでした。USB接続を確認してもう一度お試しください。'
        : '接続できませんでした。機器の許可を確認し、ほかのゲームを閉じてUSBケーブルを挿し直してください。';
    } finally {
      choosing = false;
      syncPro(message,!!message);
      focus();
    }
  }
  pro.onclick = () => {
    if (!panel.hidden) { showPanel(false); focus(); }
    else if (hub.slots.some(Boolean)) syncPro('',true);
    else choosePro(false);
  };
  add.onclick = () => choosePro(false);
  wake.onclick = () => choosePro(true);
  off.onclick = () => {
    try { localStorage.removeItem(savedUSB); } catch {}
    hub.stop();
    showPanel(false);
    focus();
  };
  el('pro2-close').onclick = () => { showPanel(false); focus(); };
  document.addEventListener('pointerdown',e=>{
    if (!panel.hidden && !panel.contains(e.target) && !pro.contains(e.target)) showPanel(false);
  });
  window.addEventListener('keydown',e=>{
    if (e.key==='Escape' && !panel.hidden) {
      e.preventDefault();
      e.stopImmediatePropagation();
      showPanel(false);
      focus();
    }
  },true);
  window.addEventListener('blur',()=>hub.clearEdges());
  window.addEventListener('focus',()=>hub.clearEdges());
  window.addEventListener('pagehide',()=>hub.stop());
  function restorePro() {
    try { if (localStorage.getItem(savedUSB)==='on') hub.restore().catch(()=>{}); } catch {}
  }
  window.addEventListener('pageshow',e=>{ if (e.persisted) restorePro(); });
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
    const facingLeft = canvas.dataset.facing === 'left';
    const forward = facingLeft ? '←' : '→';
    const frontKey = facingLeft ? 'A' : 'D';
    const backKey = facingLeft ? 'D' : 'A';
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
      ? (battle ? '後ろでガード　後ろ＋投げで左右入替　↓ '+forward+' ＋ 弱で必殺、満タン時は ＋ 強で超必殺' : '方向パッドで選択して「決定」を押してください')
      : (battle ? '<kbd>W A S D</kbd> 移動 <kbd>F</kbd> 弱 <kbd>G</kbd> 強 <kbd>F + G</kbd> 投げ <kbd>'+backKey+' + F + G</kbd> 後ろ投げ <kbd>S → '+frontKey+' ＋ F / G</kbd> 必殺 / 超必殺 <kbd>Space</kbd> ポーズ'
        : '<kbd>↑ ↓ ← →</kbd> 選択 <kbd>Enter</kbd> 決定 <kbd>Esc</kbd> 戻る');
    const seats = (canvas.dataset.pads || 'none,none').split(',');
    if (seats[0]==='pro' && !hasPad) {
      el('instructions').innerHTML = screen==='help' ? '<kbd>B</kbd> ガイドを閉じる' : battle
        ? '<kbd>B</kbd> 弱 <kbd>A</kbd> 強 <kbd>ZR</kbd> 投げ <kbd>後ろ ＋ ZR</kbd> 後ろ投げ <kbd>↓ '+forward+' ＋ B / A</kbd> 必殺 / 超必殺 <kbd>＋</kbd> ポーズ'
        : '<kbd>十字キー / 左スティック</kbd> 選択 <kbd>A</kbd> 決定 <kbd>B</kbd> 戻る';
    } else if (seats[0]==='pad' && !hasPad) {
      el('instructions').innerHTML = battle
        ? '<kbd>下ボタン</kbd> 弱 <kbd>右ボタン</kbd> 強 <kbd>同時押し</kbd> 投げ <kbd>後ろ ＋ 同時押し</kbd> 後ろ投げ <kbd>START</kbd> ポーズ'
        : '<kbd>十字キー / 左スティック</kbd> 選択 <kbd>右ボタン</kbd> 決定 <kbd>下ボタン</kbd> 戻る';
    }
    if (!hasPad && seats.includes('pro') && seats.includes('pad')) {
      el('instructions').innerHTML = seats.map((type,i)=>{
        const proPad = type==='pro';
        const hint = battle ? (proPad?'B 弱・A 強・ZR 投げ':'下ボタン 弱・右ボタン 強・同時押し 投げ')
          : (proPad?'A 決定・B 戻る':'右ボタン 決定・下ボタン 戻る');
        return '<kbd>'+(i+1)+'P '+(proPad?'プロコン':'汎用パッド')+'</kbd> '+hint;
      }).join('　') + (battle ? '　後ろ＋投げで左右入替' : '');
    }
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
  new MutationObserver(updateUI).observe(canvas,{attributes:true,attributeFilter:['data-screen','data-muted','data-facing']});
  new MutationObserver(()=>{
    syncPro('', !panel.hidden && hub.slots.some(Boolean));
    updateUI();
  }).observe(canvas,{attributes:true,attributeFilter:['data-pads']});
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
  restorePro();
  boot();
})();
