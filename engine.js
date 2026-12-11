/* Stubai Classic coach: plan engine (Training for the Uphill Athlete principles).
   Pure functions, no DOM. Used by index.html and by node for checks. */
(function (root) {
  const RACE = { name: 'Stubai Classic (UTMB)', date: '2027-07-03', km: 31, gain: 2300, cutoff: '7:30' };
  const START = '2026-12-14'; // Monday of week 1
  const PREFIX = 'UA W';      // every coach workout name starts with this, so updates can replace them
  const DEFAULTS = { maxhr: 184, rest: 47, aet: 143, lt: null, ltEst: 165, bw: 92 };

  // 29 weeks: hours = aerobic hours (runs + hikes), vert = weekly climbing target in metres
  const H = [2.5, 3, 3.25, 3.5, 3.75, 2.75, 3.75, 4, 4.4, 3.1, 4.25, 4.6, 5, 3.5, 4.75, 5.1, 5.5, 3.75,
             5.25, 5.75, 6.25, 4.25, 5.75, 6.25, 6.75, 4.5, 5.5, 3.5, 2.2];
  const V = [300, 400, 500, 600, 700, 450, 750, 850, 950, 600, 1000, 1100, 1300, 800, 1400, 1600, 1800, 1100,
             2000, 2300, 2600, 1500, 2600, 2900, 3200, 1800, 2400, 1200, 2300];
  const REC = [5, 9, 13, 17, 21, 25];
  const WEEKS = H.map((h, i) => ({
    i, n: i + 1, h, vert: V[i],
    ph: i < 2 ? 'Transition' : i < 18 ? 'Base' : i < 27 ? 'Specific' : i === 27 ? 'Taper' : 'Race',
    rec: REC.includes(i),
    mode: i < 12 ? 'gym' : 'trail' // treadmill + gym through 7 Mar, trails from 8 Mar
  }));

  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, k) => { const d = parse(s); d.setDate(d.getDate() + k); return ymd(d); };
  const weekStart = i => addDays(START, 7 * i);
  function weekIndexFor(dateStr) {
    const diff = Math.floor((parse(dateStr) - parse(START)) / 864e5);
    return Math.max(0, Math.min(WEEKS.length - 1, Math.floor(diff / 7)));
  }

  function zones(S) {
    const aet = S.aet, lt = S.lt || S.ltEst;
    return {
      aet, lt, ltKnown: !!S.lt,
      z1: [aet - 22, aet - 11], z2: [aet - 10, aet], long: [aet - 16, aet],
      z3: [aet + 2, lt - 6], z4: [lt - 3, lt + 3],
      gap: (lt - aet) / lt // Uphill Athlete: gap > 10% = aerobic deficiency, keep intensity out
    };
  }

  const r5 = x => Math.max(5, Math.round(x / 5) * 5);
  const st = (t, min, d, hr) => ({ t, s: Math.round(min * 60), d, hr: hr || null });
  const rep = (n, steps) => ({ rep: n, steps });
  const ex = (d, sets, reps, rest, secs) => ({ t: 'ex', d, sets, reps: reps || null, secs: secs || null, rest });

  function runMins(steps) {
    return steps.reduce((a, s) => a + (s.rep ? s.rep * runMins(s.steps) : s.s / 60), 0);
  }

  // ---------- strength (done after the run, same day) ----------
  function strength(w, day) {
    const name = `${PREFIX}${w.n} · ${day} · `;
    if (w.ph === 'Taper' || w.ph === 'Race') return null;
    const core = [ex('Plank', 3, 0, 45, 45), ex('Side plank, each side', 2, 0, 30, 30), ex('Dead bug', 3, 10, 45),
      ex('Hanging knee raise', 3, 10, 60), ex('Single-leg glute bridge', 3, 12, 45)];
    if (w.ph === 'Specific') {
      if (day !== 'Tue') return null;
      return { kind: 'strength', name: name + 'Core maintenance', mins: 20, items: core,
        why: 'Specific period: muscular endurance moves onto the hill (Thursday). Keep core strength ticking over.' };
    }
    if (w.rec) {
      if (day !== 'Thu') return null;
      return { kind: 'strength', name: name + 'Core (light)', mins: 15, items: core.slice(0, 3),
        why: 'Recovery week: light core only.' };
    }
    if (day === 'Thu') return { kind: 'strength', name: name + 'Core routine', mins: 20, items: core,
      why: 'Core strength in the base period: it lets your legs carry load on technical terrain.' };
    if (w.i < 6) return { kind: 'strength', name: name + 'General strength', mins: 35,
      items: [ex('Goblet squat', 3, 12, 60), ex('Box step-up (40 cm), each leg', 3, 10, 60),
        ex('Single-leg Romanian deadlift, each leg', 3, 10, 60), ex('Push-up', 3, 12, 60),
        ex('Pull-up or lat pulldown', 3, 8, 60), ex('Calf raise, slow', 3, 15, 45)],
      why: 'Transition / early base: general strength before muscular endurance (the book\'s foundation phase).' };
    const rounds = w.i < 10 ? 2 : w.i < 14 ? 3 : 4;
    const pack = w.i < 10 ? '10% bodyweight (~9 kg)' : w.i < 14 ? '15% bodyweight (~14 kg)' : '20% bodyweight (~18 kg)';
    return { kind: 'strength', name: name + `ME gym circuit ×${rounds}`, mins: 15 + rounds * 10,
      items: [ex(`Weighted box step-up 40 cm, ${pack}, each leg`, rounds, 30, 0),
        ex('Split jump squat', rounds, 20, 0), ex(`Walking lunge with pack, each leg`, rounds, 20, 0),
        ex('Box jump', rounds, 10, 120)],
      why: `Muscular endurance (ME) gym circuit, ${rounds} rounds with no rest inside a round and 2′ between rounds. Pack: ${pack}. Legs should burn, but breathing stays moderate.` };
  }

  // ---------- run sessions ----------
  function sessions(i, S, adj) {
    adj = adj || {};
    const w = WEEKS[i], z = zones(S), gym = w.mode === 'gym';
    const f = adj.f || 1;
    const tot = w.h * 60 * f;
    const longShare = w.ph === 'Specific' ? 0.46 : 0.40;
    let sat = r5(tot * longShare), tue = r5(tot * 0.22), thu = r5(tot * 0.24);
    let sun = Math.max(w.ph === 'Specific' ? 30 : 20, r5(tot - sat - tue - thu));
    if ([23, 24].includes(i)) { sat = r5(tot * 0.40); sun = r5(tot * 0.18); } // back-to-back weekends
    const vSat = Math.round(w.vert * 0.45 / 50) * 50, vThu = Math.round(w.vert * 0.3 / 50) * 50,
      vSun = Math.round(w.vert * 0.25 / 50) * 50;
    const N = d => `${PREFIX}${w.n} · ${d} · `;
    const hr = a => `${a[0]}–${a[1]} bpm`;
    const out = [];

    // TUESDAY: aerobic + neuromuscular (hill sprints / strides)
    if (w.ph === 'Race') {
      out.push({ day: 'Tue', dow: 1, kind: 'run', name: N('Tue') + 'Shake-out + strides', why: 'Race week: stay sharp, add nothing.',
        steps: [st('wu', 10, 'Easy'), st('main', 17, 'Z2', z.z2), rep(4, [st('main', 1 / 3, 'Stride 20″, relaxed fast'), st('rec', 1.67, 'Walk / jog')]), st('cd', 5, 'Easy')] });
    } else if (w.ph === 'Taper') {
      out.push({ day: 'Tue', dow: 1, kind: 'run', name: N('Tue') + 'Aerobic + strides', why: 'Taper: volume down, a little speed kept.',
        steps: [st('wu', 10, 'Easy'), st('main', 25, 'Z2, rolling', z.z2), rep(6, [st('main', 1 / 3, 'Stride 20″'), st('rec', 1.67, 'Walk / jog')]), st('cd', 0, '')].filter(s => s.rep || s.s > 0) });
    } else if (w.ph === 'Specific') {
      const main = Math.max(15, tue - 10 - 5 - 12);
      out.push({ day: 'Tue', dow: 1, kind: 'run', name: N('Tue') + 'Hilly Z2 + downhill strides',
        why: 'Keep the aerobic base growing. Strides on a gentle downhill train quick, light feet for the descents (the race descends ~2,300 m too).',
        steps: [st('wu', 10, 'Easy'), st('main', main, 'Z2 on rolling trail', z.z2), rep(6, [st('main', 1 / 3, 'Downhill stride 20″, quick feet'), st('rec', 1.67, 'Walk back up')]), st('cd', 5, 'Easy')] });
    } else {
      const sp = i < 1 || w.rec ? 0 : i < 6 ? 6 : i < 10 ? 8 : 10;
      const spMin = sp * (10 + 150) / 60;
      const main = Math.max(15, tue - 15 - spMin);
      const where = gym ? 'treadmill 12% incline, straddle the belt to rest' : 'steep hill (Pöstlingberg), walk down';
      const steps = [st('wu', 10, gym ? 'Easy, 1%' : 'Easy'), st('main', main, gym ? 'Z2, 1% incline' : 'Z2', z.z2)];
      if (sp) steps.push(rep(sp, [st('main', 1 / 6, `Hill sprint 10″, near max (${where})`), st('rec', 2.5, 'Full recovery, walk or stand')]));
      steps.push(st('cd', 5, 'Easy'));
      out.push({ day: 'Tue', dow: 1, kind: 'run',
        name: N('Tue') + (i === 0 ? 'Easy return run' : sp ? `Aerobic + ${sp} hill sprints` : 'Easy aerobic'),
        why: sp ? 'Z2 builds aerobic capacity. Hill sprints (8–10″, full rest) recruit and strengthen muscle fibres without adding fatigue. The book uses them from the start of base.'
          : i === 0 ? 'Week 1 back after a 4-week break: easy running only.' : 'Recovery week: easy aerobic only.',
        steps });
    }

    // THURSDAY: tests / incline aerobic / Z3 / specific (ME + Z4)
    const testAeT = [1, 9, 13].includes(i), testLT = [5, 17].includes(i);
    if (w.ph === 'Race') {
      out.push({ day: 'Thu', dow: 3, kind: 'run', name: N('Thu') + 'Openers', why: 'Two days out: a few pickups to feel ready.',
        steps: [st('wu', 10, 'Easy'), st('main', 8, 'Z1', z.z1), rep(3, [st('main', 1, 'Pickup, Z3 feel'), st('rec', 2, 'Easy')]), st('cd', 3, 'Easy')] });
    } else if (w.ph === 'Taper') {
      out.push({ day: 'Thu', dow: 3, kind: 'run', name: N('Thu') + '3×5′ Z3 openers', why: 'Taper: short tempo to stay sharp.',
        steps: [st('wu', 12, 'Easy'), rep(3, [st('main', 5, 'Z3, uphill if possible', z.z3), st('rec', 3, 'Easy jog')]), st('cd', 4, 'Easy')] });
    } else if (testAeT) {
      out.push({ day: 'Thu', dow: 3, kind: 'run', test: 'aet', name: N('Thu') + 'AeT drift test',
        why: 'Uphill Athlete heart-rate drift test. Set the treadmill speed (1%) so HR sits near your AeT estimate after the warm-up, then DO NOT change speed or incline for 60′. Compare pace:HR in the first vs second 30′. Drift under 3.5% means AeT is higher than this HR. 3.5–5% means this HR is your AeT. Over 5% means AeT is lower. Enter the result in Zones.',
        steps: [st('wu', 15, 'Easy, build to target HR'), st('main', 60, `Constant speed, start HR ≈ ${z.aet}`), st('cd', 5, 'Easy')] });
    } else if (testLT) {
      out.push({ day: 'Thu', dow: 3, kind: 'run', test: 'lt', name: N('Thu') + 'LT test: 30′ time trial',
        why: 'A 30′ solo time trial at the hardest even effort you can hold (treadmill 1%). The average HR of the last 20′ is your lactate threshold (LT). Enter it in Zones: it sets the Z3/Z4 targets and tells us whether the AeT–LT gap allows intensity yet.',
        steps: [st('wu', 15, 'Easy + 3 short pickups'), st('main', 30, 'All-out but even 30′. Lap at 10′'), st('cd', 10, 'Easy')] });
    } else if (w.ph === 'Specific' && !w.rec) {
      const k = [18, 20, 22, 24, 26].indexOf(i);
      if (k >= 0) {
        const plan = [[4, 5], [5, 5], [4, 8], [5, 8], [3, 8]][k];
        out.push({ day: 'Thu', dow: 3, kind: 'run', name: N('Thu') + `Uphill Z4: ${plan[0]}×${plan[1]}′`,
          why: `Specific period: threshold intervals uphill raise your sustainable climbing speed. Target ${hr(z.z4)}${z.ltKnown ? '' : ' (from your LT estimate, so do the LT test)'}. Jog or walk down to recover.`,
          steps: [st('wu', 15, 'Easy, include 3 pickups'), rep(plan[0], [st('main', plan[1], 'Uphill, Z4 at threshold', z.z4), st('rec', plan[1] * 0.6, 'Easy down')]), st('cd', 10, 'Easy')] });
      } else {
        const rr = { 19: [3, 10], 23: [4, 12] }[i] || [4, 15];
        out.push({ day: 'Thu', dow: 3, kind: 'run', name: N('Thu') + `Uphill ME: ${rr[0]}×${rr[1]}′ with pack`,
          why: 'Muscular endurance on the mountain (the book\'s key specific workout). Pack of 10–15 kg (water bottles you can dump at the top), steepest trail or stairs, slow strong steps. Your legs, not your lungs, limit the effort (HR usually in Z3). Walk down unloaded.',
          steps: [st('wu', 15, 'Easy uphill'), rep(rr[0], [st('main', rr[1], 'Weighted uphill hike, legs-limited'), st('rec', rr[1] * 0.7, 'Descend, pack lightened')]), st('cd', 10, 'Easy')] });
      }
    } else {
      const z3ok = i >= 14 && i <= 16 && z.ltKnown && z.gap <= 0.10;
      const steps = [st('wu', 10, gym ? 'Easy, 1%' : 'Easy')];
      let why = gym
        ? `Climbing in the gym: alternate 5′ jog at 4–6% with 5′ power hike at 12–15%, holding Z2 (${hr(z.z2)}). Goal ≈ ${vThu} m of climbing.`
        : `Hilly Z2: repeats of Pöstlingberg or Mühlviertel trails, hiking anything steep to stay in Z2. Goal ≈ ${vThu} m of climbing.`;
      if (z3ok) {
        const zz = { 14: [2, 10], 15: [3, 10], 16: [3, 12] }[i];
        steps.push(rep(zz[0], [st('main', zz[1], 'Uphill tempo, Z3', z.z3), st('rec', 3, 'Easy', null)]));
        why += ` Your AeT–LT gap is ≤10%, so Z3 tempo is added (${zz[0]}×${zz[1]}′).`;
      } else if (i >= 14 && i <= 16) {
        why += z.ltKnown ? ` Z3 held back: your AeT–LT gap is ${Math.round(z.gap * 100)}% (over 10% = aerobic deficiency, so keep building Z2).` : ' Z3 held back until there is an LT test result.';
      }
      const used = runMins(steps) + 5;
      steps.splice(1, 0, st('main', Math.max(15, thu - used), gym ? 'Z2, alternating incline jog / hike' : 'Z2 hilly', z.z2));
      steps.push(st('cd', 5, 'Easy'));
      out.push({ day: 'Thu', dow: 3, kind: 'run', name: N('Thu') + (gym ? 'Incline aerobic' : 'Hilly aerobic') + (z3ok ? ' + Z3' : ''), why, steps });
    }

    // SATURDAY: long day
    if (w.ph === 'Race') {
      out.push({ day: 'Sat', dow: 5, kind: 'race', name: 'RACE: Stubai Classic, 31 km / +2,300 m', why: 'Start 08:30 in Neustift. Start easy: the first climb decides your day. Eat 60 g carbs/h and drink to thirst.', steps: [] });
    } else {
      if (testAeT || testLT) sat = Math.max(45, sat - Math.max(0, (testAeT ? 80 : 55) - thu)); // keep test weeks on budget
      const main = Math.max(20, sat - 15);
      const steps = [st('wu', 10, 'Easy'), st('main', main, gym ? 'Z1–Z2, rolling incline' : 'Z1–Z2 trail, hike the steep bits', z.long), st('cd', 5, 'Easy')];
      const why = gym
        ? `Long aerobic: change incline every 10′ (2% → 5% → 10–12% power hike → back), all under AeT. Goal ≈ ${vSat} m. If your gym limits treadmill time, split it with an incline walker or stair machine.`
        : w.ph === 'Specific'
          ? `Long mountain day, ≈ ${vSat} m of climbing. Use poles if you'll race with them, practise race food (60 g carbs/h) and run the descents with control. Stay under AeT on the climbs.`
          : `Long trail day, ≈ ${vSat} m of climbing, all under AeT. Hike the steep bits.`;
      out.push({ day: 'Sat', dow: 5, kind: 'run', name: N('Sat') + (gym ? `Long incline run ${main + 15}′` : `Long trail ${main + 15}′`), why, steps });
    }

    // SUNDAY: recovery / vertical / back-to-back
    if (w.ph !== 'Race') {
      const b2b = [23, 24].includes(i);
      out.push({ day: 'Sun', dow: 6, kind: 'run',
        name: N('Sun') + (b2b ? 'Back-to-back Z2' : gym ? 'Incline hike Z1' : 'Recovery hike/run'),
        why: b2b ? 'Back-to-back day on tired legs: the book\'s way to simulate race fatigue without one huge run.'
          : gym ? `Treadmill power hike at 10–15% incline, ~5 km/h, HR in Z1 (${hr(z.z1)}). Cheap vertical: ≈ ${vSun} m.`
            : `Easy hike or jog on hills, HR in Z1, ≈ ${vSun} m.`,
        steps: [st('main', sun, b2b ? 'Z2 trail' : gym ? 'Incline hike 10–15%' : 'Z1', b2b ? z.z2 : z.z1)] });
    }

    // races booked in Garmin inside this week (other than the goal race)
    (adj.races || []).forEach(r => {
      const dow = Math.round((parse(r.date) - parse(weekStart(i))) / 864e5);
      for (let k = out.length - 1; k >= 0; k--) {
        const s = out[k];
        if (s.dow === dow || s.dow === dow + 1) out.splice(k, 1);
        else if (s.dow === dow - 1 && s.kind === 'run') out[k] = { day: s.day, dow: s.dow, kind: 'run', name: N(s.day) + 'Pre-race shake-out', why: `Day before ${r.name}.`, steps: [st('main', 25, 'Z1, 3 strides at the end', z.z1)] };
      }
      out.push({ day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][dow], dow, kind: 'race', name: 'RACE: ' + r.name, why: 'Booked in Garmin. It replaces that day\'s session, and the next day is rest.', steps: [] });
    });

    // strength on Tue/Thu
    for (const d of ['Tue', 'Thu']) {
      const s = strength(w, d);
      if (s && out.some(o => o.day === d && o.kind === 'run')) out.push(Object.assign({ day: d, dow: d === 'Tue' ? 1 : 3 }, s));
    }
    out.sort((a, b) => a.dow - b.dow || (a.kind === 'strength') - (b.kind === 'strength'));
    out.forEach(s => { s.date = addDays(weekStart(i), s.dow); if (s.kind === 'run') s.mins = Math.round(runMins(s.steps)); });
    return out;
  }

  // ---------- adaptation from last week's Garmin log ----------
  const AEROBIC = /run|trail|treadmill|hik|walk|mountaineer|ski/i;
  function adapt(i, S, acts) {
    const notes = []; let f = 1;
    const w = WEEKS[i];
    if (i === 0) return { f, notes: ['Week 1 is built as a gentle return after the break, so last week\'s log is not used.'], ratio: null };
    const prevPlan = sessions(i - 1, S).filter(s => s.kind === 'run').reduce((a, s) => a + s.mins, 0);
    const aer = (acts || []).filter(a => AEROBIC.test(a.type || ''));
    const done = aer.reduce((a, x) => a + (x.duration_seconds || 0) / 60, 0);
    const ratio = prevPlan ? done / prevPlan : 1;
    notes.push(`Last week: ${Math.round(done)}′ of aerobic training logged out of ${prevPlan}′ planned (${Math.round(ratio * 100)}%), across ${aer.length} sessions.`);
    if (!w.rec && w.ph !== 'Taper' && w.ph !== 'Race') {
      if (ratio < 0.5) { f = 0.75; notes.push('Under 50% done: this week is cut to 75% so you rebuild safely (never jump back to full load).'); }
      else if (ratio < 0.85) { f = 0.9; notes.push('50–85% done: this week is held at 90% so you consolidate before progressing.'); }
      else notes.push('85% or more done: progressing as planned (+≤10%/week).');
    } else notes.push(w.rec ? 'Recovery week: volume stays low, as planned.' : 'Taper / race week: fixed volume.');
    const easyHot = aer.filter(a => a.avg_hr_bpm && a.duration_seconds > 1500 && a.avg_hr_bpm > S.aet + 4 && !/progress|interval|tempo|test|threshold|sprint|race/i.test(a.name || ''));
    if (easyHot.length) notes.push(`${easyHot.length} easy session(s) averaged above AeT+4 (${S.aet + 4} bpm). Slow down or hike: easy days above AeT are the most common way base training goes wrong.`);
    return { f, notes, ratio };
  }

  // ---------- Garmin workout JSON ----------
  const STEP = { wu: [1, 'warmup'], cd: [2, 'cooldown'], main: [3, 'interval'], rec: [4, 'recovery'], rest: [5, 'rest'] };
  function toGarmin(s) {
    const sport = s.kind === 'strength' ? { sportTypeId: 5, sportTypeKey: 'strength_training' } : { sportTypeId: 1, sportTypeKey: 'running' };
    let order = 0;
    const noT = { workoutTargetTypeId: 1, workoutTargetTypeKey: 'no.target' };
    const exec = (type, cond, val, d, hr) => {
      const o = { type: 'ExecutableStepDTO', stepOrder: ++order, stepType: { stepTypeId: STEP[type][0], stepTypeKey: STEP[type][1] },
        endCondition: cond === 'reps' ? { conditionTypeId: 10, conditionTypeKey: 'reps' } : { conditionTypeId: 2, conditionTypeKey: 'time' },
        endConditionValue: val, targetType: noT };
      if (d) o.description = d.slice(0, 500);
      if (hr) { o.targetType = { workoutTargetTypeId: 4, workoutTargetTypeKey: 'heart.rate.zone' }; o.targetValueOne = hr[0]; o.targetValueTwo = hr[1]; }
      return o;
    };
    const group = (n, build) => {
      const g = { type: 'RepeatGroupDTO', stepOrder: ++order, stepType: { stepTypeId: 6, stepTypeKey: 'repeat' }, numberOfIterations: n,
        endCondition: { conditionTypeId: 7, conditionTypeKey: 'iterations' }, endConditionValue: n, workoutSteps: [] };
      g.workoutSteps = build(); return g;
    };
    const conv = list => list.filter(x => x.rep || x.s > 0).map(x => x.rep ? group(x.rep, () => conv(x.steps)) : exec(x.t, 'time', x.s, x.d, x.hr));
    let steps;
    if (s.kind === 'strength') {
      steps = s.items.map(it => {
        const work = () => it.reps ? exec('main', 'reps', it.reps, it.d) : exec('main', 'time', it.secs, it.d);
        if (it.sets > 1) return group(it.sets, () => { const a = [work()]; if (it.rest) a.push(exec('rest', 'time', it.rest)); return a; });
        return work();
      });
    } else steps = conv(s.steps);
    return { workoutName: s.name.slice(0, 250), description: (s.why || '').slice(0, 1000), sportType: sport,
      workoutSegments: [{ segmentOrder: 1, sportType: sport, workoutSteps: steps }] };
  }

  root.Coach = { RACE, START, PREFIX, DEFAULTS, WEEKS, zones, sessions, adapt, toGarmin, weekStart, weekIndexFor, addDays, ymd, parse };
  if (typeof module !== 'undefined') module.exports = root.Coach;
})(typeof globalThis !== 'undefined' ? globalThis : this);
