(() => {
  const scroll = document.getElementById('scroll');
  const muteBtn = document.getElementById('mute');
  const closeBtn = document.getElementById('closeBtn');
  let audioStarted = false;
  let burst = () => {};   // étincelles à l'ouverture (défini plus bas)

  /* ======================= MUSIQUE ======================= */
  const sound = { el:null, ctx:null, master:null, muted:false };

  async function startMusic(){
    if (audioStarted) return;
    audioStarted = true;
    document.body.classList.add('started');
    // Le contexte audio est créé dans le geste utilisateur (obligatoire sur Safari/iOS)
    const AC = window.AudioContext || window.webkitAudioContext;
    try { sound.ctx = new AC(); sound.ctx.resume(); } catch(e){}

    // 1) Ta propre musique : dépose "ost.mp3" à côté de index.html
    const el = new Audio('ost.mp3');
    el.loop = true; el.volume = .55;
    try {
      await el.play();
      sound.el = el;
    } catch(e){
      // 2) Sinon : petite ambiance synthétisée (créée par le code, sans fichier)
      if (sound.ctx) startSynth(sound.ctx);
    }
  }

  function startSynth(ac){
    const out = ac.createGain();
    out.gain.value = 0;
    out.gain.linearRampToValueAtTime(.6, ac.currentTime + 3);
    out.connect(ac.destination);
    sound.master = out;

    // écho
    const dl = ac.createDelay(1); dl.delayTime.value = .42;
    const fb = ac.createGain(); fb.gain.value = .4;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    dl.connect(fb); fb.connect(lp); lp.connect(dl);
    const wet = ac.createGain(); wet.gain.value = .5; dl.connect(wet); wet.connect(out);
    const bus = ac.createGain(); bus.connect(out); bus.connect(dl);

    // bourdon grave
    [73.42, 110].forEach(f => {
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const flt = ac.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 380;
      const g = ac.createGain(); g.gain.value = .07;
      o.connect(flt); flt.connect(g); g.connect(bus); o.start();
    });

    // bruit (souffle / attaque du tambour)
    const nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const nd = nbuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random()*2-1;

    function taiko(t, vel){
      const o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(46, t + .28);
      const g = ac.createGain();
      g.gain.setValueAtTime(.001, t);
      g.gain.linearRampToValueAtTime(.95*vel, t + .008);
      g.gain.exponentialRampToValueAtTime(.001, t + .85);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + .9);
      const n = ac.createBufferSource(); n.buffer = nbuf;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(.35*vel, t); ng.gain.exponentialRampToValueAtTime(.001, t + .09);
      n.connect(f); f.connect(ng); ng.connect(bus); n.start(t); n.stop(t + .12);
    }

    function flute(t, freq, dur){
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
      const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq*2;
      const lfo = ac.createOscillator(); lfo.frequency.value = 5.2;
      const lg = ac.createGain(); lg.gain.value = freq*.008;
      lfo.connect(lg); lg.connect(o.frequency);
      const g = ac.createGain(), g2 = ac.createGain(); g2.gain.value = .06;
      g.gain.setValueAtTime(.0001, t);
      g.gain.linearRampToValueAtTime(.2, t + .16);
      g.gain.setValueAtTime(.2, t + dur*.7);
      g.gain.linearRampToValueAtTime(.0001, t + dur);
      // souffle
      const n = ac.createBufferSource(); n.buffer = nbuf; n.loop = true;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq*2; bp.Q.value = 6;
      const ng = ac.createGain(); ng.gain.value = .5;
      o.connect(g); o2.connect(g2); g2.connect(g);
      n.connect(bp); bp.connect(ng); ng.connect(g);
      g.connect(bus);
      [o,o2,lfo,n].forEach(x => { x.start(t); x.stop(t + dur + .1); });
    }

    // gamme japonaise (Hirajoshi en ré)
    const scale = [293.66, 329.63, 349.23, 440.00, 466.16];
    const beat = .78;
    let idx = 2, bar = 0, next = ac.currentTime + .3;

    function scheduleBar(t){
      taiko(t, 1);
      taiko(t + beat*2, .55);
      if (bar % 2) taiko(t + beat*3, .4);
      if (bar % 4 === 3) { taiko(t + beat*3.5, .5); taiko(t + beat*3.75, .6); }
      let tt = t + beat*(Math.random() < .5 ? 0 : .5);
      while (tt < t + beat*3.4){
        if (Math.random() < .25){ tt += beat*.75; continue; }
        idx = Math.max(0, Math.min(scale.length-1, idx + Math.floor(Math.random()*5) - 2));
        const f = scale[idx] * (Math.random() < .3 ? 2 : 1);
        const d = beat * (1 + Math.random()*1.4);
        flute(tt, f, d);
        tt += d;
      }
      bar++;
    }
    setInterval(() => {
      if (ac.state === 'closed') return;
      while (next < ac.currentTime + 2){ scheduleBar(next); next += beat*4; }
    }, 400);
  }

  function setMuted(m){
    sound.muted = m;
    if (sound.el) sound.el.muted = m;
    if (sound.master && sound.ctx) sound.master.gain.setTargetAtTime(m ? 0 : .6, sound.ctx.currentTime, .15);
    muteBtn.textContent = m ? '✕' : '♪';
    muteBtn.style.opacity = m ? .6 : 1;
  }
  muteBtn.addEventListener('click', e => { e.stopPropagation(); setMuted(!sound.muted); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden){ sound.el && sound.el.pause(); sound.ctx && sound.ctx.suspend(); }
    else if (audioStarted){ sound.el && sound.el.play().catch(()=>{}); sound.ctx && sound.ctx.resume(); }
  });

  /* ======================= OUVERTURE ======================= */
  function openScroll(){
    if (scroll.classList.contains('open') || scroll.classList.contains('breaking')) return;
    startMusic();                       // dans le clic => autorisé par le navigateur
    document.body.classList.add('opened');
    scroll.classList.add('breaking');   // le sceau se brise
    const sr = document.getElementById('seal').getBoundingClientRect();
    burst(sr.left + sr.width/2, sr.top + sr.height/2);
    document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 900);
    setTimeout(() => {
      scroll.classList.remove('breaking');
      scroll.classList.add('open');
    }, 480);
  }
  function closeScroll(e){
    e.stopPropagation();
    scroll.classList.remove('open');
    scroll.querySelector('.paper-inner').scrollTop = 0;
  }
  scroll.addEventListener('click', () => { if (!scroll.classList.contains('open')) showLock(); });
  closeBtn.addEventListener('click', closeScroll);

  /* ======================= SCEAU À DESSINER ======================= */
  const lock = document.getElementById('lock');
  const lockBox = document.getElementById('lockBox');
  const guide = document.getElementById('guide');
  const ink = document.getElementById('ink');
  const ictx = ink.getContext('2d');
  const barFill = document.getElementById('barfill');
  const lockMsg = document.getElementById('lockMsg');
  const TOL = 8;      // distance (sur 200) pour "toucher" un point du tracé
  const NEED = .72;   // part du tracé à couvrir
  const ACC = .70;    // part des points qui doivent rester proches du tracé
  const MAXLEN = 1.8; // longueur maxi dessinée, en multiple de la longueur du tracé
  let guideLen = 0, len = 0;
  let pts = [], covered = [], drawing = false, drawn = 0, near = 0, solved = false, last = null;
  let phase = 1, charge = 0, finished = false, lastMove = null, lastMoveT = 0, center = { x: 0, y: 0, r: 100 };
  const lockTitle = lock.querySelector('h2'), wrap = guide.parentElement;

  // points du tracé (squelette du tampon), en unités 0..200
  const SEAL_SP = 5.5;
  const SEAL_PTS = [[88.1,8.1],[103.1,9.4],[82.8,9.7],[93.1,10.6],[108.7,10.9],[123.4,11.2],[76.2,12.2],[114.1,12.8],[128.8,12.8],[70.6,13.4],[85.6,14.7],[104.7,14.7],[133.8,15.3],[64.7,15.9],[121.6,16.6],[79.4,16.9],[110.0,16.9],[97.8,17.8],[73.4,18.4],[129.1,18.4],[59.7,18.8],[138.1,18.8],[66.2,21.2],[142.8,21.9],[135.3,23.8],[58.1,24.4],[50.9,25.0],[146.6,25.9],[62.5,27.8],[54.7,29.1],[151.6,29.1],[157.2,29.1],[49.1,30.3],[44.4,33.4],[159.7,34.1],[153.1,34.4],[40.6,37.5],[111.2,37.5],[116.9,39.1],[35.3,39.4],[46.9,39.4],[156.2,39.4],[161.9,39.4],[65.9,40.0],[167.5,40.3],[70.9,42.5],[42.5,43.1],[120.6,43.1],[32.2,44.1],[170.3,45.3],[141.6,46.2],[73.4,47.5],[164.1,48.1],[122.2,48.4],[35.6,48.8],[145.6,50.0],[30.0,50.3],[172.5,50.6],[71.9,52.8],[119.7,53.4],[26.2,54.4],[147.2,55.3],[97.5,55.6],[175.0,55.9],[21.2,57.5],[69.1,57.8],[75.0,57.8],[122.5,58.4],[142.5,58.4],[101.6,59.7],[25.9,60.6],[80.0,60.9],[177.5,61.3],[65.9,62.8],[138.8,62.8],[18.4,63.7],[120.3,63.7],[84.7,64.1],[105.0,64.4],[181.2,65.6],[134.4,66.2],[22.8,67.2],[62.8,67.5],[89.1,67.5],[107.5,69.4],[121.6,69.4],[130.0,69.7],[184.7,70.3],[15.6,70.9],[59.4,71.9],[91.9,72.5],[20.6,74.1],[180.6,74.1],[120.6,75.0],[55.6,75.9],[15.0,76.6],[95.9,78.1],[184.4,78.1],[81.2,78.8],[139.7,78.8],[134.1,79.4],[52.2,80.3],[74.7,80.3],[128.4,80.3],[120.9,80.6],[100.6,81.2],[17.5,81.6],[69.1,82.5],[148.1,82.5],[181.2,82.8],[57.2,83.1],[115.0,83.8],[63.1,84.1],[10.6,84.7],[104.7,85.0],[186.2,85.3],[49.7,85.6],[143.4,85.6],[73.8,85.9],[16.6,87.2],[181.9,88.8],[45.9,89.7],[103.1,90.3],[146.6,90.3],[188.8,90.3],[13.1,91.6],[72.5,91.6],[141.6,92.8],[42.2,94.1],[130.3,94.4],[182.2,94.7],[85.3,95.6],[103.1,95.9],[124.1,95.9],[188.8,95.9],[10.6,96.6],[90.9,96.9],[146.2,96.9],[72.2,97.2],[79.1,97.5],[117.8,97.5],[38.1,97.8],[111.2,99.1],[67.8,100.6],[185.9,100.9],[13.8,101.2],[103.4,101.6],[142.8,101.6],[34.1,101.9],[60.3,101.9],[44.7,103.8],[72.2,104.1],[83.1,104.1],[55.6,105.0],[189.7,105.0],[147.2,105.3],[17.2,105.6],[29.7,105.6],[50.0,105.9],[100.6,106.6],[141.6,107.2],[184.7,107.5],[86.6,108.4],[128.4,109.1],[13.1,109.4],[72.2,109.7],[134.1,110.3],[122.8,110.6],[190.3,110.6],[103.4,111.6],[18.1,111.9],[116.9,111.9],[140.0,112.5],[111.2,113.1],[183.8,113.1],[85.0,114.1],[51.2,114.7],[13.1,115.0],[72.2,115.3],[188.8,115.9],[103.4,117.2],[143.1,117.2],[66.6,117.5],[81.2,118.4],[55.0,118.8],[183.4,118.8],[15.0,120.3],[71.9,120.9],[178.8,121.9],[63.1,122.2],[77.5,122.5],[102.8,122.8],[143.1,122.8],[94.4,123.4],[57.8,123.8],[18.1,125.0],[131.2,125.0],[136.9,125.3],[121.2,125.9],[182.2,126.2],[71.9,126.6],[90.0,127.2],[114.4,127.2],[100.3,127.8],[108.1,128.4],[142.8,128.4],[176.9,128.8],[14.4,129.1],[59.4,129.4],[85.0,130.3],[183.4,131.9],[19.1,132.2],[71.9,132.2],[80.0,133.1],[123.8,133.4],[110.6,133.8],[142.8,134.1],[175.3,134.1],[128.8,136.2],[26.2,136.6],[75.0,136.9],[68.4,137.2],[16.9,137.5],[178.8,138.4],[135.3,138.8],[109.1,139.4],[40.9,140.0],[63.4,140.3],[22.5,140.6],[29.1,141.6],[174.1,141.6],[139.7,142.5],[104.4,142.8],[45.9,143.1],[58.1,143.4],[144.7,145.3],[25.0,145.6],[50.9,145.6],[171.6,146.6],[32.8,146.9],[100.9,147.5],[166.2,148.1],[148.8,149.4],[28.4,150.3],[96.2,150.6],[168.4,153.4],[32.8,154.1],[91.2,154.1],[150.6,154.7],[159.7,155.6],[85.9,156.6],[35.9,158.8],[80.0,159.1],[168.1,159.1],[156.2,160.0],[162.5,160.6],[43.1,162.2],[154.7,165.3],[47.2,165.9],[42.2,168.4],[150.9,169.4],[55.0,169.7],[156.6,170.6],[49.7,171.2],[145.6,171.2],[139.7,172.5],[58.8,174.1],[64.4,174.7],[134.4,175.6],[52.8,176.2],[69.4,177.5],[139.4,178.1],[126.9,179.1],[60.0,179.7],[74.7,180.0],[134.4,181.2],[65.3,181.6],[84.4,182.5],[121.6,182.8],[78.8,183.8],[90.9,183.8],[70.3,184.1],[103.8,184.1],[113.4,184.1],[95.9,186.6],[127.8,187.2],[108.1,187.5],[118.4,187.8],[81.9,188.4],[91.6,190.0],[100.0,190.3]];
  function buildWaypoints(){
    pts = SEAL_PTS.map(([x, y]) => ({ x, y }));
    guideLen = pts.length * SEAL_SP;
  }
  function sizeCanvas(){
    const r = ink.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    ink.width = ink.height = Math.round(r.width * dpr);
    ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ictx.lineCap = 'round'; ictx.lineJoin = 'round'; ictx.lineWidth = 7;
    ictx.strokeStyle = '#ffe29a'; ictx.shadowColor = '#ff9a3c'; ictx.shadowBlur = 14;
  }
  function coverage(){ return covered.filter(Boolean).length / (pts.length || 1); }
  function updateBar(){
    const k = Math.min(1, coverage() / NEED);
    barFill.style.width = (k * 100) + '%';
    guide.parentElement.style.setProperty('--p', (.28 + .72 * k).toFixed(3));
  }
  function resetInk(msg){
    const r = ink.getBoundingClientRect();
    ictx.clearRect(0, 0, r.width, r.height);
    covered = pts.map(() => false); drawn = near = len = 0; last = null; solved = false;
    lock.classList.remove('solved', 'phase2');
    phase = 1; charge = 0; finished = false; lastMove = null;
    wrap.style.setProperty('--c', 0); lockTitle.textContent = 'Kokôro a déposé un sceau de verrouillage sur le parchemin.';
    lockMsg.textContent = msg || 'Suis le tracé avec la souris (ou le doigt).';
    updateBar();
  }
  function showLock(){
    if (lock.classList.contains('show') || scroll.classList.contains('open') || scroll.classList.contains('breaking')) return;
    startMusic();                       // clic = geste autorisé => la musique démarre ici
    lock.classList.add('show');
    sizeCanvas(); buildWaypoints(); resetInk();
  }
  function hideLock(){ lock.classList.remove('show'); drawing = false; }

  function toPt(e){
    const r = ink.getBoundingClientRect();
    const cx = e.clientX - r.left, cy = e.clientY - r.top;
    return { cx, cy, x: cx / r.width * 200, y: cy / r.height * 200 };
  }
  function sample(p){
    let min = 1e9;
    for (let i = 0; i < pts.length; i++){
      const d = Math.hypot(pts[i].x - p.x, pts[i].y - p.y);
      if (d < min) min = d;
      if (d < TOL) covered[i] = true;
    }
    drawn++; if (min < TOL * 1.1) near++;
  }
  function addSeg(a, b){
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 4)); len += d;
    for (let i = 1; i <= n; i++) sample({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n });
  }
  ink.addEventListener('pointerdown', e => {
    if (solved) return;
    ink.setPointerCapture(e.pointerId);
    drawing = true; last = toPt(e); sample(last);
    ictx.beginPath(); ictx.moveTo(last.cx, last.cy); ictx.lineTo(last.cx + .01, last.cy); ictx.stroke();
  });
  ink.addEventListener('pointermove', e => {
    if (!drawing) return;
    const p = toPt(e);
    ictx.beginPath(); ictx.moveTo(last.cx, last.cy); ictx.lineTo(p.cx, p.cy); ictx.stroke();
    addSeg(last, p); last = p; updateBar();
    if (len > guideLen * MAXLEN){ drawing = false; return fail('Trop de traits : le sceau doit être tracé une seule fois, proprement.'); }
    const c = Math.round(coverage() * 100);
    lockMsg.textContent = c < 30 ? 'Continue…' : c < 70 ? 'Le sceau prend forme…' : 'Presque…';
  });
  function endStroke(){
    if (!drawing) return;
    drawing = false;
    const acc = drawn ? near / drawn : 1, cov = coverage();
    if (cov >= NEED && acc >= ACC) return success();
    if (drawn > 60 && acc < ACC) return fail('Trop de traits hors du tracé. Recommence en suivant les points.');
    if (cov >= NEED) return fail('Trace plus précisément, en suivant les points.');
  }
  ink.addEventListener('pointerup', endStroke);
  ink.addEventListener('pointercancel', endStroke);

  function fail(msg){
    lockMsg.textContent = msg;
    lockBox.classList.remove('shake'); void lockBox.offsetWidth; lockBox.classList.add('shake');
    setTimeout(() => resetInk('Réessaie : suis le tracé.'), 900);
  }
  // étape 1 réussie : on passe à l'infusion de chakra
  function success(){
    solved = true; phase = 2; charge = 0; finished = false; lastMove = null; lastMoveT = 0;
    lock.classList.add('phase2');
    wrap.style.setProperty('--p', 1); setCharge(0); cacheCenter(); sizeChakra();
    lockTitle.textContent = 'Insuffle ton chakra';
    lockMsg.textContent = 'Bouge la souris sur toute la page pour nourrir le sceau.';
  }
  // étape 2 réussie : le sceau est déverrouillé
  function finalUnlock(){
    if (finished) return; finished = true;
    setCharge(1); lock.classList.add('solved');
    lockMsg.textContent = 'Sceau déverrouillé !';
    for (let i = 0; i < 110; i++){
      const a = rnd(0, 6.283), v = rnd(2, 11);
      chParts.push({ x: center.x, y: center.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, out: true });
    }
    setTimeout(() => { hideLock(); openScroll(); }, 1300);
  }
  document.getElementById('clearBtn').addEventListener('click', () => resetInk());
  document.getElementById('cancelBtn').addEventListener('click', hideLock);
  addEventListener('keydown', e => { if (e.key === 'Escape' && lock.classList.contains('show')) hideLock(); });
  addEventListener('resize', () => {
    if (lock.classList.contains('show') && !solved){ sizeCanvas(); resetInk(); }
    sizeChakra(); cacheCenter();
  });

  /* ======================= CHAKRA : bouger la souris pour nourrir le sceau ======================= */
  const CHARGE_PER_PX = 1 / 6000;   // distance à parcourir (≈ 6000 px de mouvement)
  const DECAY = .08;                // perte par seconde quand on s'arrête
  const rnd = (a, b) => a + Math.random() * (b - a);
  const chv = document.getElementById('chakra'), chx = chv.getContext('2d');
  let chParts = [], mouse = { x: -100, y: -100, a: 0 }, chT = performance.now(), lastMsg = '';
  function sizeChakra(){ chv.width = innerWidth; chv.height = innerHeight; }
  function cacheCenter(){ const r = guide.getBoundingClientRect(); center = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; }
  function setCharge(c){ wrap.style.setProperty('--c', c.toFixed(3)); if (phase === 2) barFill.style.width = (c * 100) + '%'; }
  sizeChakra();

  addEventListener('pointermove', e => {
    if (phase !== 2 || finished || !lock.classList.contains('show')) return;
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (lastMove){
      const d = Math.min(70, Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y));
      if (d > 0){
        charge = Math.min(1, charge + d * CHARGE_PER_PX);
        lastMoveT = performance.now(); mouse.a = 1;
        const n = Math.min(4, 1 + ((d / 14) | 0));
        for (let i = 0; i < n; i++) chParts.push({
          x: e.clientX + rnd(-6, 6), y: e.clientY + rnd(-6, 6), vx: rnd(-1, 1), vy: rnd(-1, 1),
          life: 1, sw: rnd(.6, 1.4) * (Math.random() < .5 ? -1 : 1)
        });
        if (charge >= 1) finalUnlock();
      }
    }
    lastMove = { x: e.clientX, y: e.clientY };
  });

  (function chLoop(now){
    const dt = Math.min(.05, (now - chT) / 1000); chT = now;
    if (lock.classList.contains('show')){
      chx.clearRect(0, 0, chv.width, chv.height);
      if (phase === 2 && !finished){
        const idle = now - lastMoveT > 350;
        if (idle) charge = Math.max(0, charge - DECAY * dt);
        setCharge(charge);
        const msg = idle && lastMoveT ? 'Le chakra s\u2019\u00e9teint… continue de bouger !'
          : charge < .35 ? 'Bouge la souris sur toute la page pour nourrir le sceau.'
          : charge < .75 ? 'Le sceau s\u2019embrase…' : 'Encore un peu !';
        if (msg !== lastMsg){ lastMsg = msg; lockMsg.textContent = msg; }
      }
      chx.globalCompositeOperation = 'lighter';
      for (let i = chParts.length - 1; i >= 0; i--){
        const p = chParts[i];
        if (p.out){ p.x += p.vx; p.y += p.vy; p.vx *= .96; p.vy *= .96; p.life -= .018; }
        else {
          const dx = center.x - p.x, dy = center.y - p.y, d = Math.hypot(dx, dy) || 1;
          p.vx = (p.vx + dx / d * .55 - dy / d * .3 * p.sw) * .95;
          p.vy = (p.vy + dy / d * .55 + dx / d * .3 * p.sw) * .95;
          p.x += p.vx; p.y += p.vy; p.life -= .007;
          if (d < center.r * .55) p.life -= .05;
        }
        if (p.life <= 0){ chParts.splice(i, 1); continue; }
        const r = p.out ? 6 : 8, g = chx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, `rgba(215,250,255,${p.life})`); g.addColorStop(.4, `rgba(110,200,255,${p.life * .6})`); g.addColorStop(1, 'rgba(60,130,255,0)');
        chx.fillStyle = g; chx.beginPath(); chx.arc(p.x, p.y, r, 0, 6.283); chx.fill();
      }
      if (mouse.a > .02 && phase === 2){
        const g = chx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 46);
        g.addColorStop(0, `rgba(190,240,255,${mouse.a * .7})`); g.addColorStop(1, 'rgba(80,160,255,0)');
        chx.fillStyle = g; chx.beginPath(); chx.arc(mouse.x, mouse.y, 46, 0, 6.283); chx.fill();
        mouse.a *= Math.pow(.02, dt);
      }
      chx.globalCompositeOperation = 'source-over';
    }
    requestAnimationFrame(chLoop);
  })(performance.now());

  /* ======================= AMBIANCE : étoiles, feuilles, lucioles, étincelles ======================= */
  const cv = document.getElementById('fx'), cx = cv.getContext('2d');
  const sv = document.getElementById('sparks'), sx = sv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = (a, b) => a + Math.random() * (b - a);
  let W = 0, H = 0, stars = [], leaves = [], flies = [], sparks = [];
  const leafCols = ['#b8321f', '#d9632a', '#e8a23a', '#a02a1c'];
  const newLeaf = init => ({
    x: R(-40, W), y: init ? R(0, H) : R(-30, -8), s: R(5, 10), rot: R(0, 6.3), vr: R(-.03, .03),
    vy: R(.5, 1.3), vx: R(.2, .9), ph: R(0, 6.3), col: leafCols[(Math.random() * leafCols.length) | 0], a: R(.45, .85)
  });
  function resize(){
    W = cv.width = sv.width = innerWidth; H = cv.height = sv.height = innerHeight;
    stars = Array.from({ length: Math.round(W * H / 8000) }, () => ({ x: R(0, W), y: R(0, H * .6), r: R(.4, 1.4), ph: R(0, 6.3), sp: R(.6, 2) }));
    if (!still){
      leaves = Array.from({ length: Math.min(34, Math.round(W / 42)) }, () => newLeaf(true));
      flies = Array.from({ length: 24 }, () => ({ x: R(0, W), y: R(H * .5, H), ph: R(0, 6.3), sp: R(.3, .8) }));
    }
  }
  resize(); addEventListener('resize', resize);

  burst = (x, y) => {
    if (still) return;
    for (let i = 0; i < 120; i++){
      const a = R(0, 6.283), v = R(1.5, 9.5);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.8, life: 1, dec: R(.009, .022), r: R(1, 3.2) });
    }
  };

  // légère inclinaison 3D + parallaxe selon la souris
  const root = document.documentElement;
  addEventListener('pointermove', e => {
    root.style.setProperty('--mx', (e.clientX / innerWidth * 2 - 1).toFixed(3));
    root.style.setProperty('--my', (e.clientY / innerHeight * 2 - 1).toFixed(3));
  });

  let t = 0;
  (function loop(){
    t += .016;
    cx.clearRect(0, 0, W, H);
    for (const s of stars){
      const a = .3 + .45 * (Math.sin(t * s.sp + s.ph) * .5 + .5);
      cx.fillStyle = `rgba(255,246,222,${a})`; cx.fillRect(s.x, s.y, s.r, s.r);
    }
    for (const l of leaves){
      l.y += l.vy; l.x += l.vx + Math.sin(t * 1.3 + l.ph) * .6; l.rot += l.vr;
      if (l.y > H + 20 || l.x > W + 40){ Object.assign(l, newLeaf(false)); l.x = R(-60, W * .85); }
      cx.save(); cx.translate(l.x, l.y); cx.rotate(l.rot);
      cx.scale(1, Math.abs(Math.cos(t * 1.8 + l.ph)) * .8 + .2);
      cx.globalAlpha = l.a; cx.fillStyle = l.col; cx.beginPath();
      cx.moveTo(0, -l.s); cx.quadraticCurveTo(l.s * .85, -l.s * .2, 0, l.s); cx.quadraticCurveTo(-l.s * .85, -l.s * .2, 0, -l.s); cx.fill();
      cx.restore();
    }
    cx.globalCompositeOperation = 'lighter';
    for (const f of flies){
      f.x += Math.sin(t * f.sp + f.ph) * .5; f.y += Math.cos(t * f.sp * 1.3 + f.ph) * .35;
      if (f.x < -20) f.x = W + 20; if (f.x > W + 20) f.x = -20; if (f.y < H * .4) f.y = H; if (f.y > H + 10) f.y = H * .45;
      const a = .35 + .65 * Math.max(0, Math.sin(t * 2 + f.ph));
      const g = cx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 9);
      g.addColorStop(0, `rgba(255,240,150,${a})`); g.addColorStop(1, 'rgba(255,220,90,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(f.x, f.y, 9, 0, 6.283); cx.fill();
    }
    cx.globalCompositeOperation = 'source-over';

    sx.clearRect(0, 0, W, H);
    if (sparks.length){
      sx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--){
        const p = sparks[i];
        p.x += p.vx; p.y += p.vy; p.vx *= .97; p.vy = p.vy * .97 + .07; p.life -= p.dec;
        if (p.life <= 0){ sparks.splice(i, 1); continue; }
        const g = sx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
        g.addColorStop(0, `rgba(255,226,150,${p.life})`); g.addColorStop(1, 'rgba(255,140,50,0)');
        sx.fillStyle = g; sx.beginPath(); sx.arc(p.x, p.y, p.r * 4, 0, 6.283); sx.fill();
      }
      sx.globalCompositeOperation = 'source-over';
    }
    requestAnimationFrame(loop);
  })();
})();