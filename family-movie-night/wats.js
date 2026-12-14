// Wat & Wat: the WaTWaT mascots. Big Wat loves everything. Little Wat is not impressed.
// Everything here returns SVG or HTML strings. The kernel body is the #wk sprite in index.html.

const INK = '#22090f', BROWN = '#3a1408', MOUTH = '#7a1020';
const eyes = (r = 6) => `<circle cx="-12" cy="-4" r="${r}" fill="${INK}"/><circle cx="12" cy="-4" r="${r}" fill="${INK}"/><circle cx="-10" cy="-7" r="2.2" fill="#fff"/><circle cx="14" cy="-7" r="2.2" fill="#fff"/>`;
const line = (d, w = 3.5) => `<path d="${d}" stroke="${INK}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

const FACES = {
  grin: `<ellipse cx="-15" cy="-6" rx="7" ry="10" fill="${INK}"/><ellipse cx="15" cy="-6" rx="7" ry="10" fill="${INK}"/><circle cx="-13" cy="-10" r="3" fill="#fff"/><circle cx="17" cy="-10" r="3" fill="#fff"/><path d="M-16 12 Q0 34 16 12 Z" fill="${MOUTH}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
  smile: eyes() + line('M-10 12 Q0 22 10 12'),
  joy: line('M-22 -4 q8 -11 16 0 M6 -4 q8 -11 16 0', 4) + `<path d="M-16 8 Q0 36 16 8 Z" fill="${MOUTH}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M-7 20 Q0 27 7 20" fill="#ff8597"/>`,
  flat: eyes() + line('M-10 14 h20'),
  skeptic: `<circle cx="-12" cy="-4" r="6" fill="${INK}"/><circle cx="12" cy="-4" r="6" fill="${INK}"/><path d="M-20 -6 h16 M4 -6 h16" stroke="#fff4d6" stroke-width="7"/>` + line('M-20 -6 h16 M4 -6 h16', 3) + line('M-20 -20 L-6 -16 M6 -24 L20 -28') + line('M-9 14 q4.5 -4 9 0 t9 0'),
  worried: eyes() + line('M-22 -14 L-6 -22 M6 -22 L22 -14') + line('M-10 18 q5 -5 10 0 t10 0'),
  surprised: `<circle cx="-12" cy="-6" r="8" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="12" cy="-6" r="8" fill="#fff" stroke="${INK}" stroke-width="3"/><circle cx="-11" cy="-9" r="3.5" fill="${INK}"/><circle cx="13" cy="-9" r="3.5" fill="${INK}"/><ellipse cx="0" cy="16" rx="6" ry="8" fill="${MOUTH}" stroke="${INK}" stroke-width="3"/>`,
  squint: line('M-20 -4 h12 M8 -4 h12', 5) + line('M-20 -16 L-8 -12 M8 -12 L20 -16') + line('M-4 16 q6 -4 12 0'),
  grumpy: eyes() + line('M-22 -22 L-6 -14 M6 -14 L22 -22', 4) + line('M-10 20 Q0 10 10 20'),
};

const burst = (cx, cy, r1, r2, fill, n = 8) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = (Math.PI * i) / n - Math.PI / 2, r = i % 2 ? r2 : r1; pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`); }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};

// One kernel. Coordinates inside are the kernel's own (about 120 wide, 140 tall), scaled by s.
function kernel({ x, y, s, face = 'smile', dx = 0, arms = [], legs = 'stand', crossed = false, cls = '' }) {
  const armPaths = arms.map(a => `<polyline points="${a.map(p => p.join(',')).join(' ')}" stroke="${BROWN}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${a.at(-1)[0]}" cy="${a.at(-1)[1]}" r="8" fill="${BROWN}"/>`).join('');
  const legPaths = legs === 'none' ? '' : legs === 'jump'
    ? `<polyline points="-14,46 -28,60 -16,74" stroke="${BROWN}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polyline points="14,46 28,60 16,74" stroke="${BROWN}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="-20" cy="76" rx="12" ry="6" fill="${BROWN}"/><ellipse cx="20" cy="76" rx="12" ry="6" fill="${BROWN}"/>`
    : `<path d="M-14 46 L-16 68 M14 46 L16 68" stroke="${BROWN}" stroke-width="7" stroke-linecap="round"/><ellipse cx="-22" cy="70" rx="13" ry="6" fill="${BROWN}"/><ellipse cx="22" cy="70" rx="13" ry="6" fill="${BROWN}"/>`;
  const cross = crossed ? `<path d="M-34 26 L30 20 M-32 18 L32 28" stroke="${BROWN}" stroke-width="7" stroke-linecap="round"/>` : '';
  return `<g class="${cls}" transform="translate(${x} ${y}) scale(${s})">${legPaths}${armPaths}<use href="#wk"/><g transform="translate(${dx} 0)">${FACES[face] || FACES.smile}</g>${cross}</g>`;
}
const shadow = (cx, cy, rx) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx / 7}" fill="#000" opacity=".16"/>`;
const mini = (x, y, s, r = 0) => `<use href="#wk" transform="translate(${x} ${y}) rotate(${r}) scale(${s})"/>`;

const DOWN_L = [[-40, 10], [-54, 40]], DOWN_R = [[40, 10], [54, 40]];
const B = { x: 92, y: 80, s: 0.78 }, L = { x: 184, y: 98, s: 0.6 };

// Duo poses for a 260 x 160 stage.
const POSES = {
  wave: () => shadow(92, 140, 50) + shadow(184, 144, 38)
    + `<path d="M150 34 q10 6 10 20 M160 24 q16 10 14 32" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>`
    + kernel({ ...B, face: 'grin', arms: [DOWN_L, [[40, -4], [66, -48]]], cls: 'w-wave' })
    + kernel({ ...L, face: 'smile', arms: [[[-34, 6], [-50, 32]], [[32, 0], [52, -28]]] }),
  meh: () => shadow(92, 140, 50) + shadow(184, 144, 38)
    + kernel({ ...B, face: 'worried', arms: [DOWN_L, DOWN_R] })
    + kernel({ ...L, face: 'skeptic', arms: [[[-34, 6], [-60, 0], [-66, -18]], [[34, 6], [60, 0], [66, -18]]], cls: 'w-shrug' }),
  okay: () => shadow(92, 140, 50) + shadow(184, 144, 38)
    + kernel({ ...B, face: 'smile', arms: [DOWN_L, DOWN_R] }) + kernel({ ...L, face: 'flat', arms: [[[-34, 6], [-46, 34]], [[34, 6], [46, 34]]] }),
  liked: () => shadow(92, 140, 50) + shadow(184, 144, 38)
    + kernel({ ...B, face: 'smile', arms: [DOWN_L, [[40, 0], [62, -26]]] }) + kernel({ ...L, face: 'smile', arms: [[[-34, 6], [-46, 34]], [[34, 6], [46, 34]]] }),
  loved: () => burst(92, 56, 70, 40, '#ffcd3c') + shadow(92, 146, 40) + shadow(184, 144, 38)
    + mini(28, 30, 0.18, -20) + mini(156, 22, 0.16, 25) + mini(30, 120, 0.15)
    + kernel({ ...B, y: 66, face: 'joy', arms: [[[-38, -6], [-54, -52]], [[38, -6], [54, -52]]], legs: 'jump', cls: 'w-pop' })
    + kernel({ ...L, face: 'surprised', arms: [[[-34, 6], [-46, 34]], [[34, 6], [46, 34]]] }),
  think: () => `<g fill="currentColor" opacity=".9"><circle cx="134" cy="40" r="4"/><circle cx="146" cy="28" r="6"/><ellipse cx="200" cy="20" rx="42" ry="18"/></g><text x="200" y="27" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="20" fill="#d4213d">? ? ?</text>`
    + shadow(92, 140, 50) + shadow(184, 144, 38)
    + kernel({ ...B, face: 'squint', arms: [DOWN_L, DOWN_R], cls: 'w-think' }) + kernel({ ...L, face: 'squint', arms: [[[-34, 6], [-46, 34]], [[34, 6], [46, 34]]] }),
  tie: () => shadow(130, 142, 90)
    + kernel({ ...B, x: 106, face: 'grumpy', dx: -16, crossed: true })
    + kernel({ ...L, x: 170, face: 'skeptic', dx: 16, crossed: true }),
  yay: () => burst(140, 30, 30, 16, '#ffcd3c') + shadow(92, 140, 50) + shadow(184, 144, 38)
    + kernel({ ...B, face: 'joy', arms: [DOWN_L, [[36, -8], [62, -64]]] })
    + kernel({ ...L, face: 'joy', arms: [[[-30, -6], [-73, -113]], [[34, 6], [46, 34]]] }),
  sad: () => shadow(92, 140, 50) + shadow(184, 144, 38)
    + kernel({ ...B, face: 'worried', arms: [DOWN_L, DOWN_R] }) + kernel({ ...L, face: 'grumpy', crossed: true }),
};

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function poseSvg(pose, cls = '') {
  return `<svg class="wats-svg ${cls}" viewBox="0 0 260 160" aria-hidden="true" focusable="false">${(POSES[pose] || POSES.wave)()}</svg>`;
}

// The duo with speech bubbles. Bubble text is real text, so screen readers get the joke too.
export function duo(pose, big, little, cls = '') {
  return `<div class="wats ${cls}">${poseSvg(pose)}<div class="bubbles">${big ? `<p class="bubble big"><span class="who">Big Wat</span>${esc(big)}</p>` : ''}${little ? `<p class="bubble little"><span class="who">Little Wat</span>${esc(little)}</p>` : ''}</div></div>`;
}

// A face-only badge for toasts and swipe hints.
export function face(who, f) {
  return `<svg class="wat-face" viewBox="-60 -66 120 120" aria-hidden="true" focusable="false"><use href="#wk"/>${FACES[f] || FACES.smile}</svg>`;
}

// The rating scene: both Wats in a popcorn bucket. Big Wat pops out at "Loved it"; Little Wat shrugs at "Meh".
export function bucketScene(v) {
  const bigY = { 0: 104, 1: 100, 2: 92, 3: 84, 4: 76, 5: 30 }[v || 0];
  const litY = { 0: 108, 1: 86, 2: 100, 3: 94, 4: 92, 5: 100 }[v || 0];
  const bigFace = { 0: 'smile', 1: 'worried', 2: 'flat', 3: 'smile', 4: 'grin', 5: 'joy' }[v || 0];
  const litFace = { 0: 'skeptic', 1: 'skeptic', 2: 'flat', 3: 'smile', 4: 'smile', 5: 'surprised' }[v || 0];
  const bigArms = v === 5 ? [[[-38, -6], [-54, -52]], [[38, -6], [54, -52]]] : v === 4 ? [[[-40, 0], [-58, -26]], [[40, 0], [58, -26]]] : [];
  const litArms = v === 1 ? [[[-34, 6], [-60, 0], [-66, -18]], [[34, 6], [60, 0], [66, -18]]] : [];
  const pile = [70, 86, 102, 118, 134, 150, 166].map((x, i) => mini(x, 112 - (i % 2) * 4, 0.2, i * 23)).join('');
  return `<svg class="bucket-scene${v === 5 ? ' popped' : ''}" viewBox="0 0 240 196" aria-hidden="true" focusable="false">
    ${v === 5 ? burst(100, 40, 62, 36, '#ffcd3c') + mini(40, 24, 0.16, -30) + mini(170, 30, 0.15, 20) + mini(196, 70, 0.13, 40) : ''}
    ${kernel({ x: 100, y: bigY, s: 0.7, face: bigFace, arms: bigArms, legs: v === 5 ? 'jump' : 'none', cls: v === 5 ? 'w-pop' : 'w-rise' })}
    ${kernel({ x: 152, y: litY, s: 0.54, face: litFace, arms: litArms, legs: 'none', cls: v === 1 ? 'w-shrug' : 'w-rise' })}
    ${pile}
    <polygon points="48,114 192,114 172,192 68,192" fill="#fff" stroke="${BROWN}" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="68.6,114 89.1,114 97.7,192 82.9,192" fill="#d4213d"/><polygon points="109.7,114 130.3,114 127.4,192 112.6,192" fill="#d4213d"/><polygon points="150.9,114 171.4,114 157.1,192 142.3,192" fill="#d4213d"/>
    <polygon points="48,114 192,114 172,192 68,192" fill="none" stroke="${BROWN}" stroke-width="4" stroke-linejoin="round"/>
    <polygon points="42,106 198,106 195,122 45,122" fill="#ffcd3c" stroke="${BROWN}" stroke-width="4" stroke-linejoin="round"/>
    <text x="120" y="164" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="17" fill="#fff" stroke="${BROWN}" stroke-width="4" paint-order="stroke">WaTWaT</text>
  </svg>`;
}

// What they say. Lines are picked by a seed so they stay put while you look at a screen.
export const LINES = {
  picker: [
    ['Who’s on the couch?', 'Please say it’s not just me again.'],
    ['Party of one!', 'Honestly, the best kind.'],
    ['Date night?', 'Or a hostage negotiation.'],
    ['Ooh, a trio.', 'Odd number. Fewer ties. I like it.'],
    ['Full couch!', 'Four opinions. Pray for us.'],
    ['Everybody’s here!', 'This could take a while.'],
  ],
  lobby: [['Let’s find something everybody likes.', 'Everybody. Sure.'], ['I’ve got a good feeling about tonight.', 'You say that every night.']],
  tonightDefault: ['Pick a vibe, or don’t.', 'Surprise us is right there. I dare you.'],
  mood: {
    funny: 'Big Wat is already giggling.', suspense: 'I’ll pretend I’m not scared.', adventure: 'Fine. I’ll get my tiny hat.',
    drama: 'Bring tissues. For him.', romance: 'Ugh. Okay. Fine.', scifi: 'Space. Again. Love that for us.', family: 'Wholesome. Suspicious.',
  },
  time: { 60: 'Short and sweet. My kind of night.', 90: 'Ninety minutes. Respect the bedtime.', 120: 'Two hours. Settle in.', 150: 'We’re doing this, apparently.' },
  picksHead: [['Here’s what I’d watch!', 'Here’s what I’d tolerate.'], ['Ooh, these look good.', 'Two of these look fine.'], ['Three picks, hot and buttered.', 'Lukewarm, at best.']],
  maybe: ['Ooh, saving that one.', 'Into the maybe pile!', 'Good eye.', 'I’ll hold onto it.'],
  pass: ['Next.', 'Agreed. Hard pass.', 'Moving on.', 'Not tonight, pal.'],
  recover: ['Tough crowd tonight.', 'I respect it.'],
  zero: ['Hmm. Try this:', 'Nothing fits. I checked twice.'],
  emptyShort: ['Swipe right on something and I’ll hold it.', 'Or don’t. I’m not your mom.'],
  handoff: ['No peeking at the screen!', 'Votes stay secret until the end.'],
  tie: ['This one.', 'No, THAT one.'],
  winner: ['We have a winner!', 'Democracy. Gross, but it works.'],
  abstain: ['Nobody voted?', 'Bold strategy.'],
  chosen: [['Great pick!', '...okay, fine. Good pick.'], ['Popcorn time!', 'I was rooting for this one. Quietly.'], ['Movie night is GO!', 'Phones down. Mostly.']],
  fast: 'Under five minutes. Nailed it.',
  record: 'Fastest pick yet!',
  followup: ['So... how was it?', 'Be honest. I can take it.'],
  rate: { 0: ['Slide me!', 'Or tap a word. Whatever.'], 1: [null, 'Meh.'], 2: [null, 'It was... fine.'], 3: ['Nice!', null], 4: ['Ooh, really good!', null], 5: ['LOVED IT!', 'Wow. Okay.'] },
  unseen: 'Skip it. No judgment.',
  rated: ['Got it!', 'Noted.'],
  logMet: ['Target met!', 'Fine. We’re good at this.'],
  logOpen: ['Keep picking!', 'Data is data.'],
  loading: ['Loading the couch...', 'Fluffing the cushions.'],
};

export function seedPick(list, seed) {
  let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}
