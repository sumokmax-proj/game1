const CARD_DEF = {
  meat:    { cost:1, eff:{ stat:'str', val:5 } },
  carrot:  { cost:1, eff:{ stat:'spd', val:4 } },
  grass:   { cost:1, eff:{ stat:'spd', val:3 } },
  flower:  { cost:1, eff:{ stat:'cut', val:5 } },
  hug:     { cost:1, eff:{ stat:'cut', val:3, hp:3 } },
  cuddle:  { cost:1, eff:{ stat:'mult', mult:1.5, hp:4 } },
  train:   { cost:1, eff:{ stat:'str', val:3, b:{ stat:'spd', val:2 } } },
  special: { cost:2, eff:{ stat:'all', val:3 } },
};
const START = ['meat','meat','meat','carrot','carrot','cuddle','cuddle','flower','grass','train'];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length-1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}

function simulateSet(challenges, strategy) {
  let wins = 0;
  const RUNS = 8000;
  for (let r = 0; r < RUNS; r++) {
    let deck = shuffle([...START]);
    let hand = deck.splice(0, 4);
    let discard = [];
    let hp = 30;
    let alive = true;
    const chs = shuffle([...challenges]);

    for (let ci = 0; ci < 3; ci++) {
      const ch = chs[ci];
      let energy = 3, mult = 1;
      const bonus = { str:0, spd:0, cut:0 };
      const h = [...hand];

      for (let p = 0; p < 3; p++) {
        if (energy <= 0) break;
        const card = strategy(h, ch, energy, mult, bonus);
        if (!card) break;
        const i = h.indexOf(card);
        if (i === -1) break;
        h.splice(i, 1);
        const def = CARD_DEF[card];
        energy -= def.cost;
        const m = mult; mult = 1;
        const e = def.eff;
        if (e.stat === 'mult') {
          mult = e.mult;
        } else if (e.stat === 'all') {
          const v = Math.round(e.val * m);
          bonus.str += v; bonus.spd += v; bonus.cut += v;
        } else {
          bonus[e.stat] += Math.round(e.val * m);
          if (e.b) bonus[e.b.stat] += Math.round(e.b.val * m);
        }
      }

      const baseStats = { str:4, spd:1, cut:2 };
      const actual = baseStats[ch.stat] + bonus[ch.stat];
      if (actual < ch.val) {
        hp -= ch.pen;
        if (hp <= 0) { alive = false; break; }
      }

      // 다음 손패
      const played = hand.filter(c => !h.includes(c));
      discard = [...discard, ...played];
      hand = h;
      while (hand.length < 4) {
        if (deck.length === 0) { deck = shuffle([...discard]); discard = []; }
        if (deck.length > 0) hand.push(deck.shift());
      }
    }
    if (alive) wins++;
  }
  return (wins / RUNS * 100).toFixed(1);
}

// 전략: 랜덤
const rand = (h, ch, e) => {
  const can = h.filter(c => CARD_DEF[c].cost <= e);
  return can.length ? can[Math.floor(Math.random() * can.length)] : null;
};

// 전략: 최적 (쓰다듬기 콤보 활용)
const greedy = (h, ch, e, m) => {
  const can = h.filter(c => CARD_DEF[c].cost <= e);
  if (!can.length) return null;
  if (m === 1) {
    const hasStat = can.some(c => {
      const ef = CARD_DEF[c].eff;
      return ef.stat === ch.stat || (ef.b && ef.b.stat === ch.stat) || ef.stat === 'all';
    });
    if (can.includes('cuddle') && hasStat && e >= 2) return 'cuddle';
  }
  const statC = can.filter(c => {
    const ef = CARD_DEF[c].eff;
    return ef.stat === ch.stat || (ef.b && ef.b.stat === ch.stat) || ef.stat === 'all';
  });
  return statC.length ? statC[0] : can[0];
};

// 여러 난이도 조합 테스트
const tests = [
  { label:'현재(str10,spd8,cut7)',   chs:[{stat:'str',val:10,pen:10},{stat:'spd',val:8,pen:12},{stat:'cut',val:7,pen:8}] },
  { label:'중간(str12,spd9,cut8)',   chs:[{stat:'str',val:12,pen:12},{stat:'spd',val:9,pen:12},{stat:'cut',val:8,pen:10}] },
  { label:'강함(str13,spd10,cut9)',  chs:[{stat:'str',val:13,pen:13},{stat:'spd',val:10,pen:13},{stat:'cut',val:9,pen:11}] },
  { label:'강함2(str12,spd10,cut9,hp=35)', chs:[{stat:'str',val:12,pen:12,hp:35},{stat:'spd',val:10,pen:13,hp:35},{stat:'cut',val:9,pen:11,hp:35}] },
];

console.log('=== 밸런스 시뮬레이션 (8000판) ===');
console.log('목표: 랜덤 20~35%, 최적 50~70%\n');
tests.forEach(t => {
  const r = simulateSet(t.chs, rand);
  const g = simulateSet(t.chs, greedy);
  const ratio = (parseFloat(g)/parseFloat(r)).toFixed(1);
  console.log(`${t.label}`);
  console.log(`  랜덤=${r}%, 최적=${g}%, 격차배율=${ratio}x`);
});
