(() => {
  'use strict';
  const root = document.getElementById('gallery');
  const cfg = window.GALLERY_CONFIG;
  const files = window.GALLERY_IMAGES;
  const mod = (a, n) => ((a % n) + n) % n;
  let phase = 0, frame = 0, pointer = null, lastX = 0;
  const cache = new Map(), nodes = new Map();
  let height = 0, width = 0, step = 150, wheelTimer = 0;
  let snapFrame = 0;
  function stopSnap() {
    cancelAnimationFrame(snapFrame);
    snapFrame = 0;
  }
  function snap() {
    clearTimeout(wheelTimer);
    if (pointer !== null) return;
    stopSnap();
    const from = phase, target = Math.round(phase);
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520;
    if (!duration || Math.abs(target-from) < 0.0001) {
      phase = target; schedule(); return;
    }
    let start;
    function settle(now) {
      if (start === undefined) start = now;
      const t = Math.min(1, (now-start)/duration);
      // Gentle start and finish; no overshoot or bounce.
      const ease = t*t*t*(t*(t*6-15)+10);
      phase = from+(target-from)*ease;
      schedule();
      if (t < 1) snapFrame = requestAnimationFrame(settle);
      else { phase = target; snapFrame = 0; schedule(); }
    }
    snapFrame = requestAnimationFrame(settle);
  }
  function asset(index) {
    index = mod(index, files.length);
    if (!cache.has(index)) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = schedule;
      img.src = files[index].src;
      cache.set(index, img);
    }
    return cache.get(index);
  }
  function shape(index) {
    const source = asset(index);
    const file = files[mod(index, files.length)];
    const ratio = source.naturalWidth ? source.naturalWidth/source.naturalHeight : file.width/file.height;
    const distance = Math.min(1, Math.abs(index-phase)/cfg.focusRadius);
    const emphasis = (1 + Math.cos(Math.PI * distance))/2;
    const h = height * cfg.centerHeight * (cfg.sideScale+(1-cfg.sideScale)*emphasis);
    return {w:h*ratio,h};
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(render); }
  function render() {
    frame = 0;
    if (!files.length) return;
    width = root.clientWidth; height = root.clientHeight;
    const base = Math.floor(phase), t = phase-base;
    const a = shape(base), b = shape(base+1);
    step = (a.w+b.w)/2+cfg.gap;
    const center = width/2-t*step;
    const visible = new Set();
    function place(index,x,s) {
      if(x+s.w/2 < -width/2 || x-s.w/2 > width*1.5) return;
      visible.add(index);
      let node = nodes.get(index);
      if(!node) {
        node = document.createElement('img');
        node.className = 'card'; node.draggable = false;
        node.alt = '小平真話 '+files[mod(index,files.length)].name;
        node.src = asset(index).src;
        nodes.set(index,node); root.appendChild(node);
      }
      node.style.width = s.w+'px'; node.style.height = s.h+'px';
      node.style.transform = `translate3d(${x-s.w/2}px,${-s.h/2}px,0)`;
    }
    place(base,center,a);
    for(const direction of [-1,1]) {
      let x=center, prev=a;
      for(let n=1;n<200;n++) {
        const index=base+direction*n, s=shape(index);
        x+=direction*((prev.w+s.w)/2+cfg.gap);
        place(index,x,s); prev=s;
        if(x < -width/2-s.w || x > width*1.5+s.w) break;
      }
    }
    for(const [i,node] of nodes) if(!visible.has(i)){node.remove();nodes.delete(i);}
  }
  function move(pixels) {
    phase += pixels / step * cfg.sensitivity;
    // Keep numeric precision indefinitely; the visual cycle stays identical.
    if(Math.abs(phase)>files.length*100) phase=mod(phase,files.length);
    schedule();
  }
  root.addEventListener('pointerdown', e=>{
    if(!e.isPrimary || (e.pointerType==='mouse' && e.button!==0)) return;
    clearTimeout(wheelTimer);stopSnap();
    pointer=e.pointerId;lastX=e.clientX;
    root.setPointerCapture(pointer);root.classList.add('dragging');
  });
  root.addEventListener('pointermove',e=>{
    if(e.pointerId!==pointer)return;
    move(lastX-e.clientX);lastX=e.clientX;
  });
  function release(e){if(e.pointerId===pointer){pointer=null;root.classList.remove('dragging');snap();}}
  root.addEventListener('pointerup',release);
  root.addEventListener('pointercancel',release);
  root.addEventListener('lostpointercapture',release);
  root.addEventListener('wheel',e=>{
    if(e.ctrlKey || pointer !== null)return;
    e.preventDefault();stopSnap();
    const unit=e.deltaMode===1?16:e.deltaMode===2?width:1;
    move((Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*unit);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(snap, 120);
  },{passive:false});
  window.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();clearTimeout(wheelTimer);stopSnap();phase=Math.round(phase)+(e.key==='ArrowRight'?1:-1);schedule();
    }
  });
  new ResizeObserver(schedule).observe(root);
  schedule();
})();
