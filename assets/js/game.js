(function () {
  var root = document.getElementById('play'); if (!root) return;
  var $ = function (x) { return document.getElementById(x); }, E = Engine, mode = root.dataset.mode, board = $('board'), cells = [].slice.call(board.children), veil = $('veil'), tip = $('tip'), dlg = $('dlg'), side = $('side');
  var LV = mode === 'killer' ? ['', 'Easy', 'Hard', 'Evil'] : ['', 'Easy', 'Medium', 'Hard', 'Expert', 'Evil', 'Extreme', '17 Clue'], SLUG = LV.map(function (x) { return x.toLowerCase().replace(' ', '-'); }), MAX = 9999999;
  var mem = { get: function (k, d) { try { var v = JSON.parse(localStorage.getItem('evs-' + k)); return v === null ? d : v; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem('evs-' + k, JSON.stringify(v)); } catch (e) {} } };
  var opt = Object.assign({ check: true, clean: true, same: true, area: true, first: false }, mem.get('opt', {})), rec = mem.get('rec', {}), days = mem.get('days', {});
  var G = null, sel = -1, notes = false, lock = 0, paused = false, tick = 0, step = null, banks = {}, lastTip = '';
  function bank(l) { return banks[l] = banks[l] || BANK[l].match(/.{81}/g); }
  function fmt(s) { var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function com(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
  function key() { return mode === 'daily' ? 'day' : mode; }
  function esc(s) { return s; }

  /* ---------- starting a puzzle ---------- */
  function load(lv, no, day) {
    var v, sol, cages = null;
    if (mode === 'killer') { var k = E.killerNo(BANK.k[lv], no); cages = k.cages; sol = k.sol; v = new Array(81).fill(0); }
    else { v = E.numbered(bank(lv), no, day ? 31 : 0); sol = E.solve(v, 1).s; }
    G = { lv: lv, no: no, day: day || 0, v0: v, sol: sol, cages: cages, v: v.slice(), n: new Array(81).fill(0), undo: [], time: 0, mis: 0, hints: 0, cut: {}, auto: false, done: false, open: false }; begin();
  }
  function begin() { sel = -1; step = null; paused = false; notes = false; hideTip(); veil.hidden = true; drawCages(); if (mode !== 'solver') head(); draw(); save(); }
  function head() {
    root.querySelectorAll('[data-lv]').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.lv === G.lv); });
    var on = root.querySelector('.levels [aria-pressed="true"]'); if (on && on.parentNode.scrollWidth > on.parentNode.clientWidth) on.parentNode.scrollLeft = on.offsetLeft - 60;
    record(); if (mode === 'daily') calendar();
  }
  function rnd() { return 1 + Math.floor(Math.random() * MAX); }
  function today() { var d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function dayText(n, o) { return new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100).toLocaleDateString('en-US', o || { month: 'long', day: 'numeric', year: 'numeric' }); }
  function save() { if (mode === 'solver' || !G) return; var x = Object.assign({}, G); delete x.undo; delete x.sol; delete x.cages; delete x.v0; mem.set(key() + (G.day || ''), x); if (!G.day) mem.set(key() + '-last', 1); }
  function resume(k) { var x = mem.get(k, null); if (!x || !x.v || x.v.length !== 81) return false; try { load2(x); return true; } catch (e) { return false; } }
  function load2(x) { load(x.lv, x.no, x.day); Object.assign(G, x); if (G.done) { G.done = false; finish(true); } draw(); }

  /* ---------- drawing ---------- */
  function good(c) { return !G.sol || G.v[c] === G.sol[c]; }
  function clash(c) { return G.v[c] && E.P[c].some(function (p) { return G.v[p] === G.v[c]; }); }
  function draw() {
    var d = lock || (sel >= 0 ? G.v[sel] : 0), left = [0, 9, 9, 9, 9, 9, 9, 9, 9, 9], hot = {}, hc = {};
    if (step && step.show) { (step.c || []).forEach(function (c) { hc[c] = 'k1'; }); (step.t2 || []).forEach(function (c) { hc[c] = 'k2'; }); (step.h || []).forEach(function (h) { E.H[h].forEach(function (c) { hot[c] = 1; }); }); (step.out || []).forEach(function (e) { if (!hc[e[0]]) hc[e[0]] = 'k3'; }); }
    var S = step && step.show && step.show > 1 ? step.m : null, cg = {}; if (G.cages && sel >= 0) G.cages.forEach(function (g) { if (g.c.indexOf(sel) >= 0) g.c.forEach(function (c) { cg[c] = 1; }); });
    for (var c = 0; c < 81; c++) {
      var b = cells[c], v = G.v[c], k = [], n = S && !v && (hc[c]) ? S[c] : G.n[c]; if (v) left[v]--;
      if (G.v0[c]) k.push('g'); else if (v) k.push('u');
      if (c % 9 === 2 || c % 9 === 5) k.push('br'); if (Math.floor(c / 9) === 2 || Math.floor(c / 9) === 5) k.push('bb');
      if (!step) { if (c === sel) k.push('sel'); else if (opt.same && d && v === d) k.push('same'); else if (cg[c]) k.push('mate'); else if (opt.area && sel >= 0 && !lock && E.P[sel].indexOf(c) >= 0) k.push('area'); } else { if (hc[c]) k.push(hc[c]); else if (hot[c]) k.push('area'); if (step.put && step.show > 1 && step.put[0] === c) k.push('k4'); }
      if (v && !G.v0[c] && (opt.check && mode !== 'solver' ? !good(c) : clash(c))) k.push('bad'); if (mode === 'solver' && v && clash(c)) k.push('bad');
      b.className = k.join(' ');
      if (v) { if (b.textContent !== String(v) || b.firstElementChild) b.textContent = v; }
      else if (n) { var h = '<span>'; for (var q = 1; q < 10; q++) { var out = S && step.out && step.out.some(function (e) { return e[0] === c && e[1] === q; }), on = n >> q - 1 & 1; h += '<i' + (out ? ' class="x"' : on && (d === q && !step || S && (step.d === q || step.ds && step.ds.indexOf(q) >= 0) && hc[c] !== 'k3') ? ' class="o"' : '') + '>' + (on ? q : '') + '</i>'; } b.innerHTML = h + '</span>'; }
      else if (b.firstChild) b.textContent = '';
      b.setAttribute('aria-label', 'Row ' + (E.R(c) + 1) + ', column ' + (E.C(c) + 1) + (v ? ', ' + v + (G.v0[c] ? ', given' : '') : n ? ', notes ' + E.ds(n).join(' ') : ', empty')); b.tabIndex = c === (sel < 0 ? 0 : sel) ? 0 : -1;
    }
    $('pad').querySelectorAll('button').forEach(function (b) { var x = +b.dataset.d; b.lastChild.textContent = mode === 'solver' ? '' : left[x] > 0 ? left[x] : ''; b.classList.toggle('out', mode !== 'solver' && left[x] <= 0); b.classList.toggle('lock', lock === x); });
    if (mode !== 'solver') { $('sMis').textContent = G.mis; $('sHint').textContent = G.hints; $('sTime').textContent = fmt(G.time); $('bNotes').setAttribute('aria-pressed', notes); $('bNotes').querySelector('b').textContent = notes ? 'On' : 'Off'; }
    side.classList.toggle('noting', notes); $('bUndo').disabled = !G.undo.length; line(); path();
  }
  function line() {
    var t = ''; if (mode === 'solver') t = lastTip || 'Type the clues from your puzzle, then ask for the next step.';
    else { t = mode === 'daily' ? 'Daily Evil puzzle for <b>' + dayText(G.day) + '</b>' : '<b>' + LV[G.lv] + (mode === 'killer' ? ' Killer' : '') + ' puzzle ' + com(G.no) + '</b>'; if (mode === 'killer' && sel >= 0) { var g = G.cages.filter(function (g) { return g.c.indexOf(sel) >= 0; })[0]; if (g) { var S = { v: new Array(81).fill(0), m: new Array(81).fill(511) }, x = E.cageSets(S, g).sets; t = '<b>' + g.s + ' in ' + g.c.length + (g.c.length > 1 ? ' cells' : ' cell') + ':</b> ' + (x.length > 9 ? x.slice(0, 9).join(', ') + ' and ' + (x.length - 9) + ' more' : x.join(', ')); } } }
    if ($('line').innerHTML !== t) $('line').innerHTML = t;
  }
  var NS = 'http://www.w3.org/2000/svg', lay = null;
  function drawCages() {
    var o = board.querySelector('.cages'); if (o) o.remove(); cells.forEach(function (b) { b.removeAttribute('data-s'); }); if (!G.cages) return; var id = [], p = ''; G.cages.forEach(function (g, z) { g.c.forEach(function (c) { id[c] = z; }); cells[g.c[0]].dataset.s = g.s; });
    for (var c = 0; c < 81; c++) { var x = c % 9, y = Math.floor(c / 9), I = 6, sm = function (a, b) { return a >= 0 && a < 9 && b >= 0 && b < 9 && id[b * 9 + a] === id[c]; }, l = sm(x - 1, y), r = sm(x + 1, y), u = sm(x, y - 1), d = sm(x, y + 1), X = x * 100, Y = y * 100, x0 = l ? X : X + I, x1 = r ? X + 100 : X + 100 - I, y0 = u ? Y : Y + I, y1 = d ? Y + 100 : Y + 100 - I;
      if (!u) p += 'M' + x0 + ' ' + (Y + I) + 'H' + x1; if (!d) p += 'M' + x0 + ' ' + (Y + 100 - I) + 'H' + x1; if (!l) p += 'M' + (X + I) + ' ' + y0 + 'V' + y1; if (!r) p += 'M' + (X + 100 - I) + ' ' + y0 + 'V' + y1;
      [[l, u, -1, -1], [r, u, 1, -1], [l, d, -1, 1], [r, d, 1, 1]].forEach(function (k) { if (k[0] && k[1] && !sm(x + k[2], y + k[3])) { var cx = k[2] < 0 ? X : X + 100, cy = k[3] < 0 ? Y : Y + 100; p += 'M' + cx + ' ' + (cy - k[3] * I) + 'H' + (cx - k[2] * I) + 'V' + cy; } }); }
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 900 900'); s.setAttribute('class', 'cages'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<path d="' + p + '"/>'; board.appendChild(s);
  }
  function path() {
    if (lay) { lay.remove(); lay = null; } if (!step || step.show < 2 || !step.line || step.line.length < 2 || step.t === 'contra') return;
    lay = document.createElementNS(NS, 'svg'); lay.setAttribute('viewBox', '0 0 900 900'); lay.setAttribute('class', 'chain'); lay.setAttribute('aria-hidden', 'true'); lay.innerHTML = '<polyline points="' + step.line.map(function (c) { return E.C(c) * 100 + 50 + ',' + (E.R(c) * 100 + 50); }).join(' ') + '"/>'; board.appendChild(lay);
  }

  /* ---------- playing ---------- */
  function snap() { G.undo.push({ v: G.v.slice(), n: G.n.slice(), v0: mode === 'solver' ? G.v0.slice() : null }); if (G.undo.length > 300) G.undo.shift(); }
  function enter(c, d, asNote) {
    if (paused || G.done || c < 0) return; if (step) closeTip();
    if (mode === 'solver') { snap(); G.v[c] = G.v[c] === d ? 0 : d; G.v0[c] = G.v[c]; G.cut = {}; G.sol = null; lastTip = ''; draw(); return; }
    if (G.v0[c]) { nudge(c); return; }
    if (asNote) { if (G.v[c]) return; snap(); G.n[c] ^= E.bit(d); draw(); save(); return; }
    if (G.v[c] === d) { snap(); G.v[c] = 0; draw(); save(); return; } if (G.v[c] && opt.check && good(c)) { nudge(c); return; }
    snap(); set(c, d); if (!good(c)) { G.mis++; if (opt.check) pop(c, 'shake'); } else { pop(c, 'pop'); ring(c); } draw(); save(); check();
  }
  function set(c, d) { G.v[c] = d; G.n[c] = 0; if (opt.clean && good(c)) { E.P[c].forEach(function (p) { G.n[p] &= ~E.bit(d); }); if (G.cages) G.cages.forEach(function (g) { if (g.c.indexOf(c) >= 0) g.c.forEach(function (p) { G.n[p] &= ~E.bit(d); }); }); } }
  function pop(c, k, t) { cells[c].animate(k === 'shake' ? [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }] : k === 'pop' ? [{ fontSize: '80%' }, { fontSize: '' }] : [{ background: 'var(--sun)' }, { background: '' }], { duration: k === 'wave' ? 520 : 200, delay: t || 0, easing: 'ease-out' }); }
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  function nudge(c) { if (!calm.matches) pop(c, 'shake'); }
  function ring(c) { if (calm.matches) return; E.U[c].forEach(function (h) { if (E.H[h].every(function (x) { return G.v[x] && good(x); })) E.H[h].forEach(function (x, z) { pop(x, 'wave', z * 28); }); }); }
  function check() { if (G.v.indexOf(0) >= 0) return; var w = 0; for (var c = 0; c < 81; c++) if (!good(c)) w++; if (w) say('<h2>Not yet</h2><p>The board is full, but ' + w + (w > 1 ? ' digits are' : ' digit is') + ' wrong.</p>', [['Show me', function () { opt.check = true; mem.set('opt', opt); closeTip(); }], ['Close', closeTip, 1]]); else finish(); }
  function finish(old) {
    G.done = true; sel = -1; lock = 0; var k = mode + G.lv, clean = !G.hints, best = null;
    if (!old) { var r = rec[k] = rec[k] || { n: 0, sum: 0, best: 0 }; best = r.best; r.n++; if (G.hints < 4) { r.t = (r.t || 0) + 1; r.sum += G.time; if (!r.best || G.time < r.best) r.best = G.time; } mem.set('rec', rec); if (G.day) { days[G.day] = G.time || 1; mem.set('days', days); } head(); if (!calm.matches) cells.forEach(function (b, c) { pop(c, 'wave', (E.R(c) + E.C(c)) * 45); }); }
    draw(); save(); var g = E.grade(G.v0, G.cages), hard = Object.keys(g.used).sort(function (a, b) { return E.LEVEL[b] - E.LEVEL[a]; }).slice(0, 3).map(function (x) { return E.NAME[x]; });
    setTimeout(function () { if (!G.done) return; veil.className = 'veil win'; veil.innerHTML = '<h2>' + (old ? 'You solved this one' : clean && !G.mis ? 'Perfect solve' : 'Solved') + '</h2><p class="big">' + fmt(G.time) + '</p><p>' + (G.mis || 'No') + (G.mis === 1 ? ' mistake, ' : ' mistakes, ') + (G.hints || 'no') + (G.hints === 1 ? ' hint' : ' hints') + (best && G.hints < 4 && G.time < best ? '. New best time!' : '') + '</p><p class="tech">Hardest steps in this grid: ' + hard.join(', ') + '</p><div></div>';
      act(veil.lastChild, mode === 'daily' ? [['Share result', share], ['See the board', function () { veil.hidden = true; }, 1]] : [['Next puzzle', function () { load(G.lv, rnd()); }], ['Share', share, 1], ['See the board', function () { veil.hidden = true; }, 1]]); veil.hidden = false; }, old ? 0 : calm.matches ? 100 : 1000);
  }
  function act(box, l) { l.forEach(function (x) { var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; if (x[2]) b.className = 'alt'; b.onclick = x[1]; box.appendChild(b); }); var f = box.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  function share(e) { var u = location.origin + location.pathname + (G.day ? '' : '?' + SLUG[G.lv] + '=' + G.no), t = G.day ? 'I solved the Daily Evil Sudoku for ' + dayText(G.day) + ' in ' + fmt(G.time) + '.' : 'I solved ' + LV[G.lv] + ' puzzle ' + com(G.no) + ' in ' + fmt(G.time) + '. Your turn:', b = e.target; if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: t, url: u }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + ' ' + u).then(function () { b.textContent = 'Copied'; }); }

  /* ---------- hints ---------- */
  function say(h, l) { tip.innerHTML = h + '<div class="acts"></div>'; act(tip.lastChild, l); tip.hidden = false; side.classList.add('tipping'); }
  function hideTip() { tip.hidden = true; side.classList.remove('tipping'); }
  function closeTip() { step = null; hideTip(); draw(); }
  function state() { var S = E.start(G.v, G.cages); for (var c = 0; c < 81; c++) { if (G.cut[c]) S.m[c] &= ~G.cut[c]; if (G.auto && !G.v[c] && G.sol && G.n[c] & E.bit(G.sol[c])) S.m[c] &= G.n[c]; } return S; }
  function hint() {
    if (G.done || paused) return; if (step && step.show === 1) return explain(); lock = 0;
    if (mode === 'solver') { var n = G.v.filter(Boolean).length; if (n < 17) { lastTip = 'Type at least 17 clues first. You have ' + n + '.'; return draw(); } if (!G.sol) { var r = E.solve(G.v, 2); if (r.n !== 1) { lastTip = r.n ? 'This puzzle has more than one answer. Check that you typed every clue.' : 'This puzzle has no answer. One of the clues must be wrong.'; return draw(); } G.sol = r.s; } if (G.v.indexOf(0) < 0) { lastTip = 'Finished.'; return draw(); } }
    var w = -1; for (var c = 0; c < 81; c++) if (G.v[c] && !good(c)) { w = c; break; } G.hints++;
    if (w >= 0) { step = { c: [w], show: 1, h: [] }; draw(); cells[w].classList.add('bad'); return say('<h2>Fix a mistake first</h2><p>The ' + G.v[w] + ' at ' + E.nm(w) + ' is wrong. Every step after it would go wrong too.</p>', [['Remove it', function () { snap(); G.v[w] = 0; closeTip(); save(); }], ['Close', closeTip, 1]]); }
    var S = state(); step = E.next(S); if (!step) return; step.m = S.m; step.show = 1; draw();
    var reg = step.h && step.h.length && step.t !== 'naked' ? ' Look at ' + E.hn(step.h[0]) + '.' : ' Look at ' + E.nm(step.c[0]) + '.'; if (mode === 'solver') return explain();
    say('<h2>' + step.name + '</h2><p>' + (step.d && step.t !== 'single' && step.t !== 'naked' ? 'The digit is ' + step.d + '.' : 'There is one here.') + reg + '</p>', [['Explain it', explain], ['Let me try', closeTip, 1]]);
  }
  function explain() { step.show = 2; draw(); say('<h2>' + step.name + '</h2><p>' + step.text + '</p>', [[step.put ? 'Place the ' + step.put[1] : mode === 'solver' ? 'Do it' : 'Remove the notes', function () { doStep(); }], ['Close', closeTip, 1]]); }
  function doStep() {
    var s = step; snap(); if (s.put) set(s.put[0], s.put[1]); if (s.out) s.out.forEach(function (e) { G.cut[e[0]] = (G.cut[e[0]] || 0) | E.bit(e[1]); G.n[e[0]] &= ~E.bit(e[1]); }); step = null; hideTip(); sel = s.put ? s.put[0] : -1; draw(); save(); if (mode === 'solver') { lastTip = s.put ? 'Placed ' + s.put[1] + ' at ' + E.nm(s.put[0]) + '.' : 'Removed ' + s.out.length + (s.out.length > 1 ? ' notes.' : ' note.'); line(); if (G.v.indexOf(0) >= 0) hint(); } else { if (s.put) ring(s.put[0]); check(); }
  }

  /* ---------- panel and dialogs ---------- */
  function record() { var b = $('rec'); if (!b) return; var r = rec[mode + G.lv]; b.innerHTML = '<h2>Your ' + LV[G.lv] + ' record</h2><dl><div><dt>Solved</dt><dd>' + (r ? r.n : 0) + '</dd></div><div><dt>Best</dt><dd>' + (r && r.t ? fmt(r.best) : '–') + '</dd></div><div><dt>Average</dt><dd>' + (r && r.t ? fmt(Math.round(r.sum / r.t)) : '–') + '</dd></div></dl><p>Times with more than 3 hints don\u2019t count.</p>'; }
  var month = 0;
  function calendar() {
    var t = today(), cur = month || Math.floor((G ? G.day : t) / 100), y = Math.floor(cur / 100), m = cur % 100, first = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate(), now = Math.floor(t / 100), h = '', st = 0, d = new Date(); if (!days[t]) d.setDate(d.getDate() - 1); while (days[d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()]) { st++; d.setDate(d.getDate() - 1); }
    for (var q = 0; q < first; q++) h += '<span></span>'; for (q = 1; q <= n; q++) { var k = cur * 100 + q; h += '<button type="button" data-day="' + k + '"' + (k > t ? ' disabled' : '') + ' class="' + (days[k] ? 'ok' : '') + (k === t ? ' now' : '') + '"' + (k === G.day ? ' aria-current="date"' : '') + ' aria-label="' + dayText(k) + (days[k] ? ', solved' : '') + '">' + q + '</button>'; }
    $('cal').innerHTML = '<div class="cal-h"><button type="button" data-mo="-1" aria-label="Month before">&lsaquo;</button><strong>' + new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) + '</strong><button type="button" data-mo="1" aria-label="Next month"' + (cur >= now ? ' disabled' : '') + '>&rsaquo;</button></div><div class="cal-g"><b>S</b><b>M</b><b>T</b><b>W</b><b>T</b><b>F</b><b>S</b>' + h + '</div><p>' + (st ? 'You have solved ' + st + (st > 1 ? ' days in a row.' : ' day in a row.') : 'Solve a day to start a streak.') + '</p>'; $('dayName').textContent = dayText(G.day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }
  function openDay(k) { month = 0; if (!resume('day' + k)) load(5, k, k); }
  function ask(h) { dlg.innerHTML = h; dlg.showModal(); return dlg; }
  function moved() { return G && !G.done && G.v.filter(function (x, c) { return x && !G.v0[c]; }).length > 4; }
  function sure(f) { if (!moved()) return f(); ask('<form method="dialog"><h2 id="dlgT">Leave this puzzle?</h2><p>Your progress on it will be lost.</p><div class="acts"><button value="y">New puzzle</button><button value="" class="alt">Keep playing</button></div></form>'); dlg.onclose = function () { if (dlg.returnValue === 'y') f(); dlg.returnValue = ''; }; }
  function pick() { ask('<form method="dialog"><h2 id="dlgT">Choose a puzzle number</h2><p>The same number always opens the same grid. Send it to a friend and race.</p><label>Number, 1 to 9,999,999<input id="no" inputmode="numeric" autocomplete="off" value="' + G.no + '"></label><div class="acts"><button value="y">Open puzzle</button><button value="" class="alt">Cancel</button></div></form>'); var i = $('no'); i.select(); dlg.onclose = function () { var n = Math.min(MAX, parseInt(i.value.replace(/\D/g, ''), 10) || 0); if (dlg.returnValue === 'y' && n) load(G.lv, n); dlg.returnValue = ''; }; }
  function settings() { var L = [['check', 'Show mistakes', 'Wrong digits turn red. There is no limit.'], ['clean', 'Tidy my notes', 'A placed digit clears matching notes around it.'], ['same', 'Highlight the same digit', ''], ['area', 'Highlight row, column and box', ''], ['first', 'Number first', 'Tap a number, then tap every cell that gets it.']]; ask('<form method="dialog"><h2 id="dlgT">Settings</h2>' + L.map(function (x) { return '<label class="sw"><input type="checkbox" data-o="' + x[0] + '"' + (opt[x[0]] ? ' checked' : '') + '><span>' + x[1] + (x[2] ? '<small>' + x[2] + '</small>' : '') + '</span></label>'; }).join('') + '<div class="acts"><button>Done</button></div></form>'); dlg.onclose = function () { dlg.querySelectorAll('[data-o]').forEach(function (i) { opt[i.dataset.o] = i.checked; }); if (!opt.first) lock = 0; mem.set('opt', opt); draw(); }; }
  function pause(on) { if (!G || G.done || mode === 'solver') return; paused = on; root.classList.toggle('paused', on); if (on) { veil.className = 'veil'; veil.innerHTML = '<h2>Paused</h2><p>The digits are hidden while the clock is stopped.</p><div></div>'; act(veil.lastChild, [['Keep solving', function () { pause(false); }]]); veil.hidden = false; } else veil.hidden = true; }

  /* ---------- events ---------- */
  board.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var c = cells.indexOf(b); if (step) closeTip(); if (lock) { sel = c; return enter(c, lock, notes); } sel = c; draw(); });
  $('pad').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var d = +b.dataset.d; if (opt.first && mode !== 'solver') { lock = lock === d ? 0 : d; sel = -1; if (step) closeTip(); return draw(); } enter(sel, d, notes); if (sel < 0) { $('line').innerHTML = '<b>Choose an empty cell first.</b>'; } });
  function erase() { if (sel < 0 || G.done || G.v0[sel] && mode !== 'solver') return; if (opt.check && mode !== 'solver' && G.v[sel] && good(sel)) return nudge(sel); snap(); G.v[sel] = 0; G.n[sel] = 0; if (mode === 'solver') { G.v0[sel] = 0; G.sol = null; G.cut = {}; } draw(); save(); }
  function undo() { var u = G.undo.pop(); if (!u || G.done) return; if (step) closeTip(); G.v = u.v; G.n = u.n; if (u.v0) { G.v0 = u.v0; G.sol = null; G.cut = {}; } draw(); save(); }
  function on(id, f) { var b = $(id); if (b) b.addEventListener('click', f); }
  on('bUndo', undo); on('bErase', erase); on('bHint', hint); on('bNotes', function () { notes = !notes; draw(); }); on('bPause', function () { pause(!paused); });
  on('bNew', function () { sure(function () { load(G.lv, rnd()); }); }); on('bPick', pick); on('bSet', settings); on('bPrint', function () { print(); }); on('bToday', function () { openDay(today()); });
  on('bReset', function () { if (G.undo.length || moved()) snap(); G.v = G.v0.slice(); G.n.fill(0); G.cut = {}; G.auto = false; G.done = false; G.time = 0; G.mis = G.hints = 0; veil.hidden = true; if (step) closeTip(); draw(); save(); });
  on('bFill', function () { if (G.done) return; snap(); var S = state(); for (var c = 0; c < 81; c++) G.n[c] = G.v[c] ? 0 : S.m[c]; G.auto = true; draw(); save(); });
  on('bSolve', function () { var n = G.v.filter(Boolean).length, r = n < 17 ? null : E.solve(G.v, 2); if (step) { step = null; hideTip(); } if (!r) lastTip = 'Type at least 17 clues first. You have ' + n + '.'; else if (r.n !== 1) lastTip = r.n ? 'This puzzle has more than one answer. Check that you typed every clue.' : 'This puzzle has no answer. One of the clues must be wrong.'; else { var g = E.grade(G.v), u = Object.keys(g.used).sort(function (a, b) { return E.LEVEL[b] - E.LEVEL[a]; })[0]; snap(); G.sol = r.s; G.v = r.s.slice(); lastTip = '<b>Solved.</b> This is the only answer. Level: ' + (LV[g.level] || 'beyond Extreme') + '. Hardest step: ' + E.NAME[u] + '.'; } draw(); });
  on('bClear', function () { blank(); });
  root.addEventListener('click', function (e) { var b = e.target.closest('[data-lv],[data-ex],[data-day],[data-mo]'); if (!b) return; var x = b.dataset; if (x.lv) sure(function () { load(+x.lv, rnd()); }); else if (x.ex) { blank(); G.v0 = E.numbered(bank(+x.ex), rnd()); G.v = G.v0.slice(); draw(); } else if (x.day) openDay(+x.day); else { var c = month || Math.floor(G.day / 100), y = Math.floor(c / 100), m = c % 100 + +x.mo; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } month = y * 100 + m; calendar(); } });
  document.querySelectorAll('[data-play]').forEach(function (b) { b.addEventListener('click', function () { sure(function () { load(+b.dataset.play, rnd()); root.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); }); }); });
  document.addEventListener('keydown', function (e) {
    if (dlg.open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; var k = e.key, inside = root.contains(e.target) || e.target === document.body; if (!inside) return;
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); return undo(); } if (e.ctrlKey || e.metaKey || e.altKey) return; var q = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[k];
    if (q) { var near = board.getBoundingClientRect(); if (sel < 0 && !board.contains(e.target)) return; if (near.bottom < 0) return; e.preventDefault(); if (step) closeTip(); var c = sel < 0 ? 40 : sel, r = E.R(c), l = E.C(c); if (q === 1) l = (l + 1) % 9; if (q === -1) l = (l + 8) % 9; if (q === 9) r = (r + 1) % 9; if (q === -9) r = (r + 8) % 9; sel = r * 9 + l; draw(); cells[sel].focus(); return; }
    var n = /^Digit[1-9]$/.test(e.code) ? +e.code.slice(5) : /^[1-9]$/.test(k) ? +k : 0; if (n) { e.preventDefault(); return enter(sel, n, notes !== e.shiftKey && mode !== 'solver'); }
    if (k === 'Backspace' || k === 'Delete' || k === '0') { e.preventDefault(); erase(); } else if (k.toLowerCase() === 'n' && $('bNotes')) $('bNotes').click(); else if (k.toLowerCase() === 'h') hint(); else if (k === 'Escape' && step) closeTip();
  });
  setInterval(function () { if (!G || G.done || paused || document.hidden || mode === 'solver') return; G.time++; $('sTime').textContent = fmt(G.time); if (++tick % 5 === 0) save(); }, 1000);
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); }); window.addEventListener('pagehide', save);
  window.__sudoku = { get G() { return G; }, get step() { return step; } };

  function blank() { G = { lv: 0, no: 0, v0: new Array(81).fill(0), v: new Array(81).fill(0), n: new Array(81).fill(0), undo: [], cut: {}, sol: null, hints: 0, mis: 0, time: 0 }; step = null; lastTip = ''; sel = 0; hideTip(); draw(); }
  if ($('tdName')) $('tdName').textContent = dayText(today(), { weekday: 'long', month: 'long', day: 'numeric' });
  if (mode === 'solver') blank(); else if (mode === 'daily') openDay(today()); else {
    var want = /[?&]([a-z0-9-]+)=(\d{1,7})(?:&|$)/.exec(location.search), wl = want ? SLUG.indexOf(want[1]) : -1, x = mem.get(key(), null), dl = +root.dataset.level;
    if (wl > 0 && +want[2]) { if (x && x.lv === wl && x.no === +want[2]) resume(key()); else load(wl, +want[2]); } else if (!(x && !x.done && (x.time > 0 && x.v.some(Boolean)) && (x.lv === dl || location.pathname.length < 2 || mode === 'killer') && resume(key()))) load(dl, rnd());
  }
})();
