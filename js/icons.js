// Hand-drawn line icon set: 24px grid, 1.75 stroke, round caps/joins, no fills.
// Usage: icon('flame') → inline <svg>. Colour comes from CSS `color`.

const P = {
  back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  chevron: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  sliders: '<path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9"/><circle cx="15" cy="7.5" r="2"/><circle cx="9" cy="16.5" r="2"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5c1.3-3.4 3.9-5.2 7-5.2s5.7 1.8 7 5.2"/>',
  spotlight: '<circle cx="12" cy="4.5" r="1.8"/><path d="M10.6 6.2L5.5 18.5M13.4 6.2l5.1 12.3"/><ellipse cx="12" cy="19" rx="7" ry="1.6"/>',
  sliver: '<circle cx="12" cy="12" r="8" stroke-opacity=".3"/><path d="M12 4a8 8 0 0 1 3 .6" stroke-width="2.5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M9 3.5v4M15 3.5v4"/><path d="M9.2 15.2l1.9 1.9 3.8-3.8"/>',
  target: '<circle cx="11" cy="13" r="7"/><circle cx="11" cy="13" r="3"/><path d="M11 13l8-8M16 5h3v3"/>',
  infinity: '<path d="M12 12c-1.6-2.1-2.7-3.5-4.6-3.5a3.5 3.5 0 0 0 0 7c1.9 0 3-1.4 4.6-3.5s2.7-3.5 4.6-3.5a3.5 3.5 0 0 1 0 7c-1.9 0-3-1.4-4.6-3.5z"/>',
  book: '<path d="M12 6.8C10 5.3 7.2 4.8 4 5.2v13c3.2-.4 6 .1 8 1.6 2-1.5 4.8-2 8-1.6v-13c-3.2-.4-6 .1-8 1.6zM12 6.8v13"/>',
  bars: '<path d="M3.5 20h17M6 20v-6M10 20V7M14 20v-9M18 20v-4.5"/>',
  camera: '<path d="M4 8.8c0-.9.7-1.6 1.6-1.6h2.1L9.3 5h5.4l1.6 2.2h2.1c.9 0 1.6.7 1.6 1.6v8.6c0 .9-.7 1.6-1.6 1.6H5.6c-.9 0-1.6-.7-1.6-1.6z"/><circle cx="12" cy="12.8" r="3.3"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M20 15.5l-4.5-4.5L7.5 19"/>',
  flame: '<path d="M12 20.5c-3.6 0-6-2.5-6-5.7 0-3.5 2.8-5.3 3.7-8.8 2.1 1.4 3.1 3.3 2.9 5.3 1-.6 1.6-1.5 1.8-2.7 1.9 1.7 3.1 3.8 3.1 6.2 0 3.2-2.4 5.7-5.5 5.7z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  cross: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.8V12l2.8 1.8"/>',
  bulb: '<path d="M9.5 17.5h5M10.5 20.5h3M12 3.5a5.8 5.8 0 0 0-3.4 10.5c.6.5 1 1.2 1 2v.5h4.8V16c0-.8.4-1.5 1-2A5.8 5.8 0 0 0 12 3.5z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v3.5M8.5 20h7M9.8 16.5h4.4"/>',
  coins: '<ellipse cx="12" cy="7" rx="6" ry="2.5"/><path d="M6 7v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7M6 12v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5"/>',
  buoy: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.3"/><path d="M6.3 6.3l3.3 3.3M14.4 14.4l3.3 3.3M17.7 6.3l-3.3 3.3M9.6 14.4l-3.3 3.3"/>',
  door: '<path d="M5.5 20V5c0-.6.4-1 1-1H14v16M14 4l4.5 1.6V20M3.5 20h17M11.3 12.3v.01"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  tv: '<rect x="3.5" y="7" width="17" height="12" rx="2.2"/><path d="M8.5 3.5L12 7l3.5-3.5"/>',
  play: '<path d="M8 5.8v12.4c0 .6.7 1 1.2.7l9.6-6.2a.8.8 0 0 0 0-1.4L9.2 5.1c-.5-.3-1.2.1-1.2.7z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4.5 7h15M10 7V5h4v2M6.5 7l1 12.5h9l1-12.5"/>',
  compass: '<circle cx="12" cy="12" r="8"/><path d="M15.2 8.8l-1.9 4.5-4.5 1.9 1.9-4.5z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M19.5 19.5l-4.2-4.2"/>',
  alert: '<path d="M10.3 4.6L3.4 17.2c-.7 1.3.2 2.8 1.7 2.8h13.8c1.5 0 2.4-1.5 1.7-2.8L13.7 4.6c-.8-1.4-2.6-1.4-3.4 0z"/><path d="M12 9.5v4M12 16.8v.01"/>',
  puzzle: '<path d="M9.5 4.5h4v1.8a1.7 1.7 0 0 0 3.4 0V4.5h2.6v6h-1.8a1.7 1.7 0 0 0 0 3.4h1.8v5.6h-6v-1.8a1.7 1.7 0 0 0-3.4 0v1.8H4.5v-5.6h1.8a1.7 1.7 0 0 0 0-3.4H4.5v-6z"/>',
  sound: '<path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  vibrate: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.5 9v6M19.5 9v6"/>',
  timer: '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V10M10 3h4M18.5 7l1.5-1.5"/>',
  flag: '<path d="M5.5 20.5V4.5M5.5 5h11l-2 3.5 2 3.5h-11"/>',
  download: '<path d="M12 4.5v10M7.5 10.5l4.5 4.5 4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15V5M7.5 9.5L12 5l4.5 4.5M5 19.5h14"/>',
  refresh: '<path d="M19 12a7 7 0 1 1-2.1-5M19 4.5v3.8h-3.8"/>',
  share: '<circle cx="17.5" cy="5.5" r="2.3"/><circle cx="6.5" cy="12" r="2.3"/><circle cx="17.5" cy="18.5" r="2.3"/><path d="M8.5 10.8l7-4.1M8.5 13.2l7 4.1"/>',
  users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c1-3 3-4.6 5.5-4.6s4.5 1.6 5.5 4.6"/><path d="M15.5 5.6a3.1 3.1 0 0 1 0 5.8M17.5 14.6c1.4.6 2.4 2 3 4.4"/>',
  cloud: '<path d="M7.5 18.5h9.8a3.7 3.7 0 0 0 .5-7.4 5.6 5.6 0 0 0-10.8-.9A4.2 4.2 0 0 0 7.5 18.5z"/>',
  // pattern icons
  seq: '<path d="M4 19h4v-4h4v-4h4V7h4"/>',
  letters: '<path d="M5 19L10.4 5h3.2L19 19M7.6 13.5h8.8"/>',
  words: '<path d="M5.2 5h13.6c.7 0 1.2.5 1.2 1.2v8.6c0 .7-.5 1.2-1.2 1.2H11l-4.2 3.2V16H5.2c-.7 0-1.2-.5-1.2-1.2V6.2C4 5.5 4.5 5 5.2 5zM8 9h8M8 12h5"/>',
  maths: '<path d="M7 4.5v5M4.5 7h5M14.5 7h5M15 15l4 4M19 15l-4 4M4.5 17h5M7 14.6v.01M7 19.4v.01"/>',
  logic: '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="12" r="2"/><path d="M8 6h2.5a3 3 0 0 1 3 3v1M8 18h2.5a3 3 0 0 0 3-3v-1M13.5 12H16"/>',
  visual: '<circle cx="7.5" cy="7.5" r="3.3"/><rect x="13.2" y="4.2" width="6.6" height="6.6" rx="1.2"/><path d="M12 13.5l4.2 6.5H7.8z"/>',
  time: '<circle cx="12" cy="12" r="8"/><path d="M12 7.8V12l2.8 1.8"/>',
  codes: '<circle cx="8" cy="12" r="3.5"/><path d="M11.5 12H20M17 12v3M20 12v2.2"/>',
  trick: '<path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.8"/>',
};

export function icon(name, cls = '') {
  const body = P[name] || P.puzzle;
  return `<svg class="i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
}

// Tier badge: a ring that is literally t% full (90% almost closed, 1% a sliver).
export function tierRing(t, size = 64) {
  const r = 26, c = 2 * Math.PI * r;
  const len = Math.max(c * (t / 100), 2.5);
  return `<svg class="tier-ring" width="${size}" height="${size}" viewBox="0 0 64 64" aria-label="${t}% question">
    <circle cx="32" cy="32" r="${r}" class="track"/>
    <circle cx="32" cy="32" r="${r}" class="arc" stroke-dasharray="${len.toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/>
    <text x="32" y="32" dy=".36em" text-anchor="middle">${t}<tspan>%</tspan></text>
  </svg>`;
}

// Deterministic monogram avatar colour from the name.
const AVATAR_TONES = ['#E8B04B', '#7FA7E8', '#E58A6E', '#8FC9A3', '#C7A3E0', '#E0C27F', '#79C3C9', '#E59AB4'];
export function avatar(name, i = 0) {
  const initials = name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return `<span class="avatar" style="--tone:${AVATAR_TONES[i % AVATAR_TONES.length]}">${initials}</span>`;
}
