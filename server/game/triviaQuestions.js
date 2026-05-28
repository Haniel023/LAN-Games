// Payout multipliers by difficulty (correct answer only):
// easy=1.5x, medium=2x, hard=3x, impossible=6x
// answer: 'a'|'b'|'c'|'d'

const questions = [
  // ─── EASY ─────────────────────────────────────────────────────────────────
  { id:1,  cat:'general',       diff:'easy', q:'What color do you get when you mix red and blue?', opts:{a:'Green',b:'Purple',c:'Orange',d:'Brown'}, ans:'b' },
  { id:2,  cat:'general',       diff:'easy', q:'How many sides does a hexagon have?', opts:{a:'5',b:'7',c:'6',d:'8'}, ans:'c' },
  { id:3,  cat:'general',       diff:'easy', q:'How many days are in a leap year?', opts:{a:'364',b:'366',c:'365',d:'367'}, ans:'b' },
  { id:4,  cat:'general',       diff:'easy', q:'What is 15% of 200?', opts:{a:'25',b:'30',c:'35',d:'40'}, ans:'b' },
  { id:5,  cat:'general',       diff:'easy', q:'What is the largest ocean on Earth?', opts:{a:'Pacific',b:'Atlantic',c:'Indian',d:'Arctic'}, ans:'a' },
  { id:6,  cat:'general',       diff:'easy', q:'How many months have exactly 30 days?', opts:{a:'3',b:'4',c:'5',d:'6'}, ans:'b' },
  { id:7,  cat:'science',       diff:'easy', q:'What gas do plants absorb to make food?', opts:{a:'Oxygen',b:'Carbon dioxide',c:'Nitrogen',d:'Hydrogen'}, ans:'b' },
  { id:8,  cat:'science',       diff:'easy', q:'What is the chemical symbol for water?', opts:{a:'WA',b:'H2O',c:'HO2',d:'W2O'}, ans:'b' },
  { id:9,  cat:'science',       diff:'easy', q:'How many bones are in the adult human body?', opts:{a:'186',b:'196',c:'206',d:'216'}, ans:'c' },
  { id:10, cat:'science',       diff:'easy', q:'What is the boiling point of water at sea level?', opts:{a:'90°C',b:'95°C',c:'100°C',d:'110°C'}, ans:'c' },
  { id:11, cat:'history',       diff:'easy', q:'Who was the first President of the United States?', opts:{a:'John Adams',b:'Thomas Jefferson',c:'Abraham Lincoln',d:'George Washington'}, ans:'d' },
  { id:12, cat:'history',       diff:'easy', q:'In which year did World War II end?', opts:{a:'1943',b:'1944',c:'1945',d:'1946'}, ans:'c' },
  { id:13, cat:'geography',     diff:'easy', q:'What is the capital of Japan?', opts:{a:'Osaka',b:'Tokyo',c:'Kyoto',d:'Hiroshima'}, ans:'b' },
  { id:14, cat:'geography',     diff:'easy', q:'Which country has the largest land area in the world?', opts:{a:'Russia',b:'Canada',c:'China',d:'USA'}, ans:'a' },
  { id:15, cat:'entertainment', diff:'easy', q:'How many strings does a standard guitar have?', opts:{a:'4',b:'5',c:'6',d:'7'}, ans:'c' },
  { id:16, cat:'entertainment', diff:'easy', q:"Who wrote 'Romeo and Juliet'?", opts:{a:'Charles Dickens',b:'William Shakespeare',c:'Jane Austen',d:'Mark Twain'}, ans:'b' },
  { id:17, cat:'sports',        diff:'easy', q:'How many players are on the court in a basketball team?', opts:{a:'4',b:'6',c:'5',d:'7'}, ans:'c' },
  { id:18, cat:'sports',        diff:'easy', q:'In which country did the Olympic Games originate?', opts:{a:'Italy',b:'Greece',c:'Egypt',d:'Rome'}, ans:'b' },
  { id:19, cat:'technology',    diff:'easy', q:'What does "CPU" stand for?', opts:{a:'Central Processing Unit',b:'Computer Power Unit',c:'Central Power Utility',d:'Computer Processing Utility'}, ans:'a' },
  { id:20, cat:'general',       diff:'easy', q:'What is the capital of France?', opts:{a:'London',b:'Berlin',c:'Paris',d:'Madrid'}, ans:'c' },

  // ─── MEDIUM ───────────────────────────────────────────────────────────────
  { id:21, cat:'general',       diff:'medium', q:'What is the smallest prime number?', opts:{a:'1',b:'2',c:'3',d:'5'}, ans:'b' },
  { id:22, cat:'general',       diff:'medium', q:'Which language has the most native speakers worldwide?', opts:{a:'English',b:'Spanish',c:'Mandarin Chinese',d:'Hindi'}, ans:'c' },
  { id:23, cat:'general',       diff:'medium', q:'What is the square root of 144?', opts:{a:'11',b:'12',c:'13',d:'14'}, ans:'b' },
  { id:24, cat:'general',       diff:'medium', q:'How many teeth does a healthy adult human have?', opts:{a:'28',b:'30',c:'32',d:'34'}, ans:'c' },
  { id:25, cat:'science',       diff:'medium', q:'What is the chemical formula for table salt?', opts:{a:'NaOH',b:'NaCl',c:'KCl',d:'CaCl2'}, ans:'b' },
  { id:26, cat:'science',       diff:'medium', q:'What is the powerhouse of the cell?', opts:{a:'Nucleus',b:'Ribosome',c:'Mitochondria',d:'Golgi apparatus'}, ans:'c' },
  { id:27, cat:'science',       diff:'medium', q:'Which element has the atomic number 79?', opts:{a:'Silver',b:'Gold',c:'Platinum',d:'Copper'}, ans:'b' },
  { id:28, cat:'science',       diff:'medium', q:'Approximately how fast does light travel per second?', opts:{a:'100,000 km/s',b:'200,000 km/s',c:'300,000 km/s',d:'400,000 km/s'}, ans:'c' },
  { id:29, cat:'history',       diff:'medium', q:'In what year did the Berlin Wall fall?', opts:{a:'1987',b:'1988',c:'1989',d:'1991'}, ans:'c' },
  { id:30, cat:'history',       diff:'medium', q:'Who painted the Mona Lisa?', opts:{a:'Michelangelo',b:'Leonardo da Vinci',c:'Raphael',d:'Donatello'}, ans:'b' },
  { id:31, cat:'history',       diff:'medium', q:'In what year did humans first land on the Moon?', opts:{a:'1967',b:'1968',c:'1969',d:'1970'}, ans:'c' },
  { id:32, cat:'history',       diff:'medium', q:'Who was the first woman to win a Nobel Prize?', opts:{a:'Rosalind Franklin',b:'Marie Curie',c:'Ada Lovelace',d:'Florence Nightingale'}, ans:'b' },
  { id:33, cat:'geography',     diff:'medium', q:'What is the capital of Australia?', opts:{a:'Sydney',b:'Canberra',c:'Melbourne',d:'Brisbane'}, ans:'b' },
  { id:34, cat:'geography',     diff:'medium', q:'What is the longest river in the world?', opts:{a:'Amazon',b:'Mississippi',c:'Nile',d:'Yangtze'}, ans:'c' },
  { id:35, cat:'technology',    diff:'medium', q:'Who invented the World Wide Web?', opts:{a:'Bill Gates',b:'Steve Jobs',c:'Tim Berners-Lee',d:'Linus Torvalds'}, ans:'c' },
  { id:36, cat:'technology',    diff:'medium', q:'In what year was the first iPhone released?', opts:{a:'2005',b:'2006',c:'2007',d:'2008'}, ans:'c' },
  { id:37, cat:'sports',        diff:'medium', q:'Which country won the 2018 FIFA World Cup?', opts:{a:'Germany',b:'Brazil',c:'France',d:'Argentina'}, ans:'c' },
  { id:38, cat:'sports',        diff:'medium', q:'How many Grand Slam tournaments are there in tennis?', opts:{a:'3',b:'4',c:'5',d:'6'}, ans:'b' },
  { id:39, cat:'general',       diff:'medium', q:'What is the currency of Japan?', opts:{a:'Yen',b:'Won',c:'Yuan',d:'Baht'}, ans:'a' },
  { id:40, cat:'general',       diff:'medium', q:'How many members does the United Nations have?', opts:{a:'175',b:'185',c:'193',d:'200'}, ans:'c' },

  // ─── HARD ─────────────────────────────────────────────────────────────────
  { id:41, cat:'science',       diff:'hard', q:'What is the half-life of Carbon-14?', opts:{a:'1,730 years',b:'5,730 years',c:'10,730 years',d:'57,300 years'}, ans:'b' },
  { id:42, cat:'science',       diff:'hard', q:"What is Avogadro's number (closest value)?", opts:{a:'3.011 × 10²³',b:'4.022 × 10²³',c:'6.022 × 10²³',d:'9.022 × 10²³'}, ans:'c' },
  { id:43, cat:'geography',     diff:'hard', q:'What is the only country with a non-rectangular national flag?', opts:{a:'Bhutan',b:'Nepal',c:'Bangladesh',d:'Maldives'}, ans:'b' },
  { id:44, cat:'technology',    diff:'hard', q:'Which programming language was created by Guido van Rossum?', opts:{a:'Ruby',b:'Perl',c:'Python',d:'Lua'}, ans:'c' },
  { id:45, cat:'science',       diff:'hard', q:'What is the chemical element with the symbol W?', opts:{a:'Wolfram',b:'Tungsten',c:'Tin',d:'Thallium'}, ans:'b' },
  { id:46, cat:'history',       diff:'hard', q:'In what year was the Magna Carta signed?', opts:{a:'1066',b:'1166',c:'1215',d:'1265'}, ans:'c' },
  { id:47, cat:'science',       diff:'hard', q:'What is the tallest volcano in our solar system?', opts:{a:'Mauna Kea',b:'Olympus Mons',c:'Maxwell Montes',d:'Boösaule Montes'}, ans:'b' },
  { id:48, cat:'entertainment', diff:'hard', q:'How many semitones are in one musical octave?', opts:{a:'8',b:'10',c:'12',d:'16'}, ans:'c' },
  { id:49, cat:'science',       diff:'hard', q:"What percentage of Earth's surface is covered by oceans (approximately)?", opts:{a:'61%',b:'71%',c:'81%',d:'91%'}, ans:'b' },
  { id:50, cat:'science',       diff:'hard', q:'What is the chemical formula for glucose?', opts:{a:'C4H8O4',b:'C5H10O5',c:'C6H12O6',d:'C12H22O11'}, ans:'c' },
  { id:51, cat:'science',       diff:'hard', q:'Which gas is most abundant in Earth\'s atmosphere?', opts:{a:'Oxygen',b:'Nitrogen',c:'Argon',d:'Carbon dioxide'}, ans:'b' },
  { id:52, cat:'general',       diff:'hard', q:'What is the binary representation of the number 255?', opts:{a:'11110000',b:'11111110',c:'11111111',d:'10111111'}, ans:'c' },
  { id:53, cat:'history',       diff:'hard', q:'Who composed "The Four Seasons" violin concertos?', opts:{a:'Beethoven',b:'Antonio Vivaldi',c:'Bach',d:'Mozart'}, ans:'b' },
  { id:54, cat:'science',       diff:'hard', q:'What is the area of a circle with radius 7 (rounded to 2 decimal places)?', opts:{a:'43.98',b:'153.94',c:'175.14',d:'219.91'}, ans:'b' },
  { id:55, cat:'general',       diff:'hard', q:'In a right triangle with legs 5 and 12, what is the hypotenuse?', opts:{a:'11',b:'13',c:'15',d:'17'}, ans:'b' },

  // ─── IMPOSSIBLE ───────────────────────────────────────────────────────────
  { id:56, cat:'science',       diff:'impossible', q:'What is Pi to the 6th decimal place?', opts:{a:'3.141590',b:'3.141592',c:'3.141596',d:'3.141598'}, ans:'b' },
  { id:57, cat:'geography',     diff:'impossible', q:'What is the capital of Kyrgyzstan?', opts:{a:'Almaty',b:'Tashkent',c:'Bishkek',d:'Dushanbe'}, ans:'c' },
  { id:58, cat:'science',       diff:'impossible', q:'How many bones are in one human hand?', opts:{a:'25',b:'27',c:'29',d:'31'}, ans:'b' },
  { id:59, cat:'general',       diff:'impossible', q:'What is the maximum number of queens one player can theoretically have in chess?', opts:{a:'5',b:'8',c:'9',d:'16'}, ans:'c' },
  { id:60, cat:'history',       diff:'impossible', q:'What is the shortest war in history (Anglo-Zanzibar War, 1896) — how long did it last?', opts:{a:'18–22 minutes',b:'38–45 minutes',c:'1–2 hours',d:'6 hours'}, ans:'b' },
  { id:61, cat:'science',       diff:'impossible', q:'What is the Planck constant (closest value)?', opts:{a:'6.626 × 10⁻³⁴ J·s',b:'3.313 × 10⁻³⁴ J·s',c:'9.109 × 10⁻³¹ kg',d:'1.602 × 10⁻¹⁹ C'}, ans:'a' },
  { id:62, cat:'technology',    diff:'impossible', q:'In what year was the HTTP protocol first proposed by Tim Berners-Lee?', opts:{a:'1987',b:'1989',c:'1991',d:'1993'}, ans:'b' },
  { id:63, cat:'geography',     diff:'impossible', q:'Which country has the most time zones (including overseas territories)?', opts:{a:'Russia',b:'USA',c:'France',d:'China'}, ans:'c' },
  { id:64, cat:'science',       diff:'impossible', q:'What is the molecular weight of glucose (g/mol)?', opts:{a:'120',b:'150',c:'180',d:'210'}, ans:'c' },
  { id:65, cat:'history',       diff:'impossible', q:"In what year did the Philippines declare independence from Spain?", opts:{a:'1896',b:'1898',c:'1900',d:'1902'}, ans:'b' },
];

const PAYOUT_MULT = { easy: 1.5, medium: 2, hard: 3, impossible: 6 };

function getRandomQuestion(usedIds = []) {
  const pool = usedIds.length > 0
    ? questions.filter(q => !usedIds.includes(q.id))
    : questions;
  if (pool.length === 0) return questions[Math.floor(Math.random() * questions.length)];
  return pool[Math.floor(Math.random() * pool.length)];
}

function checkAnswer(questionId, answer) {
  const q = questions.find(q => q.id === questionId);
  return q ? q.ans === answer : false;
}

function getPayoutMult(difficulty) {
  return PAYOUT_MULT[difficulty] || 2;
}

module.exports = { questions, getRandomQuestion, checkAnswer, getPayoutMult, PAYOUT_MULT };
