(() => {
  const scroll = document.getElementById('scroll');
  const muteBtn = document.getElementById('mute');
  const closeBtn = document.getElementById('closeBtn');
  let audioStarted = false;
  let burst = () => {};   // étincelles à l'ouverture (défini plus bas)

  /* ======================= MUSIQUE ======================= */
  const sound = { muted:false, rain:null, rainStopped:false, letter:null };

  function startMusic(){            // affiche le bouton ♪ et masque l'indice au premier clic
    audioStarted = true;
    document.body.classList.add('started');
  }

  function setMuted(m){
    sound.muted = m;
    if (sound.letter) sound.letter.muted = m;
    if (sound.rain) sound.rain.muted = m;
    muteBtn.textContent = m ? '✕' : '♪';
    muteBtn.style.opacity = m ? .6 : 1;
  }
  muteBtn.addEventListener('click', e => { e.stopPropagation(); setMuted(!sound.muted); });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden){ sound.letter && sound.letter.pause(); sound.rain && sound.rain.pause(); }
    else {
      sound.letter && sound.letter.play().catch(()=>{});
      sound.rain && !sound.rainStopped && sound.rain.play().catch(()=>{});
    }
  });

  /* Pluie : démarre dès l'arrivée sur la page (ou au 1er geste si le navigateur bloque), jusqu'au déverrouillage */
  function startRain(){
    if (sound.rainStopped) return;
    if (!sound.rain){
      sound.rain = new Audio('audio/pluie.mp3');
      sound.rain.loop = true; sound.rain.volume = .6; sound.rain.muted = sound.muted;
    }
    sound.rain.play().then(() => {
      ['pointerdown','keydown','touchstart'].forEach(ev => removeEventListener(ev, startRain));
    }).catch(() => {});
  }
  function stopRain(){
    if (sound.rainStopped) return;
    sound.rainStopped = true;
    const r = sound.rain; if (!r) return;
    ['pointerdown','keydown','touchstart'].forEach(ev => removeEventListener(ev, startRain));
    const iv = setInterval(() => {
      r.volume = Math.max(0, r.volume - .03);
      if (r.volume <= 0){ clearInterval(iv); r.pause(); }
    }, 60);
  }
  startRain();                                               // essai immédiat
  ['pointerdown','keydown','touchstart'].forEach(ev => addEventListener(ev, startRain));  // sinon au premier geste

  /* Musique de la lettre : démarre quand le parchemin s'ouvre, l'ambiance s'efface en fondu */
  function playLetterMusic(){
    if (sound.letter) return;
    const a = new Audio('audio/lettre.mp3');
    a.loop = true; a.volume = 0; a.muted = sound.muted;
    a.play().then(() => {
      sound.letter = a;
      let t = 0;
      const iv = setInterval(() => {
        t += 1/40;
        a.volume = Math.min(.7, t * .7);
        if (t >= 1) clearInterval(iv);
      }, 75);
    }).catch(() => {});      // fichier absent : on garde l'ambiance
  }

  /* ======================= OUVERTURE ======================= */
  function openScroll(){
    if (scroll.classList.contains('open') || scroll.classList.contains('breaking')) return;
    startMusic();                       // dans le clic => autorisé par le navigateur
    stopRain();                         // la pluie s'arrête : le sceau est brisé
    playLetterMusic();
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
  let inkRect = null, coveredCount = 0, barK = -1;
  function sizeCanvas(){
    inkRect = ink.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ink.width = ink.height = Math.round(inkRect.width * dpr);
    ictx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // la lueur orange est faite en CSS (filter sur le canvas, calculé par la carte graphique) :
    // shadowBlur du canvas était recalculé à chaque segment et coûtait très cher
    ictx.lineCap = 'round'; ictx.lineJoin = 'round'; ictx.lineWidth = 7;
    ictx.strokeStyle = '#ffe29a';
  }
  function coverage(){ return coveredCount / (pts.length || 1); }
  function setBar(k){ barFill.style.transform = 'scaleX(' + k.toFixed(3) + ')'; }
  function updateBar(){
    const k = Math.round(Math.min(1, coverage() / NEED) * 200) / 200;
    if (k === barK) return;            // rien n'a changé : on ne touche pas au style
    barK = k; setBar(k);
    wrap.style.setProperty('--p', (.28 + .72 * k).toFixed(3));
  }
  function setMsg(m){ if (lockMsg.textContent !== m) lockMsg.textContent = m; }
  function resetInk(msg){
    ictx.clearRect(0, 0, ink.width, ink.height);
    covered = pts.map(() => false); coveredCount = 0; barK = -1;
    drawn = near = len = 0; last = null; solved = false;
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
    document.body.classList.add('locking');   // met en pause le décor caché derrière le sceau
    sizeCanvas(); buildWaypoints(); resetInk();
    startChakraLoop();
  }
  function hideLock(){ lock.classList.remove('show'); document.body.classList.remove('locking'); drawing = false; }

  function toPt(e){
    const r = inkRect;                  // position mise en cache : pas de recalcul de mise en page à chaque mouvement
    const cx = e.clientX - r.left, cy = e.clientY - r.top;
    return { cx, cy, x: cx / r.width * 200, y: cy / r.height * 200 };
  }
  const TOL2 = TOL * TOL, NEAR2 = (TOL * 1.1) ** 2;
  function sample(p){
    let min = 1e9;
    for (let i = 0; i < pts.length; i++){
      const dx = pts[i].x - p.x, dy = pts[i].y - p.y, d = dx * dx + dy * dy;   // distance au carré : pas de racine
      if (d < min) min = d;
      if (d < TOL2 && !covered[i]){ covered[i] = true; coveredCount++; }
    }
    drawn++; if (min < NEAR2) near++;
  }
  function addSeg(a, b){
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / 4)); len += d;
    for (let i = 1; i <= n; i++) sample({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n });
  }
  ink.addEventListener('pointerdown', e => {
    if (solved) return;
    ink.setPointerCapture(e.pointerId);
    inkRect = ink.getBoundingClientRect();
    drawing = true; last = toPt(e); sample(last);
    ictx.beginPath(); ictx.moveTo(last.cx, last.cy); ictx.lineTo(last.cx + .01, last.cy); ictx.stroke();
  });
  ink.addEventListener('pointermove', e => {
    if (!drawing) return;
    // tous les points reçus depuis la dernière image, tracés en un seul chemin
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    const list = evs.length ? evs : [e];
    ictx.beginPath(); ictx.moveTo(last.cx, last.cy);
    for (const ev of list){
      const p = toPt(ev);
      ictx.lineTo(p.cx, p.cy);
      addSeg(last, p); last = p;
    }
    ictx.stroke();
    updateBar();
    if (len > guideLen * MAXLEN){ drawing = false; return fail('Trop de traits : le sceau doit être tracé une seule fois, proprement.'); }
    const c = Math.round(coverage() * 100);
    setMsg(c < 30 ? 'Continue…' : c < 70 ? 'Le sceau prend forme…' : 'Presque…');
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
    if (lock.classList.contains('show')){ sizeChakra(); cacheCenter(); }
  });

  /* Petites images de lueur dessinées une seule fois, puis simplement recopiées :
     bien plus rapide que de recréer un dégradé pour chaque particule à chaque image */
  function makeSprite(r, stops){
    const c = document.createElement('canvas'); c.width = c.height = r * 2;
    const g = c.getContext('2d'), gr = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2);
    return c;
  }
  const SPR_CHAKRA = makeSprite(16, [[0, 'rgba(215,250,255,1)'], [.4, 'rgba(110,200,255,.6)'], [1, 'rgba(60,130,255,0)']]);
  const SPR_MOUSE  = makeSprite(46, [[0, 'rgba(190,240,255,.7)'], [1, 'rgba(80,160,255,0)']]);
  const SPR_FLY    = makeSprite(16, [[0, 'rgba(200,228,255,1)'], [1, 'rgba(120,170,255,0)']]);
  const SPR_SPARK  = makeSprite(16, [[0, 'rgba(255,226,150,1)'], [1, 'rgba(255,140,50,0)']]);

  /* ======================= CHAKRA : bouger la souris pour nourrir le sceau ======================= */
  const CHARGE_PER_PX = 1 / 6000;   // distance à parcourir (≈ 6000 px de mouvement)
  const DECAY = .08;                // perte par seconde quand on s'arrête
  const MAX_PARTS = 350;            // limite de particules à l'écran
  const rnd = (a, b) => a + Math.random() * (b - a);
  const chv = document.getElementById('chakra'), chx = chv.getContext('2d');
  let chParts = [], mouse = { x: -100, y: -100, a: 0 }, chT = 0, lastMsg = '', chRunning = false, shownC = -1;
  function sizeChakra(){ chv.width = innerWidth; chv.height = innerHeight; }
  function cacheCenter(){ const r = guide.getBoundingClientRect(); center = { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; }
  function setCharge(c){
    c = Math.round(c * 400) / 400;
    if (c === shownC) return;         // même valeur : on évite de relancer le rendu CSS
    shownC = c;
    wrap.style.setProperty('--c', c.toFixed(4));
    if (phase === 2) setBar(c);
  }

  addEventListener('pointermove', e => {
    if (phase !== 2 || finished || !lock.classList.contains('show')) return;
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (lastMove){
      const d = Math.min(70, Math.hypot(e.clientX - lastMove.x, e.clientY - lastMove.y));
      if (d > 0){
        charge = Math.min(1, charge + d * CHARGE_PER_PX);
        lastMoveT = performance.now(); mouse.a = 1;
        const n = Math.min(4, 1 + ((d / 14) | 0), MAX_PARTS - chParts.length);
        for (let i = 0; i < n; i++) chParts.push({
          x: e.clientX + rnd(-6, 6), y: e.clientY + rnd(-6, 6), vx: rnd(-1, 1), vy: rnd(-1, 1),
          life: 1, sw: rnd(.6, 1.4) * (Math.random() < .5 ? -1 : 1)
        });
        if (charge >= 1) finalUnlock();
      }
    }
    lastMove = { x: e.clientX, y: e.clientY };
  });

  // la boucle ne tourne que pendant que le sceau est affiché
  function startChakraLoop(){
    if (chRunning) return;
    chRunning = true; chT = performance.now(); shownC = -1;
    sizeChakra();
    requestAnimationFrame(chLoop);
  }
  function chLoop(now){
    const dt = Math.min(.05, (now - chT) / 1000); chT = now;
    if (!lock.classList.contains('show')){
      chx.clearRect(0, 0, chv.width, chv.height);
      chParts = []; chRunning = false;
      return;
    }
    {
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
        if (p.life <= 0){ chParts[i] = chParts[chParts.length - 1]; chParts.pop(); continue; }
        const r = p.out ? 6 : 8;
        chx.globalAlpha = p.life;
        chx.drawImage(SPR_CHAKRA, p.x - r, p.y - r, r * 2, r * 2);
      }
      if (mouse.a > .02 && phase === 2){
        chx.globalAlpha = mouse.a;
        chx.drawImage(SPR_MOUSE, mouse.x - 46, mouse.y - 46);
        mouse.a *= Math.pow(.02, dt);
      }
      chx.globalAlpha = 1;
      chx.globalCompositeOperation = 'source-over';
    }
    requestAnimationFrame(chLoop);
  }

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
    stars = [];   // les étoiles sont déjà dans l'image de fond
    if (!still){
      leaves = [];   // pas de feuilles : ambiance nuit bleue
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
  // (une seule mise à jour par image, et aucune pendant le sceau : le décor est caché derrière)
  const root = document.documentElement;
  let tiltX = 0, tiltY = 0, tiltQueued = false;
  addEventListener('pointermove', e => {
    if (document.body.classList.contains('locking')) return;
    tiltX = e.clientX; tiltY = e.clientY;
    if (tiltQueued) return;
    tiltQueued = true;
    requestAnimationFrame(() => {
      tiltQueued = false;
      root.style.setProperty('--mx', (tiltX / innerWidth * 2 - 1).toFixed(3));
      root.style.setProperty('--my', (tiltY / innerHeight * 2 - 1).toFixed(3));
    });
  });

  let t = 0, sparksDirty = false;
  (function loop(){
    requestAnimationFrame(loop);
    if (document.body.classList.contains('locking')) return;   // décor en pause pendant le sceau
    t += .016;
    cx.clearRect(0, 0, W, H);
    for (const s of stars){
      const a = .3 + .45 * (Math.sin(t * s.sp + s.ph) * .5 + .5);
      cx.fillStyle = `rgba(228,238,255,${a})`; cx.fillRect(s.x, s.y, s.r, s.r);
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
      cx.globalAlpha = .35 + .65 * Math.max(0, Math.sin(t * 2 + f.ph));
      cx.drawImage(SPR_FLY, f.x - 9, f.y - 9, 18, 18);
    }
    cx.globalAlpha = 1;
    cx.globalCompositeOperation = 'source-over';

    if (sparksDirty) sx.clearRect(0, 0, W, H);   // on n'efface que s'il y avait quelque chose
    sparksDirty = sparks.length > 0;
    if (sparks.length){
      sx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--){
        const p = sparks[i];
        p.x += p.vx; p.y += p.vy; p.vx *= .97; p.vy = p.vy * .97 + .07; p.life -= p.dec;
        if (p.life <= 0){ sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
        const r = p.r * 4;
        sx.globalAlpha = p.life;
        sx.drawImage(SPR_SPARK, p.x - r, p.y - r, r * 2, r * 2);
      }
      sx.globalAlpha = 1;
      sx.globalCompositeOperation = 'source-over';
    }
  })();
})();

/* ======================= ÉCRITURE D'ENFANT : chaque mot bouge un peu ======================= */
(() => {
  let seed = 20261213;                       // hasard « figé » : le texte est identique à chaque visite
  const rnd = (a, b) => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return a + ((t ^ t >>> 14) >>> 0) / 4294967296 * (b - a);
  };
  document.querySelectorAll('.letter p').forEach(p => {
    const text = p.textContent.trim();
    p.textContent = '';
    text.split(/\s+/).forEach((word, i, all) => {
      const s = document.createElement('span');
      s.className = 'w'; s.textContent = word;
      s.style.setProperty('--r', rnd(-2.4, 2.4).toFixed(2) + 'deg');
      s.style.setProperty('--y', rnd(-2.2, 2.2).toFixed(1) + 'px');
      s.style.setProperty('--s', rnd(.96, 1.06).toFixed(3));
      p.appendChild(s);
      if (i < all.length - 1) p.appendChild(document.createTextNode(' '));
    });
  });
})();