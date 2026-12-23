(() => {
  const root = document.documentElement;
  const $ = s => document.querySelector(s);
  const pile = $('.pile'), frame = $('.frame'), hint = $('.hint'), title = $('.title');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // name, label, x, y (fractions of the screen), size, rotation. Later items sit on top.
  const JUNK = [
    ['clover', 'four-leaf clover', .13, .87, .72, -14],
    ['vhs', 'VHS tape', .84, .17, 1, 12],
    ['cone', 'traffic cone', .15, .2, 1.1, -10],
    ['pinwheel', 'pinwheel', .56, .85, .85, 16],
    ['uke', 'ukulele', .57, .2, 1.2, 8],
    ['tire', 'tire', .87, .49, 1.12, 0],
    ['record', 'vinyl record', .14, .45, 1.15, 0],
    ['bell', 'service bell', .84, .82, .85, 8],
    ['flamingo', 'pool flamingo', .8, .66, 1.15, 4],
    ['pizza', 'pizza', .52, .41, 1.12, -12],
    ['banana', 'banana', .34, .3, .95, -18],
    ['duck', 'rubber duck', .19, .66, 1, -8],
    ['ball', 'beach ball', .8, .34, .95, 10],
    ['crown', 'crown', .4, .74, .92, -9],
    ['mic', 'microphone', .67, .55, 1, 12],
    ['orange', 'orange slice', .27, .4, .72, 0],
    ['tv', 'TV with googly eyes', .4, .54, 1.12, -5],
  ];
  // name, size, rotation, and which corner it hangs off
  const FRAME = [
    ['pizza', 1, -12, { left: '-24%', top: '-9%' }], ['uke', 1.15, 14, { right: '-10%', top: '-3%' }],
    ['record', 1, 0, { left: '-14%', top: '27%' }], ['ball', .8, 8, { right: '-11%', top: '31%' }],
    ['cone', .9, -12, { left: '-9%', top: '60%' }], ['flamingo', .95, 6, { right: '-10%', top: '57%' }],
    ['tv', .95, -9, { left: '-6%', bottom: '-6%' }], ['crown', .85, 12, { right: '-6%', bottom: '-3%' }],
  ];

  let items = [], left = 0, unit = 0, W = 0, H = 0, nudge, top = 100;

  const size = () => { W = innerWidth; H = innerHeight; unit = Math.sqrt(W * H) * .37; };
  const put = o => { o.el.style.transform = `translate3d(${o.x - o.w / 2}px,${o.y - o.h / 2}px,0) rotate(${o.r}deg)`; };
  const place = o => {
    const k = unit * o.s / Math.max(o.nw, o.nh);
    o.w = o.nw * k; o.h = o.nh * k; o.el.style.width = o.w + 'px';
    if (!o.gone) { o.x = o.fx * W; o.y = o.fy * H; put(o); }
  };
  const count = () => {
    hint.textContent = left === JUNK.length ? 'Toss the junk. Look under it.' : left ? `${left} to go` : '';
  };

  function toss(o, vx, vy) {
    if (o.gone) return;
    o.gone = true; o.el.disabled = true; left--; count(); clearInterval(nudge);
    if (calm) {
      o.el.animate({ opacity: [1, 0] }, { duration: 250, fill: 'forwards' }).onfinish = () => o.el.remove();
    } else {
      const speed = Math.hypot(vx, vy);
      if (speed < .35) {                      // a tap: send it away from the middle
        const a = Math.atan2(o.y - H * .46, o.x - W * .5 + .01);
        vx = Math.cos(a) * 1.5; vy = Math.sin(a) * 1.5 - .5;
      } else if (speed < 1.2) { vx *= 1.2 / speed; vy *= 1.2 / speed; }
      const spin = (vx >= 0 ? 1 : -1) * (.15 + Math.random() * .35), pad = Math.max(o.w, o.h);
      let last = performance.now();
      const fly = now => {
        const dt = Math.min(32, now - last); last = now;
        vy += .0026 * dt; o.x += vx * dt; o.y += vy * dt; o.r += spin * dt; put(o);
        if (o.x < -pad || o.x > W + pad || o.y > H + pad) o.el.remove(); else requestAnimationFrame(fly);
      };
      requestAnimationFrame(fly);
    }
    if (!left) setTimeout(unveil, calm ? 500 : 1500);
  }

  function grab(o) {
    const el = o.el; let id = null, px, py, trail;
    el.addEventListener('pointerdown', e => {
      if (o.gone || id !== null || e.button) return;
      id = e.pointerId; try { el.setPointerCapture(id); } catch {}
      px = e.clientX; py = e.clientY; trail = [[px, py, e.timeStamp]]; el.style.zIndex = ++top;
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      o.x += e.clientX - px; o.y += e.clientY - py; px = e.clientX; py = e.clientY; put(o);
      trail.push([px, py, e.timeStamp]); if (trail.length > 6) trail.shift();
    });
    const drop = e => {
      if (e.pointerId !== id) return;
      id = null;
      const a = trail[0], b = trail[trail.length - 1], dt = Math.max(16, b[2] - a[2]);
      const held = e.timeStamp - b[2] > 90;
      toss(o, held ? 0 : (b[0] - a[0]) / dt, held ? 0 : (b[1] - a[1]) / dt);
    };
    el.addEventListener('pointerup', drop);
    el.addEventListener('pointercancel', drop);
    el.addEventListener('click', e => { if (!e.detail) toss(o, 0, 0); });   // keyboard and screen readers
  }

  function bury() {
    clearInterval(nudge);
    root.classList.remove('open'); scrollTo(0, 0); size();
    pile.replaceChildren(); frame.replaceChildren();
    for (const o of items) {
      o.gone = false; o.r = o.fr;
      o.el = document.createElement('button');
      o.el.type = 'button'; o.el.className = 'junk'; o.el.setAttribute('aria-label', `Toss the ${o.label}`);
      const img = new Image(); img.src = o.src; img.alt = ''; img.draggable = false;
      o.el.append(img); pile.append(o.el); place(o); grab(o);
    }
    left = items.length; count();
    if (!left) return unveil();
    nudge = setInterval(() => {
      const el = items[items.length - 1].el;
      el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle');
    }, 2600);
  }

  function unveil() {
    const a = title.getBoundingClientRect();
    root.classList.add('open'); document.title = 'Dropout Improv 2027';
    const b = title.getBoundingClientRect();
    size();
    for (const [name, s, r, at] of FRAME) {
      const img = new Image(); img.src = `art/${name}.webp`; img.alt = '';
      Object.assign(img.style, at, { width: unit * s * .78 + 'px', transform: `rotate(${r}deg)` });
      frame.append(img);
      const from = 'left' in at ? -1 : 1;
      if (!calm) img.animate([{ transform: `translateX(${from * 130}%) rotate(${r + from * 90}deg)` }, { transform: `rotate(${r}deg)` }],
        { duration: 900, delay: 500 + Math.random() * 350, easing: 'cubic-bezier(.2,.9,.3,1.12)', fill: 'backwards' });
    }
    if (!calm) {
      const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
      title.animate([{ transform: `translate(${dx}px,${dy}px) rotate(-3.5deg) scale(${a.width / b.width})` }, { transform: 'rotate(-3.5deg)' }],
        { duration: 700, easing: 'cubic-bezier(.3,.8,.2,1)' });
      const drop = (el, delay, turn) => {
        const t = getComputedStyle(el).transform, end = t === 'none' ? '' : t;
        el.animate([{ transform: `translateY(-110vh) rotate(${turn}deg)` }, { transform: end || 'none' }],
          { duration: 800, delay, easing: 'cubic-bezier(.2,.9,.25,1.08)', fill: 'backwards' });
      };
      const pop = (el, delay) => el.animate([{ opacity: 0, scale: .6 }, { opacity: 1, scale: 1 }],
        { duration: 350, delay, easing: 'cubic-bezier(.2,.9,.3,1.3)', fill: 'backwards' });
      pop($('.tag'), 600); drop($('.one'), 1100, -28); drop($('.two'), 1600, 24);
      pop($('.note'), 2500); pop($('.again'), 3000);
    }
    $('.tag').focus({ preventScroll: true });
  }

  $('.again').addEventListener('click', bury);
  addEventListener('resize', () => { if (!root.classList.contains('open')) { size(); items.forEach(place); } });

  // Nothing shows until the pile is ready, so the title can't leak early.
  const load = ([name, label, fx, fy, s, fr]) => new Promise(done => {
    const src = `art/${name}.webp`, img = new Image();
    img.onload = () => done({ label, fx, fy, s, fr, src, nw: img.naturalWidth, nh: img.naturalHeight });
    img.onerror = () => done(null);
    img.src = src;
  });
  Promise.all(JUNK.map(load)).then(got => {
    items = got.filter(Boolean); JUNK.length = items.length;
    root.classList.remove('loading'); bury();
  });
})();
