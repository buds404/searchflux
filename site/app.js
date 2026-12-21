{
  // ---- Sample data (fictional brands and sites) ----------------------------
  const ME = 'Ledgerly';
  const BRANDS = ['Ledgerly', 'Tallybook', 'Booksmith', 'Countwise'];
  const ENGINES = ['ChatGPT', 'Perplexity', 'Gemini', 'AI Overviews'];
  const RUNS = 5;
  const PROMPTS = [
    'best accounting app for freelancers',
    'Tallybook alternatives',
    'easiest bookkeeping for a small shop',
  ];
  const BLURB = {
    Ledgerly: 'keeps expense tracking simple and exports tax-ready reports',
    Tallybook: 'is a common pick for invoicing and client payments',
    Booksmith: 'suits people who already work with an accountant',
    Countwise: 'has a free tier that covers basic bookkeeping',
  };
  const SITES = [
    'tallyguide.example',
    'freelanceledger.example',
    'smallbiz-tools.example',
    'bookkeeping-compare.example',
    'forum.pesoworks.example',
    'appdigest.example',
  ];

  // Deterministic generator, so every visitor sees the same sample.
  let seed = 24;
  const rnd = () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Chance each brand is named, per engine.
  const ODDS = {
    ChatGPT:        { Ledgerly: .55, Tallybook: .62, Booksmith: .40, Countwise: .28 },
    Perplexity:     { Ledgerly: .50, Tallybook: .55, Booksmith: .45, Countwise: .30 },
    Gemini:         { Ledgerly: .38, Tallybook: .60, Booksmith: .35, Countwise: .26 },
    'AI Overviews': { Ledgerly: .32, Tallybook: .50, Booksmith: .38, Countwise: .30 },
  };
  // Sites that tend to mention Ledgerly when cited.
  const FRIENDLY = new Set(['freelanceledger.example', 'appdigest.example']);

  const hours = ['08:02', '08:14', '08:27', '08:39', '08:51'];
  const DATA = PROMPTS.map((prompt, pi) => ENGINES.map(engine => {
    const runs = [];
    for (let r = 0; r < RUNS; r++) {
      let named = BRANDS.filter(b => rnd() < ODDS[engine][b] + (pi === 1 && b === 'Tallybook' ? .3 : 0));
      if (!named.length) named = ['Tallybook'];
      for (let i = named.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [named[i], named[j]] = [named[j], named[i]]; }
      const cites = [];
      while (cites.length < 2) {
        const s = SITES[Math.floor(rnd() * SITES.length)];
        if (!cites.includes(s)) cites.push(s);
      }
      // Keep friendly sites consistent with whether Ledgerly appears.
      if (named.includes(ME) && !cites.some(c => FRIENDLY.has(c))) cites[1] = rnd() < .5 ? 'freelanceledger.example' : 'appdigest.example';
      if (!named.includes(ME)) for (let i = 0; i < cites.length; i++) if (FRIENDLY.has(cites[i])) cites[i] = ['tallyguide.example', 'bookkeeping-compare.example', 'smallbiz-tools.example'].find(x => !cites.includes(x));
      runs.push({ prompt, engine, run: r + 1, named, cites, time: `Dec 21, ${hours[r]}` });
    }
    return runs;
  }));

  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Radiogroup of chips with arrow-key support
  function radios(el, items, cls, onPick, start = 0, render = x => esc(x)) {
    el.innerHTML = items.map((x, i) => `<button type="button" role="radio" class="${cls}" aria-checked="${i === start}" tabindex="${i === start ? 0 : -1}" data-i="${i}">${render(x, i)}</button>`).join('');
    const btns = [...el.children];
    const pick = (i, focus) => {
      btns.forEach((b, j) => { b.setAttribute('aria-checked', j === i); b.tabIndex = j === i ? 0 : -1; });
      if (focus) btns[i].focus();
      onPick(i);
    };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => pick(i));
      b.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); pick((i + d + btns.length) % btns.length, true); }
      });
    });
  }

  // ---- 1. Sampler ----------------------------------------------------------
  let P = 0, shown = RUNS, sel = { e: 0, r: 0 }, timer = null, fresh = -1, shownRate = 0, rateRaf = 0;
  const grid = $('grid'), seek = $('seek');

  function drawGrid() {
    let html = '<span></span>' + Array.from({ length: RUNS }, (_, r) => `<span class="run-h" aria-hidden="true">Run ${r + 1}</span>`).join('');
    DATA[P].forEach((runs, e) => {
      html += `<span class="eng">${esc(ENGINES[e])}</span>`;
      runs.forEach((x, r) => {
        const hit = x.named.includes(ME);
        html += `<button type="button" class="cell${hit ? ' hit' : ''}${r >= shown ? ' off' : ''}${r === fresh ? ` fresh e${e}` : ''}" data-e="${e}" data-r="${r}" aria-pressed="${sel.e === e && sel.r === r}" aria-label="${esc(ENGINES[e])}, run ${r + 1}: ${hit ? 'names' : 'does not name'} ${ME}"></button>`;
      });
    });
    grid.innerHTML = html;
    rate();
  }
  grid.addEventListener('click', e => {
    const c = e.target.closest('.cell'); if (!c) return;
    sel = { e: +c.dataset.e, r: +c.dataset.r };
    if (sel.r >= shown) { shown = sel.r + 1; seek.value = shown; }
    fresh = -1; drawGrid(); answer();
    grid.querySelector(`[data-e="${sel.e}"][data-r="${sel.r}"]`).focus();
  });
  grid.addEventListener('keydown', e => {
    const d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
    const c = e.target.closest('.cell'); if (!d || !c) return;
    e.preventDefault();
    const ne = Math.min(ENGINES.length - 1, Math.max(0, +c.dataset.e + d[0]));
    const nr = Math.min(RUNS - 1, Math.max(0, +c.dataset.r + d[1]));
    grid.querySelector(`[data-e="${ne}"][data-r="${nr}"]`).click();
  });

  function rate() {
    let hit = 0, all = 0;
    DATA[P].forEach(runs => runs.slice(0, shown).forEach(x => { all++; if (x.named.includes(ME)) hit++; }));
    const target = all ? Math.round(hit / all * 100) : 0;
    $('rate-note').textContent = `${hit} of ${all} sample answers name ${ME}`;
    // Count the percentage toward its new value.
    cancelAnimationFrame(rateRaf);
    const from = shownRate, t0 = performance.now(), dur = reduce ? 0 : 420;
    const step = now => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      shownRate = Math.round(from + (target - from) * (1 - (1 - k) ** 3));
      $('rate').textContent = shownRate;
      if (k < 1) rateRaf = requestAnimationFrame(step);
    };
    rateRaf = requestAnimationFrame(step);
  }

  function answer() {
    const x = DATA[P][sel.e][sel.r];
    const parts = x.named.map((b, i) => `<mark${b === ME ? ' class="me"' : ''}>${esc(b)}</mark> ${esc(BLURB[b])}`);
    const txt = parts.length === 1 ? `${parts[0]}.` : `${parts.slice(0, -1).join('; ')}; and ${parts[parts.length - 1]}.`;
    const lead = x.named.includes(ME) ? '' : ` · <span class="miss">${ME} not named</span>`;
    $('answer').innerHTML = `<div class="meta">${esc(x.engine)} · run ${x.run} of ${RUNS} · ${esc(x.time)}${lead}</div>
      <p class="txt">${txt}</p>
      <div class="cites">Cited: ${x.cites.map(esc).join(', ')}</div>`;
  }

  radios($('prompts'), PROMPTS, 'chip', i => { P = i; stop(); fresh = -1; shown = RUNS; seek.value = RUNS; drawGrid(); answer(); toss(); sources(); bars(); }, 0, x => `“${esc(x)}”`);
  seek.addEventListener('input', () => { stop(); fresh = -1; shown = +seek.value; if (sel.r >= shown) sel.r = shown - 1; drawGrid(); answer(); });

  function stop() { clearInterval(timer); timer = null; }
  // Reveal the runs one at a time, as if the answers were coming in.
  function play() {
    stop();
    if (reduce) { shown = RUNS; seek.value = RUNS; fresh = -1; drawGrid(); answer(); return; }
    shown = 1; seek.value = 1; sel.r = 0; fresh = 0; drawGrid(); answer();
    timer = setInterval(() => {
      if (shown >= RUNS) { fresh = -1; return stop(); }
      shown++; fresh = shown - 1; seek.value = shown; sel.r = shown - 1; drawGrid(); answer();
    }, 700);
  }
  $('play').addEventListener('click', play);

  // ---- 2. Coin toss (ChatGPT, current prompt) ------------------------------
  function toss() {
    $('toss').innerHTML = DATA[P][0].map(x => {
      const hit = x.named.includes(ME);
      return `<li class="${hit ? 'hit' : ''}"><span class="n">Run ${x.run}</span><span class="r">${hit ? 'Named' : 'Not named'}</span><span class="l">${x.named.map(esc).join(', ')}</span></li>`;
    }).join('');
  }

  // ---- 4. Engine filter bars (all prompts) ----------------------------------
  let E = -1, barsSeen = false;
  function fillBars() {
    const fills = document.querySelectorAll('#bars .fl');
    void $('bars').offsetWidth; // start from zero so the change animates
    fills.forEach(f => { f.style.width = f.dataset.w + '%'; });
  }
  if ('IntersectionObserver' in window) {
    const barsIo = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { barsSeen = true; fillBars(); barsIo.disconnect(); }
    }, { threshold: .35 });
    barsIo.observe($('bars'));
  } else barsSeen = true;
  function bars() {
    const pool = DATA.flatMap(p => p.filter((_, e) => E < 0 || e === E).flat());
    const rows = BRANDS.map(b => ({ b, v: Math.round(pool.filter(x => x.named.includes(b)).length / pool.length * 100) }))
      .sort((a, c) => c.v - a.v);
    $('bars').innerHTML = rows.map(r => `<div class="bar-row${r.b === ME ? ' me' : ''}"><span class="nm">${esc(r.b)}</span><span class="tr"><span class="fl" data-w="${r.v}"></span></span><span class="vl">${r.v}%</span></div>`).join('');
    if (barsSeen) fillBars();
    $('bars-note').textContent = `Share of ${pool.length} sampled answers naming each brand, ${E < 0 ? 'all engines' : ENGINES[E]}, ${PROMPTS.length} prompts × ${RUNS} runs. Sample data.`;
  }
  radios($('engine-filter'), ['All engines', ...ENGINES], 'chip', i => { E = i - 1; bars(); });

  // ---- 5. Citation table (current prompt) ----------------------------------
  function sources() {
    const all = DATA[P].flat();
    const m = new Map();
    all.forEach(x => x.cites.forEach(s => {
      const o = m.get(s) || { s, n: 0, me: 0 };
      o.n++; if (x.named.includes(ME)) o.me++;
      m.set(s, o);
    }));
    const rows = [...m.values()].sort((a, b) => b.n - a.n);
    const max = rows[0]?.n || 1;
    $('src-rows').innerHTML = rows.map(o => {
      const out = o.n >= 3 && o.me / o.n < .25;
      return `<tr class="${out ? 'out' : ''}"><td>${esc(o.s)}</td><td class="num"><span class="mini"><i data-w="${Math.round(o.n / max * 100)}"></i></span>${o.n} of ${all.length}</td><td>${out ? `Rarely, ${o.me} of ${o.n}. Pitch them` : `In ${o.me} of ${o.n}`}</td></tr>`;
    }).join('');
    document.querySelectorAll('#src-rows .mini i').forEach(i => { i.style.width = i.dataset.w + '%'; });
  }

  // ---- 7. Autopilot levels --------------------------------------------------
  const LEVELS = [
    { name: 'Suggest', desc: 'You get the finding and the reasoning. You write the fix.' },
    { name: 'Draft', desc: 'SearchFlux writes the fix. Nothing changes until you approve it.' },
    { name: 'Publish safe fixes', desc: 'Low-risk changes such as schema go live on their own and can be undone. Phase 2.' },
  ];
  const FAQ_Q = 'Is Ledgerly good for freelancers?';
  const FAQ_A = 'Yes. Ledgerly is built for freelancers and sole proprietors: it tracks expenses, sends invoices and exports tax-ready reports. Pro is ₱299 a month.';
  function fix(i) {
    const why = '<p class="fc-why">Tallybook shows up in most answers to “best accounting app for freelancers”. Your pricing page never says who Ledgerly is for, so engines have nothing to quote.</p>';
    const draft = `<div class="draft"><span class="q">${esc(FAQ_Q)}</span><span class="a">${esc(FAQ_A)}</span><pre>{ "@type": "FAQPage", "mainEntity": [{ "@type": "Question",
  "name": "${esc(FAQ_Q)}" }] }</pre></div>`;
    const states = [
      { st: 'Suggestion', body: why + '<p class="fc-why"><strong>Suggested fix:</strong> add a short FAQ to /pricing that names the audience, and mark it up as FAQPage schema.</p>', act: '<button class="ghost" type="button" data-a="done">Mark as done</button>' },
      { st: 'Draft ready, waiting for you', body: why + draft, act: '<button class="btn" type="button" data-a="ok">Approve draft</button><button class="ghost" type="button" data-a="edit">Edit</button>' },
      { st: 'Published to /pricing', live: true, body: why + draft, act: '<button class="ghost" type="button" data-a="undo">Undo</button>' },
    ][i];
    $('fix-card').innerHTML = `<div class="fc-top"><h3>Answer “best accounting app for freelancers”</h3><span class="fc-state${states.live ? ' live' : ''}">${esc(states.st)}</span></div>${states.body}<div class="fc-actions">${states.act}</div><p class="fc-msg" id="fc-msg"></p><p class="note flush">Example fix for the sample brand.</p>`;
  }
  $('fix-card').addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    $('fc-msg').textContent = {
      done: 'Marked done. The next re-run will show whether it moved your mention rate.',
      ok: 'Approved. In the product this goes to your CMS or your developer.',
      edit: 'In the product you edit the draft right here before approving it.',
      undo: 'Reverted. The page is back to how it was before the fix.',
    }[a];
  });
  radios($('levels'), LEVELS, 'level', fix, 1, x => `<b>${esc(x.name)}</b><span>${esc(x.desc)}</span>`);

  // ---- 8. Stored record -----------------------------------------------------
  {
    const x = DATA[0].flat().find(r => r.named.includes(ME) && r.named.length > 1) || DATA[0][0][0];
    const k = s => `<span class="k">${s}</span>`, s = v => `<span class="s">${esc(JSON.stringify(v))}</span>`;
    $('rec').innerHTML = `{
  ${k('"prompt"')}:    ${s(x.prompt)},
  ${k('"engine"')}:    ${s(x.engine)},
  ${k('"run"')}:       <span class="s">${x.run}</span> <span class="k">/* of ${RUNS} */</span>,
  ${k('"asked_at"')}:  ${s('2026-12-21T08:27:41+08:00')},
  ${k('"named"')}:     [${x.named.map(b => b === ME ? `<span class="h">${esc(JSON.stringify(b))}</span>` : s(b)).join(', ')}],
  ${k('"citations"')}: [${x.cites.map(s).join(', ')}],
  ${k('"answer"')}:    <span class="s">"…full text stored…"</span>
}`;
  }

  // ---- 3. How it works: a lime line travels to each step, then fills its diamond ----
  {
    const flow = document.querySelector('.flow');
    const steps = flow ? [...flow.children] : [];
    if (steps.length && !reduce && 'IntersectionObserver' in window) {
      const bar = document.createElement('span');
      bar.className = 'flow-bar';
      bar.setAttribute('aria-hidden', 'true');
      flow.appendChild(bar);
      let i = -1, t = null, fillT = null;
      const across = () => getComputedStyle(flow).gridTemplateColumns.split(' ').length > 1;
      const reach = n => across() ? steps[n].offsetLeft + 5 : steps[n].offsetTop;
      const setBar = (px, animate) => {
        bar.classList.toggle('still', !animate);
        bar.style.transform = across() ? `scaleX(${px / flow.clientWidth})` : `scaleY(${px / flow.clientHeight})`;
        bar.classList.toggle('down', !across());
      };
      const light = n => {
        steps.forEach(s => s.classList.remove('cur'));
        steps[n].classList.add('on', 'cur');
      };
      const tick = () => {
        clearTimeout(fillT);
        i = (i + 1) % steps.length;
        if (i === 0) {
          steps.forEach(s => s.classList.remove('on', 'cur'));
          setBar(reach(0), false);
          void bar.offsetWidth;
          light(0);
        } else {
          setBar(reach(i), true);
          fillT = setTimeout(() => light(i), 650);
        }
      };
      new IntersectionObserver(es => {
        const vis = es.some(e => e.isIntersecting);
        if (vis && !t) { flow.classList.add('cycling'); tick(); t = setInterval(tick, 1600); }
        if (!vis && t) { clearInterval(t); t = null; }
      }, { threshold: .3 }).observe(flow);
    }
  }

  toss(); bars(); sources(); fix(1);
  if (reduce) { drawGrid(); answer(); } else { shown = 0; seek.value = 1; drawGrid(); answer(); setTimeout(play, 500); }
}
