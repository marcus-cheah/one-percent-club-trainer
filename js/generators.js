// Endless question generators for the recurring 1%-style recipes.
// Every answer is COMPUTED, never written by hand, so generated questions are always correct.
// Each generator: { id, name, p (pattern), tiers (possible tiers), make(rand) → { t, q, a: [...], x, opts? } }

// ── helpers ──
const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function numName(n) {
  if (n < 20) return UNITS[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + UNITS[n % 10] : '');
  if (n === 100) return 'one hundred';
  throw new Error('numName supports 0–100');
}
const lettersOf = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
const isVowel = (c) => 'aeiou'.includes(c);
const vowelsOf = (s) => [...lettersOf(s)].filter(isVowel).join('');
const vc = (s) => { const l = lettersOf(s); const v = vowelsOf(s).length; return { c: l.length - v, v }; };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
const int = (a, b, r) => a + Math.floor(r() * (b - a + 1));
const shuffle = (arr, r) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const ORD_WORD = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const cap = (s) => s.toUpperCase();
const numAnswers = (n) => [String(n), numName(n), numName(n).replace(/-/g, ' ')];
function choiceOpts(correct, pool, r, n = 4) {
  const others = shuffle(pool.filter((p) => p !== correct), r).slice(0, n - 1);
  return shuffle([correct, ...others], r);
}

// ── word banks ──
const DATE_WORDS = ['ACTOR', 'PILOT', 'NURSE', 'TUTOR', 'MINER', 'PAINTER', 'BUTCHER', 'DENTIST', 'PLUMBER', 'SINGER', 'GOLFER',
  'BARBER', 'TIGER', 'CAMEL', 'HORSE', 'MOUSE', 'RABBIT', 'TURTLE', 'PANDA', 'BEAVER', 'LION', 'DINGO', 'ROBIN', 'SPIDER', 'MANGO',
  'LEMON', 'PEACH', 'GRAPE', 'MELON', 'CARROT', 'GUITAR', 'PIANO', 'TRUMPET', 'PLANET', 'GARDEN', 'SILVER', 'ORANGE'];
const MONTH_LETTERS = new Set(lettersOf(MONTHS.join('')));

const PREFIXES = {
  SEA: ['SON', 'TED', 'FOOD', 'SICK', 'BED', 'SIDE', 'WEED', 'GULL', 'HORSE', 'SHELL'],
  TEA: ['SING', 'BAG', 'RING', 'POT', 'CUP', 'SPOON'],
  CAR: ['PET', 'TOON', 'PENTER', 'ROT', 'GO', 'POOL', 'TON', 'TEL'],
  PAN: ['CAKE', 'TRY', 'THER', 'EL', 'DA', 'IC'],
  SUN: ['DAY', 'RISE', 'SET', 'FLOWER', 'BURN', 'SHINE', 'DIAL'],
  PAR: ['ROT', 'SON', 'KING', 'CEL', 'DON', 'TNER', 'TY'],
  BAR: ['GAIN', 'RACK', 'ROW', 'BER', 'LEY', 'REL'],
  MAN: ['GO', 'AGE', 'DATE', 'SION', 'TLE', 'NER'],
  PEN: ['CIL', 'GUIN', 'ALTY', 'INSULA', 'NY', 'SION'],
  CAT: ['TLE', 'ALOG', 'CH', 'EGORY', 'APULT'],
  ART: ['IST', 'ICLE', 'ERY', 'ICHOKE'],
  CAN: ['DLE', 'DY', 'NON', 'OPY', 'VAS', 'TEEN', 'YON'],
  HAM: ['MER', 'PER', 'LET', 'STER'],
  PIG: ['EON', 'MENT', 'LET', 'STY'],
  ANT: ['LER', 'ICS', 'HEM', 'IQUE', 'EATER'],
  EAR: ['TH', 'LY', 'N', 'NEST', 'RING'],
  FOR: ['GET', 'GIVE', 'EST', 'MAT', 'TUNE', 'WARD'],
  BUT: ['TER', 'TON', 'LER', 'CHER'],
  PIN: ['K', 'T', 'E', 'CH', 'EAPPLE', 'BALL'],
  TEN: ['D', 'NIS', 'T', 'ANT', 'SION', 'DER'],
};

const CODE_SENTENCES = [
  'WHEN I GROW UP I WANT TO BE A DENTIST', 'WHEN I GROW UP I WANT TO BE A PAINTER', 'WHEN I GROW UP I WANT TO BE AN ASTRONAUT',
  'MEET ME AT THE STATION AT SEVEN', 'DO NOT FORGET TO FEED THE CAT', 'THE TREASURE IS UNDER THE OLD OAK TREE',
  'SEND MORE SNACKS TO THE OFFICE', 'MY FAVOURITE FRUIT IS A BANANA', 'TONIGHT WE ARE EATING PASTA', 'MY BEST FRIEND LIVES IN BRISBANE',
  'THE SECRET PASSWORD IS SUNFLOWER', 'PLEASE BRING SNACKS TO THE PARTY', 'THE TRAIN LEAVES AT FIVE FIFTEEN', 'FIND THE KEY UNDER THE DOORMAT',
];
const DIGIT_FOR = { O: ['1'], T: ['2', '3'], F: ['4', '5'], S: ['6', '7'], E: ['8'], N: ['9'], Z: ['0'] };

const COUNTRIES = {
  A: ['Austria', 'Angola', 'Argentina'], B: ['Brazil', 'Belgium'], C: ['Chile', 'Canada', 'China'], D: ['Denmark'], E: ['Egypt', 'Estonia'],
  F: ['France', 'Fiji'], G: ['Greece', 'Ghana'], H: ['Hungary'], I: ['India', 'Italy'], J: ['Japan', 'Jamaica'], K: ['Kenya'], L: ['Laos', 'Latvia'],
  M: ['Mexico', 'Malta'], N: ['Norway', 'Nepal'], O: ['Oman'], P: ['Peru', 'Poland'], Q: ['Qatar'], R: ['Russia', 'Rwanda'], S: ['Spain', 'Sweden'],
  T: ['Tonga', 'Turkey'], U: ['Uganda'], V: ['Vietnam'], Y: ['Yemen'], Z: ['Zambia'],
};
const SWAP_WORDS = ['PLANET', 'GARDEN', 'SILVER', 'ORANGE', 'CASTLE', 'BRIDGE', 'MARKET', 'POCKET', 'SPIDER', 'TURTLE', 'CANDLE', 'ROCKET', 'PARROT', 'TEACUP', 'MUFFIN'];

// ── generators ──
export const GENERATORS = [
  {
    id: 'month-code', name: 'Month codes', p: 'codes', tiers: [1, 5],
    make(r) {
      const lnp = r() < 0.6;
      const idx = shuffle([...Array(12).keys()], r).slice(0, 4);
      const target = idx[3];
      const ex = idx.slice(0, 3).sort((a, b) => a - b);
      const code = (i) => { const L = MONTHS[i].length, N = i + 1; return lnp ? `${L}${N}${L * N}` : `${N}${L}`; };
      const L = MONTHS[target].length, N = target + 1;
      return {
        t: lnp ? 1 : 5,
        q: `If ${ex.map((i) => `${cap(MONTHS[i])} = ${code(i)}`).join(', ')}, what does ${cap(MONTHS[target])} equal?`,
        a: [code(target)],
        x: lnp
          ? `Letters in the name, then the month number, then the two multiplied: ${cap(MONTHS[target])} has ${L} letters and is month ${N}, and ${L} × ${N} = ${L * N}, giving ${code(target)}.`
          : `The month number, then the letters in its name: ${cap(MONTHS[target])} is month ${N} with ${L} letters, giving ${code(target)}.`,
      };
    },
  },
  {
    id: 'dates-spell', name: 'Dates spell a word', p: 'codes', tiers: [5, 10],
    make(r) {
      const word = pick(DATE_WORDS.filter((w) => [...w.toLowerCase()].every((c) => MONTH_LETTERS.has(c))), r);
      const parts = [...word].map((ch) => {
        const c = ch.toLowerCase();
        const month = pick(MONTHS.filter((m) => m.toLowerCase().includes(c)), r);
        const positions = [...month.toLowerCase()].map((x, i) => (x === c ? i + 1 : 0)).filter(Boolean);
        const pos = pick(positions, r);
        return { month, pos, ch };
      });
      return {
        t: word.length <= 5 ? 10 : 5,
        q: `Which word do these dates spell?\n${parts.map((p) => `${ordinal(p.pos)} ${p.month}`).join(', ')}`,
        a: [word.toLowerCase()],
        x: `The day number picks that letter of the month: ${parts.map((p) => `${p.month} → ${p.ch}`).join(', ')}. That spells ${word}.`,
      };
    },
  },
  {
    id: 'digit-letters', name: 'Digits as letters', p: 'codes', tiers: [1, 5],
    make(r) {
      for (let tries = 0; tries < 50; tries++) {
        const sentence = pick(CODE_SENTENCES, r);
        const words = sentence.split(' ');
        const encoded = words.map((w) => [...w].map((ch) => (DIGIT_FOR[ch] && r() < 0.7 ? pick(DIGIT_FOR[ch], r) : ch)).join(''));
        const candidates = words.map((w, i) => i).filter((i) => words[i].length >= 4 && /\d/.test(encoded[i]));
        const digitCount = encoded.join('').replace(/\D/g, '').length;
        if (!candidates.length || digitCount < 5) continue;
        const target = r() < 0.6 ? candidates[candidates.length - 1] : pick(candidates, r);
        const which = target === words.length - 1 ? 'last' : ORD_WORD[target + 1];
        const hint = r() < 0.5;
        return {
          t: hint ? 5 : 1,
          q: `${hint ? 'Each digit stands for the first letter of its own name (e.g. 8 = E for Eight).\n\n' : 'Crack the code:\n\n'}${encoded.join(' ')}\n\nWhat is the ${which} word?`,
          a: [words[target].toLowerCase()],
          x: `Each digit is the first letter of its name (1 = O, 2/3 = T, 4/5 = F, 6/7 = S, 8 = E, 9 = N). It decodes to "${sentence}".`,
        };
      }
      throw new Error('digit-letters: no valid encoding');
    },
  },
  {
    id: 'number-word-seq', name: 'Number-name sequences', p: 'letters', tiers: [1, 5, 10],
    make(r) {
      const props = [
        { d: 'has the same number of vowels as consonants', f: (n) => { const k = vc(numName(n)); return k.c === k.v; }, t: 5 },
        { d: 'ends in the letter E', f: (n) => numName(n).endsWith('e'), t: 10 },
        { d: 'has exactly five letters', f: (n) => lettersOf(numName(n)).length === 5, t: 10 },
        { d: 'contains no letter E', f: (n) => !numName(n).includes('e'), t: 5 },
        { d: 'contains the letter I', f: (n) => numName(n).includes('i'), t: 10 },
        { d: 'has exactly three vowels', f: (n) => vowelsOf(numName(n)).length === 3, t: 5 },
      ];
      const prop = pick(props, r);
      const seq = [];
      for (let n = 1; n <= 99 && seq.length < 14; n++) if (prop.f(n)) seq.push(n);
      const k = Math.min(5 + (r() < 0.5 ? 1 : 0), seq.length - 1); // always leave a next term
      const off = int(0, Math.max(0, Math.min(4, seq.length - k - 1)), r);
      const shown = seq.slice(off, off + k);
      const next = seq[off + k];
      const asDigits = r() < 0.35;
      return {
        t: asDigits ? 1 : prop.t,
        q: `What comes next?\n${asDigits ? shown.join(', ') : shown.map((n) => cap(numName(n))).join(', ')}, ?`,
        a: numAnswers(next),
        x: `Each number's NAME ${prop.d}: ${shown.map((n) => numName(n)).join(', ')} … The next one is ${cap(numName(next))} (${next}).${asDigits ? ' Written as digits, there was no maths rule to find. Spell them out!' : ''}`,
      };
    },
  },
  {
    id: 'cv-sum', name: 'Consonants + vowels', p: 'letters', tiers: [1],
    make(r) {
      const pairOf = (n) => vc(numName(n));
      const key = (p) => `${p.c}+${p.v}`;
      const lowest = {};
      // 1–19 only: no name contains Y, so there's no "is Y a vowel?" ambiguity.
      for (let n = 1; n <= 19; n++) { const k = key(pairOf(n)); if (!(k in lowest)) lowest[k] = n; }
      const targets = Object.values(lowest).filter((n) => n >= 4);
      const target = pick(targets, r);
      const ex = shuffle([...Array(19).keys()].map((i) => i + 1).filter((n) => n !== target && key(pairOf(n)) !== key(pairOf(target))), r).slice(0, 4).sort((a, b) => a - b);
      const tp = pairOf(target);
      return {
        t: 1,
        q: `${ex.map((n) => { const p = pairOf(n); return `${p.c} + ${p.v} = ${cap(numName(n))}`; }).join('\n')}\n${tp.c} + ${tp.v} = ?\n\nWhat is the lowest number that fits?`,
        a: numAnswers(target),
        x: `Consonants + vowels in each number's name. The lowest number with ${tp.c} consonant${tp.c === 1 ? '' : 's'} and ${tp.v} vowel${tp.v === 1 ? '' : 's'} is ${cap(numName(target))}.`,
      };
    },
  },
  {
    id: 'vowel-seq', name: 'Vowels of days and months', p: 'letters', tiers: [1, 5],
    make(r) {
      const months = r() < 0.4;
      const list = months ? MONTHS : DAYS;
      const back = r() < 0.3;
      const start = int(0, list.length - 1, r);
      const n = months ? 6 : 5;
      const seq = [...Array(n + 1)].map((_, i) => list[(start + (back ? -i : i) + list.length * 10) % list.length]);
      const story = months ? 'Priya practises this vowel warm-up, one group every month:' : 'Sam\'s singing teacher has him sing these vowels, one group each day:';
      return {
        t: back ? 1 : 5,
        q: `${story}\n${seq.slice(0, n).map((d) => cap(vowelsOf(d))).join(', ')}, ?\nWhat comes next?`,
        a: [cap(vowelsOf(seq[n]))],
        x: `They're the vowels of each ${months ? 'month' : 'day'}${back ? ', going backwards' : ''}: ${seq.map((d) => `${d} → ${cap(vowelsOf(d))}`).join(', ')}. The clue was "every ${months ? 'month' : 'day'}".`,
      };
    },
  },
  {
    id: 'hidden-prefix', name: 'Shared prefix', p: 'words', tiers: [10, 5],
    make(r) {
      const pre = pick(Object.keys(PREFIXES), r);
      const n = r() < 0.5 ? 4 : 3;
      const sufs = shuffle(PREFIXES[pre], r).slice(0, n);
      const also = Object.keys(PREFIXES).filter((k) => k !== pre && sufs.every((s) => PREFIXES[k].includes(s)));
      return {
        t: n === 3 ? 5 : 10,
        q: `Which three-letter word can go in front of ${sufs.join(', ').replace(/, ([^,]*)$/, ' and $1')} to make ${n} new words?`,
        a: [pre.toLowerCase(), ...also.map((k) => k.toLowerCase())],
        x: sufs.map((s) => pre + s.toLowerCase()).join(', ') + '.',
      };
    },
  },
  {
    id: 'self-count', name: 'Count in this question', p: 'trick', tiers: [1, 5],
    make(r) {
      const kind = pick(['letter', 'letter', 'words', 'vowels'], r);
      let q, a, x;
      if (kind === 'letter') {
        const L = pick(['E', 'T', 'S', 'I', 'O', 'N', 'H', 'A'], r);
        const lead = pick(['', 'Quick! ', 'Read carefully: ', 'Think hard: '], r);
        q = `${lead}How many times does the letter ${L} appear in this question?`;
        a = [...q.toLowerCase()].filter((c) => c === L.toLowerCase()).length;
        x = `Count every ${L} in the whole question, including the ${L} it asks about and the word "question": ${a}.`;
      } else if (kind === 'words') {
        const lead = pick(['', 'Quick question: ', 'Without counting twice, ', 'Here is a tricky one: '], r);
        q = `${lead}How many words are in this question?`;
        a = q.split(/\s+/).filter(Boolean).length;
        x = `Count every word, including the opening phrase: ${a}.`;
      } else {
        const lead = pick(['Not counting Y, ', 'Ignoring the letter Y, ', 'Excluding Y, '], r);
        q = `${lead}how many vowels are in this question?`;
        a = [...q.toLowerCase()].filter(isVowel).length;
        x = `A, E, I, O and U across the whole question, including the opening instruction: ${a}.`;
      }
      return { t: kind === 'words' ? 5 : 1, q, a: [String(a)], x };
    },
  },
  {
    id: 'alpha-between', name: 'Alphabet steps', p: 'letters', tiers: [5, 10],
    make(r) {
      if (r() < 0.5) {
        const a = int(1, 14, r), b = int(a + 5, 24, r);
        const after = a + 1, before = b - 1;
        const count = before - after - 1;
        return {
          t: 5,
          q: `How many letters of the alphabet are between the letter after ${ALPHA[a - 1]} and the letter before ${ALPHA[b - 1]}?`,
          a: [String(count)],
          x: `The letter after ${ALPHA[a - 1]} is ${ALPHA[after - 1]} and the letter before ${ALPHA[b - 1]} is ${ALPHA[before - 1]}. Between them: ${ALPHA.slice(after, before - 1).split('').join(', ')} = ${count}.`,
        };
      }
      const base = int(3, 20, r), k = int(2, 5, r);
      const ans = ALPHA[base - 1 - 1 + k];
      return {
        t: 10,
        q: `What letter is ${k} places after the letter that comes before ${ALPHA[base - 1]}?`,
        a: [ans],
        x: `The letter before ${ALPHA[base - 1]} is ${ALPHA[base - 2]}. ${k} places after that is ${ans}.`,
      };
    },
  },
  {
    id: 'alpha-numbers', name: 'Numbers in alphabetical order', p: 'letters', tiers: [5, 10],
    make(r) {
      const N = pick([10, 12, 15, 20], r);
      const sorted = [...Array(N).keys()].map((i) => i + 1).sort((a, b) => numName(a).localeCompare(numName(b)));
      const k = pick([1, N, 2, N - 1], r);
      const label = k === 1 ? 'first' : k === N ? 'last' : k === 2 ? 'second' : 'second to last';
      const ans = sorted[k - 1];
      return {
        t: k === 1 || k === N ? 10 : 5,
        q: `Write the numbers from one to ${numName(N)} in words and sort them alphabetically. Which number comes ${label}?`,
        a: numAnswers(ans),
        x: `Sorted: ${sorted.map((n) => numName(n)).join(', ')}. ${label[0].toUpperCase() + label.slice(1)} is ${cap(numName(ans))}.`,
      };
    },
  },
  {
    id: 'day-rule-dates', name: 'Day-name calendar', p: 'time', tiers: [1, 5],
    make(r) {
      const rules = [
        ...['R', 'U', 'T', 'S', 'N', 'D'].map((L) => ({ d: `contains the letter ${L}`, f: (day) => day.toUpperCase().includes(L) })),
        ...[2, 3].map((k) => ({ d: `has exactly ${k === 2 ? 'two' : 'three'} vowels`, f: (day) => vowelsOf(day).length === k })),
        ...[6, 8].map((k) => ({ d: `has exactly ${numName(k)} letters`, f: (day) => day.length === k })),
      ].filter((rule) => { const c = DAYS.filter(rule.f).length; return c >= 1 && c <= 5; });
      const rule = pick(rules, r);
      const year = 2027, month = int(0, 10, r), day = int(1, 15, r);
      const start = new Date(Date.UTC(year, month, day));
      const pack = int(5, 10, r);
      const dayName = (d) => DAYS[(d.getUTCDay() + 6) % 7];
      let d = new Date(start), taken = 0, last = null;
      while (taken < pack) { if (rule.f(dayName(d))) { taken++; last = new Date(d); } d.setUTCDate(d.getUTCDate() + 1); }
      const fmt = (x) => `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`;
      const dd = last.getUTCDate(), mm = last.getUTCMonth() + 1, mName = MONTHS[last.getUTCMonth()].toLowerCase();
      const matching = DAYS.filter(rule.f);
      return {
        t: matching.length <= 2 ? 1 : 5,
        q: `Jo takes one vitamin on every day of the week whose name ${rule.d}. She opens a pack of ${pack} on ${dayName(start)} ${fmt(start)} and starts that day if it counts. On what date does she take the last vitamin in the pack?`,
        a: [`${dd} ${mName}`, `${mName} ${dd}`, `${ordinal(dd)} ${mName}`, `${dd}/${mm}`, String(dd)],
        x: `Days that count: ${matching.join(', ')}. Counting ${pack} of them from ${dayName(start)} ${fmt(start)} lands on ${dayName(last)} ${fmt(last)}.`,
      };
    },
  },
  {
    id: 'age-equation', name: 'Age equations', p: 'maths', tiers: [5, 10],
    make(r) {
      if (r() < 0.55) {
        const k = pick([2, 3, 4], r);
        const age = k * int(Math.ceil(24 / k), Math.floor(88 / k), r);
        const A = age - age / k;
        const frac = { 2: 'half', 3: 'a third', 4: 'a quarter' }[k];
        const name = pick(['Ed', 'Mia', 'Raj', 'Zoe', 'Liam', 'Ava'], r);
        return {
          t: 5,
          q: `${name} says: "I'm ${A} plus ${frac} of my own age." How old is ${name}?`,
          a: [String(age)],
          x: `Age = ${A} + age ÷ ${k}. So ${k - 1}/${k} of the age is ${A}, giving an age of ${age}. The trap is ${A} + ${A / k} = ${A + A / k}.`,
        };
      }
      const k = pick([2, 3], r);
      const N = (k - 1) * int(6, 25, r);
      const age = (k * N) / (k - 1);
      return {
        t: 10,
        q: `I am ${k === 2 ? 'twice' : 'three times'} as old as I was ${N} years ago. How old am I?`,
        a: [String(age)],
        x: `Age = ${k} × (age − ${N}), so age = ${age}. Check: ${N} years ago I was ${age - N}, and ${k} × ${age - N} = ${age}.`,
      };
    },
  },
  {
    id: 'odd-even-sum', name: 'Odd vs even sums', p: 'maths', tiers: [10],
    make(r) {
      const n = int(5, 25, r);
      if (r() < 0.6) {
        return { t: 10, q: `The first ${n} odd numbers (1, 3, 5 …) add up to ${n * n}. What do the first ${n} even numbers (2, 4, 6 …) add up to?`, a: [String(n * n + n)], x: `Each even number is 1 more than its odd partner: ${n * n} + ${n} = ${n * n + n}.` };
      }
      return { t: 10, q: `The first ${n} even numbers (2, 4, 6 …) add up to ${n * n + n}. What do the first ${n} odd numbers (1, 3, 5 …) add up to?`, a: [String(n * n)], x: `Each odd number is 1 less than its even partner: ${n * n + n} − ${n} = ${n * n}.` };
    },
  },
  {
    id: 'both-ends', name: 'Counted from both ends', p: 'logic', tiers: [10, 15],
    make(r) {
      const a = int(2, 15, r), b = int(2, 15, r);
      const [setup, thing] = pick([
        [`My favourite cinema seat is in the ${ordinal(a)} row from the back and the ${ordinal(b)} row from the front.`, 'rows does the cinema have'],
        [`In a queue, Sam is ${ordinal(a)} from the front and ${ordinal(b)} from the back.`, 'people are in the queue'],
        [`On a shelf, my favourite book is ${ordinal(a)} from the left and ${ordinal(b)} from the right.`, 'books are on the shelf'],
        [`My flat is on the ${ordinal(a)} floor from the top and the ${ordinal(b)} floor from the bottom.`, 'floors does the building have'],
      ], r);
      return {
        t: a + b > 18 ? 10 : 15,
        q: `${setup} How many ${thing}?`,
        a: [String(a + b - 1)],
        x: `${a} + ${b} − 1 = ${a + b - 1}. The one in the middle is counted in both numbers.`,
      };
    },
  },
  {
    id: 'digit-rooms', name: 'Digit counting', p: 'maths', tiers: [10, 15],
    make(r) {
      const D = int(1, 9, r), N = pick([50, 100, 100, 200], r);
      const nums = [...Array(N).keys()].map((i) => String(i + 1));
      if (r() < 0.5) {
        const c = nums.filter((s) => s.includes(String(D))).length;
        return { t: 15, q: `A hotel has rooms numbered 1 to ${N}. How many room numbers contain at least one ${D}?`, a: [String(c)], x: `Count the ROOMS, not the digits. A room like ${D}${D} only counts once: ${c}.` };
      }
      const c = nums.join('').split('').filter((ch) => ch === String(D)).length;
      return { t: 10, q: `How many times do you write the digit ${D} when writing all the numbers from 1 to ${N}?`, a: [String(c)], x: `Count every DIGIT. ${D}${D} counts twice. Total: ${c}.` };
    },
  },
  {
    id: 'ten-times-letters', name: 'Number = k × its letters', p: 'letters', tiers: [1],
    make(r) {
      const options = [];
      for (let k = 2; k <= 12; k++) {
        const n = [...Array(99).keys()].map((i) => i + 1).find((x) => x === k * lettersOf(numName(x)).length);
        if (n && n >= 10) options.push({ k, n });
      }
      const { k, n } = pick(options, r);
      return {
        t: 1,
        q: `What is the lowest number that is exactly ${numName(k)} times the number of letters in its own name?`,
        a: numAnswers(n),
        x: `${cap(numName(n))} has ${lettersOf(numName(n)).length} letters, and ${lettersOf(numName(n)).length} × ${k} = ${n}. No lower number works.`,
      };
    },
  },
  {
    id: 'country-swap', name: 'Country initials swap', p: 'words', tiers: [5],
    make(r) {
      for (let tries = 0; tries < 50; tries++) {
        const word = pick(SWAP_WORDS, r);
        if (![...word].every((c) => COUNTRIES[c])) continue;
        const used = new Set();
        const countries = [...word].map((c) => { const opts = COUNTRIES[c].filter((x) => !used.has(x)); const pickd = opts.length ? pick(opts, r) : null; used.add(pickd); return pickd; });
        if (countries.includes(null)) continue; // not enough distinct countries for a repeated letter
        const pairs = [];
        for (let i = 0; i < word.length; i++) for (let j = i + 1; j < word.length; j++) if (word[i] !== word[j]) pairs.push([i, j]);
        const [i, j] = pick(pairs, r);
        const shown = [...countries]; [shown[i], shown[j]] = [shown[j], shown[i]];
        const correct = `${shown[i]} and ${shown[j]}`;
        const wrongs = pairs.filter(([a, b]) => !(a === i && b === j)).map(([a, b]) => `${shown[a]} and ${shown[b]}`);
        return {
          t: 5,
          q: `Which two countries should swap places so that their initials spell a word?\n${shown.join(', ')}`,
          a: [correct],
          opts: choiceOpts(correct, wrongs, r),
          x: `Swapping ${shown[i]} and ${shown[j]} turns the initials into ${word}.`,
        };
      }
      throw new Error('country-swap: no valid word');
    },
  },
];

// Build a playable question from a generator. All variants of a recipe share one id,
// so stats and spaced repetition track the RECIPE (that's the skill you're learning).
export function generate(g, rand = Math.random) {
  const out = g.make(rand);
  return { id: 'gen:' + g.id, p: g.p, t: out.t, q: out.q, a: out.a, x: out.x, ...(out.opts ? { opts: out.opts } : {}), gen: g.id };
}

export function generateSet(n, { maxTier = 100, rand = Math.random } = {}) {
  const pool = GENERATORS.filter((g) => g.tiers.some((t) => t <= maxTier));
  const out = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 30) {
    const q = generate(pick(pool, rand), rand);
    if (q.t <= maxTier && !out.some((o) => o.q === q.q)) out.push(q);
  }
  return out;
}

export function generateForTier(tier, rand = Math.random) {
  const pool = GENERATORS.filter((g) => g.tiers.includes(tier));
  for (let i = 0; i < 30 && pool.length; i++) {
    const q = generate(pick(pool, rand), rand);
    if (q.t === tier) return q;
  }
  return null;
}
