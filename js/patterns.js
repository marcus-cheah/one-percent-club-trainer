// Pattern guide: the recurring logic types behind 1% Club questions.

export const PATTERNS = [
  {
    id: 'seq', name: 'Number Sequences', icon: '🔢',
    summary: 'Find the rule that turns each number into the next.',
    spot: 'A list of numbers ending in "?".',
    tips: [
      'Write the GAPS between numbers first. If the gaps make their own pattern (+1, +2, +3…), that\'s your rule.',
      'No clear gap? Try ratios (×2, ×1.5) next.',
      'Memorise the classics: squares (1, 4, 9, 16…), cubes (1, 8, 27, 64…), primes (2, 3, 5, 7, 11…), Fibonacci (1, 1, 2, 3, 5, 8…), triangular (1, 3, 6, 10, 15…).',
      'Alternating jumps (+3, −2, +3…) or two sequences interleaved (odd and even positions) are common at 30% and below.',
      'At the hard end the numbers are often NOT maths: days in months, letters in number words, alphabetical order, or reversed digits.',
    ],
    example: { q: '61, 52, 63, 94, 46, ?', a: '18', why: 'Reverse each one: 16, 25, 36, 49, 64 are squares. The next square is 81, so write 18.' },
    traps: ['Stopping at the first rule that fits only 3 of the numbers. Check it against EVERY term.'],
  },
  {
    id: 'letters', name: 'Letter Patterns', icon: '🔤',
    summary: 'Letters standing for positions, initials, or familiar lists.',
    spot: 'A list of letters, or a question about alphabet positions.',
    tips: [
      'Convert the letters to numbers (A = 1 … Z = 26). Anchor points: E = 5, J = 10, O = 15, T = 20, Y = 25.',
      'Can\'t see a maths rule? Think of INITIALS of familiar lists: days (M T W T F S S), months (J F M A M J J A S O N D), numbers (O T T F F S S E N T), planets (M V E M J S U N), colours of the rainbow (R O Y G B I V).',
      'Keyboard rows (QWERTYUIOP, ASDFGHJKL) appear surprisingly often.',
      'Pairs like AZ, BY, CX are one forward sequence and one backward sequence.',
    ],
    example: { q: 'T, T, T, F, F, S, S, E, ?', a: 'N', why: 'Ten, Twenty, Thirty, Forty, Fifty, Sixty, Seventy, Eighty, Ninety.' },
    traps: ['Off-by-one errors on "the letter after the letter after…". Write each step down.'],
  },
  {
    id: 'words', name: 'Wordplay', icon: '📝',
    summary: 'Hidden words, anagrams, links, and careful letter counting.',
    spot: 'Words in capitals, "hidden in", "rearrange", "odd one out", or "how many letters".',
    tips: [
      'Hidden words usually CROSS the space between words: "stoP ERUption" hides PERU.',
      'For a word that goes before or after a set (BALL / FLAKE / MAN), try each candidate on EVERY word.',
      'Odd one out: check meaning, letters, anagram groups, AND word length.',
      'For letter counting, run your finger along one letter at a time. Your brain skips small words like OF and THE.',
    ],
    example: { q: 'How many Fs in "FINISHED FILES ARE THE RESULT OF YEARS OF SCIENTIFIC STUDY…"?', a: '6 (in that example)', why: 'The three "OF"s sound like V, so your brain skips them.' },
    traps: ['Duplicate words across a line break ("THE / THE").', 'Self-referential questions such as "the answer to this question".'],
  },
  {
    id: 'maths', name: 'Maths Traps', icon: '➗',
    summary: 'Easy maths with a trap built in: order of operations, rates, and intuition traps.',
    spot: 'Numbers plus a story, or a sum with mixed operators.',
    tips: [
      'BODMAS: brackets, orders, then ÷ and ×, then + and −. 5 + 5 × 2 = 15, not 20.',
      '"Divide by a half" means DOUBLE.',
      'Rate puzzles (machines, diggers, drying shirts): work out what ONE unit does in the time given before scaling. Often nothing changes.',
      'Fencepost puzzles (clock strikes, pills): count the GAPS, not the events.',
      'If the answer jumps out instantly on a hard (≤20%) question, it\'s probably the trap. Check it by substituting it back in.',
    ],
    example: { q: 'A bat and ball cost $1.10. The bat costs $1 more than the ball. How much is the ball?', a: '5c', why: 'If the ball were 10c, the bat would be $1.10 and the total $1.20. Check by putting the answer back in.' },
    traps: ['Doubling and halving puzzles (lily pads): work backwards one step.'],
  },
  {
    id: 'logic', name: 'Logic & Deduction', icon: '🧠',
    summary: 'Ordering, family relationships, truth-tellers, and "what must be true".',
    spot: 'Several statements about people, followed by "who…?" or "how many…?".',
    tips: [
      'Draw it: put people on a line for heights, races, and seating.',
      'Queue position: front position + back position − 1 = total.',
      '"All A are B" can be chained. "Some A are B" cannot.',
      'Family puzzles: replace "my father\'s son" with "me" (if no brothers) and simplify.',
      'Liar puzzles: assume one person is telling the truth and look for a contradiction.',
      'Worst-case (pigeonhole) problems: imagine being as unlucky as possible, then add one.',
    ],
    example: { q: 'Sam is 4th from the front and 6th from the back. How many in the queue?', a: '9', why: '4 + 6 − 1. Sam is counted twice.' },
    traps: ['The answer is often in the question itself ("Mary\'s father has five daughters…").'],
  },
  {
    id: 'visual', name: 'Visual & Spatial', icon: '🔷',
    summary: 'Shapes, rotations, mirrors, counting shapes, and emoji algebra.',
    spot: 'A picture, a grid, emoji, or words like "rotated", "mirror", "unfolded".',
    tips: [
      'Counting squares or triangles: count by SIZE (all 1×1, then all 2×2…). An n×n grid has 1² + 2² + … + n² squares.',
      'Mirrors flip left and right, not up and down. Mirror clock time: real time = 12:00 − shown time (e.g. 3:00 → 9:00).',
      'Rotation by 180° = flip horizontally AND vertically.',
      'Emoji equations: solve the line with a single unknown first, then substitute down. Watch for emoji that change slightly (a half-eaten apple, a different count).',
      'Folding paper: each fold doubles the layers.',
    ],
    example: { q: 'How many squares in a 3×3 grid?', a: '14', why: '9 + 4 + 1.' },
    traps: ['Emoji puzzles on the show often hide a tiny change in the final line, such as a different number of items. Look closely!'],
  },
  {
    id: 'time', name: 'Time, Dates & Numbers', icon: '⏰',
    summary: 'Calendars, clocks, time zones, and Roman numerals.',
    spot: 'Days, months, clock times, "yesterday / tomorrow", Roman numerals.',
    tips: [
      'Relative days: anchor "today" first, then move.',
      'Days of the week repeat every 7. Use the remainder: 100 days later = 100 mod 7 = 2 days later.',
      'Clock angles: each hour mark = 30°. The hour hand moves 0.5° per minute, so at 3:15 it has moved 7.5° past the 3.',
      'Know the 31-day months (knuckle trick) and alphabetical order of days and months.',
      'Roman numerals: I1 V5 X10 L50 C100 D500 M1000. A smaller numeral before a larger one subtracts (IX = 9).',
    ],
    example: { q: 'If the day after tomorrow is Sunday, what was yesterday?', a: 'Thursday', why: 'Today = Friday.' },
    traps: ['Forgetting the hour hand moves between hours.', 'Counting months inclusively vs exclusively.'],
  },
  {
    id: 'codes', name: 'Codes & Ciphers', icon: '🔐',
    summary: 'Letter-to-number codes, shifts, reversals, and keypad codes.',
    spot: '"If X is written as Y, what is…?"',
    tips: [
      'Compare the first letter of the plain word with the first letter of the code. Is the shift +1, a reversal, A = Z mirroring, or alphabet positions?',
      'Always check the rule on a SECOND letter before applying it.',
      'Word = number? Try letter count first, then the sum of letter positions.',
      'Watch for decoy patterns where the question literally defines the answer (1 = 5 … so 5 = 1).',
    ],
    example: { q: 'If FISH = GJTI, what is UPZ?', a: 'TOY', why: 'Encoding is +1, so DECODING is −1.' },
    traps: ['Going the wrong direction (encode vs decode).'],
  },
  {
    id: 'trick', name: 'Read-the-Question Traps', icon: '🪤',
    summary: 'The question is easy; the wording is the trap.',
    spot: 'It feels too easy, or it primes you with a rhyme or a famous riddle.',
    tips: [
      'Read EVERY word, then re-read the actual question being asked (e.g. "how many do YOU have").',
      'Watch for wrong premises: Moses vs Noah, roosters laying eggs, burying survivors.',
      'Rhyme priming (silk / milk, shop / stop) pushes you to the wrong answer. Pause before you answer.',
      'Ask yourself whether the answer could be the literal words themselves.',
    ],
    example: { q: 'How many letters are in "the alphabet"?', a: '11', why: 'It asks about the phrase in quotes, not the alphabet.' },
    traps: ['Answering the question you expected instead of the one on screen.'],
  },
];

export const GENERAL_STRATEGY = [
  { t: 'Read it twice', d: 'Read the question twice before answering. Most 1% Club misses come from misreading, not from not knowing.' },
  { t: 'Suspect the obvious', d: 'At 30% and below, the instant answer is often the trap the setters planted. Test it.' },
  { t: 'Write it out', d: 'Gaps, positions, a timeline: putting it on paper beats doing it in your head under a 30-second clock.' },
  { t: 'Substitute back', d: 'Put your answer back into the question. Does everything still hold?' },
  { t: 'Use the time', d: 'You get 30 seconds. Lock in after about 20 seconds unless you\'re certain, and spend the rest double-checking.' },
  { t: 'Pass wisely', d: 'In the AU show you get ONE pass from the 50% question. Save it for a question type you\'re weak at, but using it costs you your $1,000 stake.' },
];

// Distilled from research into real 10% / 5% / 1% questions (AU, UK, US).
export const HARD_END = [
  { t: 'Spell the numbers out', d: 'The most common 1% trick. The rule is a property of number WORDS: letter counts, vowels vs consonants, names ending in E, alphabetical order. If digits look random, write them as words.', ex: '1+2 = ONE, 2+2 = FOUR … 4+3 = FIFTEEN (consonants + vowels)' },
  { t: 'The question is the puzzle', d: 'Self-referential questions ask you to count something in the question itself (t\'s, vowels, dots). Count EVERY word, including instructions and the word "question".', ex: '"How many t\'s are in this question?"' },
  { t: 'The story hides the clue', d: 'Australian hard questions love a short story. One throwaway phrase ("each day", "at least one nine", "in order") gives the rule. Re-read the story before the puzzle.', ex: 'Vowel sequence sung "each day" = the vowels of Monday, Tuesday…' },
  { t: 'Hidden words and shared prefixes', d: 'Look INSIDE words (voTINg hides a metal) and in FRONT of them (SEA + son/ted/food). Try short words: SEA, TEA, CAR, PAN, SUN.', ex: 'BANDLEADER, NICKELODEON, SILVERBACK, VOTING → metals' },
  { t: 'Digits as letters', d: 'A digit can stand for the first letter of its name (8 = E), or be read as a sound inside a word (W8ED = weighted, NE2RK = network).', ex: 'WH89 I GR1W UP → WHEN I GROW UP' },
  { t: 'Calendar codes', d: 'Month and day names turn into codes: letter counts, month numbers, initials (JFMAMJ…), first and last letters (SG SR AN W = seasons), or the Nth letter of a month.', ex: 'JANUARY = 717 (7 letters, month 1, 7 × 1)' },
  { t: 'Distrust the instant maths answer', d: 'At the hard end there\'s always an intuitive wrong answer: 1 instead of 50 (left-handers), 48 instead of 64 (half my age), 100 instead of 110 (even numbers), 10 instead of 19 (rooms with a 9). Write the equation and substitute it back.', ex: 'Ed = 32 + half of Ed → Ed = 64' },
  { t: 'Counted twice?', d: 'Positions from both ends, fenceposts, ranges: ask whether one item is being counted twice or the endpoints are included.', ex: '3rd from back + 12th from front = 14 rows, not 15' },
  { t: 'Lowest / smallest is part of the trap', d: 'When a question says "lowest number that…", several answers may fit. Check smaller candidates before you lock in.', ex: 'Lowest number = 10 × letters in its name → FIFTY (SEVENTY also works)' },
];
