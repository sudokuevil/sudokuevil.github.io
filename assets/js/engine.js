/* Sudoku engine: finds the next logical step, explains it, and builds numbered puzzles. */
(function (root, make) { if (typeof module === 'object') module.exports = make(); else root.Engine = make(); })(this, function () {
  var H = [], P = [], U = [], i, j, k;
  for (i = 0; i < 9; i++) { var r = []; for (j = 0; j < 9; j++) r.push(i * 9 + j); H.push(r); }
  for (i = 0; i < 9; i++) { var c = []; for (j = 0; j < 9; j++) c.push(j * 9 + i); H.push(c); }
  for (i = 0; i < 9; i++) { var b = []; for (j = 0; j < 9; j++) b.push((Math.floor(i / 3) * 3 + Math.floor(j / 3)) * 9 + (i % 3) * 3 + j % 3); H.push(b); }
  function R(c) { return Math.floor(c / 9); } function C(c) { return c % 9; } function B(c) { return Math.floor(c / 27) * 3 + Math.floor(c % 9 / 3); }
  for (i = 0; i < 81; i++) { U.push([R(i), 9 + C(i), 18 + B(i)]); var p = {}; U[i].forEach(function (h) { H[h].forEach(function (x) { if (x !== i) p[x] = 1; }); }); P.push(Object.keys(p).map(Number)); }
  var SEE = P.map(function (l) { var a = new Uint8Array(81); l.forEach(function (x) { a[x] = 1; }); return a; });
  var CNT = new Uint8Array(512), LOW = new Uint8Array(512); for (i = 1; i < 512; i++) { CNT[i] = CNT[i >> 1] + (i & 1); LOW[i] = i & 1 ? 1 : LOW[i >> 1] + 1; }
  function ds(m) { var o = []; for (var d = 1; d < 10; d++) if (m >> d - 1 & 1) o.push(d); return o; }
  function bit(d) { return 1 << d - 1; }
  function nm(c) { return 'r' + (R(c) + 1) + 'c' + (C(c) + 1); }
  function hn(h) { return (h < 9 ? 'row ' : h < 18 ? 'column ' : 'box ') + (h % 9 + 1); }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function combos(a, n) { var o = []; (function f(s, t) { if (t.length === n) { o.push(t); return; } for (var q = s; q < a.length; q++) f(q + 1, t.concat(a[q])); })(0, []); return o; }

  function parse(s) { return Array.prototype.map.call(s, function (x) { return +x || 0; }); }
  /* cages: [{s: sum, c: [cells]}] for Killer Sudoku */
  function peersOf(cages) {
    if (!cages) return { P: P, SEE: SEE }; var pp = P.map(function (x) { return x.slice(); }), ss = SEE.map(function (x) { return new Uint8Array(x); });
    cages.forEach(function (g) { g.c.forEach(function (a) { g.c.forEach(function (b) { if (a !== b && !ss[a][b]) { ss[a][b] = 1; pp[a].push(b); } }); }); }); return { P: pp, SEE: ss };
  }
  function start(v, cages) {
    var S = { v: v.slice(), m: new Array(81).fill(0), cages: cages || null }, q = peersOf(cages); S.P = q.P; S.SEE = q.SEE;
    for (var c = 0; c < 81; c++) if (!v[c]) { var m = 511; S.P[c].forEach(function (x) { if (v[x]) m &= ~bit(v[x]); }); S.m[c] = m; } return S;
  }
  function put(S, c, d) { S.v[c] = d; S.m[c] = 0; var l = S.P[c], b = ~bit(d); for (var n = 0; n < l.length; n++) S.m[l[n]] &= b; }
  function apply(S, st) { if (st.put) put(S, st.put[0], st.put[1]); if (st.out) st.out.forEach(function (e) { S.m[e[0]] &= ~bit(e[1]); }); }

  /* Fast search, used to check that a puzzle has exactly one answer */
  function solve(v, limit) {
    var rr = new Int32Array(27), g = v.slice(), n = 0, first = null, c;
    for (c = 0; c < 81; c++) if (g[c]) { var b = bit(g[c]), u = U[c]; if ((rr[u[0]] | rr[u[1]] | rr[u[2]]) & b) return { n: 0, s: null }; rr[u[0]] |= b; rr[u[1]] |= b; rr[u[2]] |= b; }
    (function f() {
      var bc = -1, bm = 0, bn = 10; for (var c = 0; c < 81; c++) if (!g[c]) { var u = U[c], m = 511 & ~(rr[u[0]] | rr[u[1]] | rr[u[2]]), k = CNT[m]; if (k < bn) { bn = k; bc = c; bm = m; if (k < 2) break; } }
      if (bc < 0) { n++; if (!first) first = g.slice(); return; } if (!bn) return;
      /* No cell is forced: look for a digit with only one place in a row, column or box */
      if (bn > 1) for (var h = 0; h < 27; h++) { var one = 0, two = 0, hh = H[h]; for (var q = 0; q < 9; q++) if (!g[hh[q]]) { var uu = U[hh[q]], mm = 511 & ~(rr[uu[0]] | rr[uu[1]] | rr[uu[2]]); two |= one & mm; one |= mm; } if ((one | rr[h]) !== 511) return; one &= ~two; if (one) { bm = one & -one; for (q = 0; q < 9; q++) { uu = U[hh[q]]; if (!g[hh[q]] && bm & ~(rr[uu[0]] | rr[uu[1]] | rr[uu[2]])) bc = hh[q]; } break; } }
      var w = U[bc];
      for (var d = 1; d < 10; d++) if (bm & bit(d)) { g[bc] = d; w.forEach(function (x) { rr[x] |= bit(d); }); f(); w.forEach(function (x) { rr[x] &= ~bit(d); }); g[bc] = 0; if (n >= limit) return; }
    })(); return { n: n, s: first };
  }

  function outs(S, cells, d) { return cells.filter(function (c) { return S.m[c] & bit(d); }).map(function (c) { return [c, d]; }); }
  function seenBy(S, a) { var o = []; for (var c = 0; c < 81; c++) if (!S.v[c] && a.indexOf(c) < 0 && a.every(function (x) { return S.SEE[x][c]; })) o.push(c); return o; }
  function cutText(o) { var by = {}; o.forEach(function (e) { (by[e[1]] = by[e[1]] || []).push(nm(e[0])); }); return 'Remove ' + list(Object.keys(by).map(function (d) { return d + ' from ' + list(by[d]); })) + '.'; }

  var T = {};
  T.single = function (S) {
    var h, d, c; for (h = 18; h < 45; h++) { var hh = h % 27; for (d = 1; d < 10; d++) { var n = 0, w = -1; for (k = 0; k < 9; k++) { c = H[hh][k]; if (S.m[c] & bit(d)) { n++; w = c; if (n > 1) break; } }
      if (n === 1) return { t: 'single', put: [w, d], h: [hh], c: [w], d: d, text: 'In ' + hn(hh) + ', ' + nm(w) + ' is the only cell that can hold a ' + d + '.' }; } }
    for (c = 0; c < 81; c++) if (CNT[S.m[c]] === 1) { d = LOW[S.m[c]]; return { t: 'naked', put: [c, d], h: U[c], c: [c], d: d, text: nm(c) + ' has only one candidate left: ' + d + '. Every other digit is already in its row, column or box, or has been ruled out.' }; }
  };
  T.pointing = function (S) {
    for (var b = 18; b < 27; b++) for (var d = 1; d < 10; d++) { var l = H[b].filter(function (c) { return S.m[c] & bit(d); }); if (l.length < 2 || l.length > 3) continue;
      for (var q = 0; q < 2; q++) { var h = U[l[0]][q]; if (l.every(function (c) { return U[c][q] === h; })) { var o = outs(S, H[h].filter(function (c) { return B(c) !== b - 18; }), d); if (o.length) return { t: 'pointing', out: o, c: l, h: [b, h], d: d, text: 'In ' + hn(b) + ', every ' + d + ' sits in ' + hn(h) + '. One of them must be right, so ' + hn(h) + ' can have no ' + d + ' outside that box. ' + cutText(o) }; } } }
  };
  T.claiming = function (S) {
    for (var h = 0; h < 18; h++) for (var d = 1; d < 10; d++) { var l = H[h].filter(function (c) { return S.m[c] & bit(d); }); if (l.length < 2 || l.length > 3) continue; var b = B(l[0]);
      if (l.every(function (c) { return B(c) === b; })) { var o = outs(S, H[18 + b].filter(function (c) { return l.indexOf(c) < 0; }), d); if (o.length) return { t: 'claiming', out: o, c: l, h: [h, 18 + b], d: d, text: 'In ' + hn(h) + ', the digit ' + d + ' fits only inside ' + hn(18 + b) + '. So the rest of that box loses its ' + d + 's. ' + cutText(o) }; } }
  };
  function nakedSet(n, t, word) { return function (S) {
    for (var h = 0; h < 27; h++) { var e = H[h].filter(function (c) { return S.m[c]; }), f = e.filter(function (c) { return CNT[S.m[c]] <= n; }); if (e.length <= n || f.length < n) continue; var cs = combos(f, n);
      for (var q = 0; q < cs.length; q++) { var m = cs[q].reduce(function (a, c) { return a | S.m[c]; }, 0); if (CNT[m] !== n) continue; var o = []; e.forEach(function (c) { if (cs[q].indexOf(c) < 0) ds(S.m[c] & m).forEach(function (d) { o.push([c, d]); }); });
        if (o.length) return { t: t, out: o, c: cs[q], h: [h], ds: ds(m), text: list(cs[q].map(nm)) + ' in ' + hn(h) + ' hold only ' + list(ds(m)) + '. Those ' + word + ' cells use up ' + (n > 2 ? 'all ' + word : 'both') + ' digits. ' + cutText(o) }; } }
  }; }
  function hiddenSet(n, t, word) { return function (S) {
    for (var h = 0; h < 27; h++) { var w = [], e = H[h].filter(function (c) { return S.m[c]; }); if (e.length <= n) continue; for (var d = 1; d < 10; d++) { var l = e.filter(function (c) { return S.m[c] & bit(d); }); if (l.length > 1 && l.length <= n) w.push({ d: d, l: l }); } if (w.length < n) continue; var cs = combos(w, n);
      for (var q = 0; q < cs.length; q++) { var u = {}; cs[q].forEach(function (x) { x.l.forEach(function (c) { u[c] = 1; }); }); var ce = Object.keys(u).map(Number); if (ce.length !== n) continue; var dd = cs[q].map(function (x) { return x.d; }), m = dd.reduce(function (a, d) { return a | bit(d); }, 0), o = []; ce.forEach(function (c) { ds(S.m[c] & ~m).forEach(function (d) { o.push([c, d]); }); });
        if (o.length) return { t: t, out: o, c: ce, h: [h], ds: dd, text: 'In ' + hn(h) + ', the digits ' + list(dd) + ' fit only in ' + list(ce.map(nm)) + '. Nothing else can live in those ' + word + ' cells. ' + cutText(o) }; } }
  }; }
  T.npair = nakedSet(2, 'npair', 'two'); T.hpair = hiddenSet(2, 'hpair', 'two'); T.ntriple = nakedSet(3, 'ntriple', 'three'); T.htriple = hiddenSet(3, 'htriple', 'three'); T.nquad = nakedSet(4, 'nquad', 'four');
  function fish(n, t, name) { return function (S) {
    for (var d = 1; d < 10; d++) for (var q = 0; q < 2; q++) { var ln = []; for (var h = 0; h < 9; h++) { var l = H[q * 9 + h].filter(function (c) { return S.m[c] & bit(d); }); if (l.length > 1 && l.length <= n) ln.push({ h: q * 9 + h, l: l }); } if (ln.length < n) continue; var cs = combos(ln, n);
      for (var z = 0; z < cs.length; z++) { var cov = {}, ce = []; cs[z].forEach(function (x) { x.l.forEach(function (c) { cov[q ? R(c) : 9 + C(c)] = 1; ce.push(c); }); }); var cv = Object.keys(cov).map(Number).sort(function (a, b) { return a - b; }); if (cv.length !== n) continue; var o = []; cv.forEach(function (v) { o = o.concat(outs(S, H[v].filter(function (c) { return ce.indexOf(c) < 0; }), d)); });
        if (o.length) { var bs = cs[z].map(function (x) { return x.h; }); return { t: t, out: o, c: ce, h: bs, h2: cv, d: d, text: name + ' on ' + d + '. In ' + list(bs.map(hn)) + ', every possible ' + d + ' lies in ' + list(cv.map(hn)) + '. Those lines will supply all the ' + d + 's there. ' + cutText(o) }; } } }
  }; }
  T.xwing = fish(2, 'xwing', 'X-Wing'); T.swordfish = fish(3, 'swordfish', 'Swordfish'); T.jellyfish = fish(4, 'jellyfish', 'Jellyfish');
  T.ur = function (S) {
    if (S.cages) return; for (var a = 0; a < 81; a++) { if (CNT[S.m[a]] !== 2) continue; var m = S.m[a];
      for (var x = 0; x < 9; x++) { var b = R(a) * 9 + x; if (b === a || S.m[b] !== m) continue; for (var y = 0; y < 9; y++) { if (y === R(a)) continue; var c1 = y * 9 + C(a), d1 = y * 9 + C(b), bx = {}; [a, b, c1, d1].forEach(function (c) { bx[B(c)] = 1; }); if (Object.keys(bx).length !== 2) continue;
        var pr = [[c1, d1], [d1, c1]]; for (var z = 0; z < 2; z++) { var g = pr[z][0], w = pr[z][1]; if (S.m[g] === m && (S.m[w] & m) === m && S.m[w] !== m) { var dd = ds(m), o = dd.map(function (d) { return [w, d]; }); return { t: 'ur', out: o, c: [a, b, g], t2: [w], h: [], ds: dd, text: list([a, b, g].map(nm)) + ' all hold just ' + dd[0] + ' and ' + dd[1] + '. If ' + nm(w) + ' held the same pair, the two digits could be swapped and the puzzle would have two answers. ' + cutText(o) }; } } } } }
  };
  T.xywing = function (S) {
    var bi = []; for (var c = 0; c < 81; c++) if (CNT[S.m[c]] === 2) bi.push(c);
    for (var q = 0; q < bi.length; q++) { var p = bi[q], w = bi.filter(function (x) { return S.SEE[p][x] && S.m[x] !== S.m[p] && CNT[S.m[x] & S.m[p]] === 1; }); for (var a = 0; a < w.length; a++) for (var b = a + 1; b < w.length; b++) { var z = S.m[w[a]] & S.m[w[b]]; if (CNT[z] !== 1 || z & S.m[p] || (S.m[w[a]] | S.m[w[b]]) !== (S.m[p] | z)) continue; var d = LOW[z], o = outs(S, seenBy(S, [w[a], w[b]]), d);
      if (o.length) { var x = LOW[S.m[w[a]] & S.m[p]], y = LOW[S.m[w[b]] & S.m[p]]; return { t: 'xywing', out: o, c: [p], t2: [w[a], w[b]], h: [], d: d, text: 'The pivot ' + nm(p) + ' is ' + x + ' or ' + y + '. If it is ' + x + ', then ' + nm(w[a]) + ' is ' + d + '. If it is ' + y + ', then ' + nm(w[b]) + ' is ' + d + '. One of the two wings is always ' + d + '. ' + cutText(o) }; } } }
  };
  T.xyzwing = function (S) {
    for (var p = 0; p < 81; p++) { if (CNT[S.m[p]] !== 3) continue; var w = S.P[p].filter(function (x) { return CNT[S.m[x]] === 2 && !(S.m[x] & ~S.m[p]); }); for (var a = 0; a < w.length; a++) for (var b = a + 1; b < w.length; b++) { var z = S.m[w[a]] & S.m[w[b]]; if (CNT[z] !== 1) continue; var d = LOW[z], o = outs(S, seenBy(S, [p, w[a], w[b]]), d); if (o.length) return { t: 'xyzwing', out: o, c: [p], t2: [w[a], w[b]], h: [], d: d, text: 'Whatever goes into ' + nm(p) + ', a ' + d + ' lands in ' + list([p, w[a], w[b]].map(nm)).replace(' and ', ' or ') + '. ' + cutText(o) }; } }
  };
  /* One digit, alternating strong and weak links */
  T.xchain = function (S) {
    var best = null; for (var d = 1; d < 10; d++) { var st = {}; for (var h = 0; h < 27; h++) { var l = H[h].filter(function (c) { return S.m[c] & bit(d); }); if (l.length === 2) { (st[l[0]] = st[l[0]] || []).push(l[1]); (st[l[1]] = st[l[1]] || []).push(l[0]); } } var ks = Object.keys(st).map(Number);
      ks.forEach(function (s) { var q = []; st[s].forEach(function (x) { q.push([s, x]); }); var seen = {}; while (q.length) { var p = q.shift(), e = p[p.length - 1]; if (seen[e] || p.length > 10 || best && p.length >= best.c.length) continue; seen[e] = 1; if (p.length > 3) { var o = outs(S, seenBy(S, [s, e]).filter(function (c) { return p.indexOf(c) < 0; }), d); if (o.length) { best = { t: 'xchain', out: o, c: p, line: p, h: [], d: d, text: 'Follow the ' + d + ' along ' + p.map(nm).join(', ') + '. Either the first cell or the last cell of this chain holds the ' + d + '. ' + cutText(o) }; continue; } }
        ks.forEach(function (n) { if (S.SEE[e][n] && p.indexOf(n) < 0) st[n].forEach(function (x) { if (p.indexOf(x) < 0 && x !== n) q.push(p.concat(n, x)); }); }); } }); } return best;
  };
  T.xychain = function (S) {
    var bi = [], best = null; for (var c = 0; c < 81; c++) if (CNT[S.m[c]] === 2) bi.push(c);
    bi.forEach(function (s) { ds(S.m[s]).forEach(function (z) { var q = [[[s], LOW[S.m[s] & ~bit(z)]]], seen = {}; while (q.length) { var x = q.shift(), p = x[0], d = x[1], e = p[p.length - 1], key = e * 10 + d; if (seen[key] || p.length > 12 || best && p.length >= best.c.length) continue; seen[key] = 1; if (p.length > 3 && d === z) { var o = outs(S, seenBy(S, [s, e]).filter(function (c) { return p.indexOf(c) < 0; }), z); if (o.length) { best = { t: 'xychain', out: o, c: p, line: p, h: [], d: z, text: 'Walk through the two-candidate cells ' + p.map(nm).join(', ') + '. If ' + nm(s) + ' is not ' + z + ', each cell forces the next one and ' + nm(e) + ' becomes ' + z + '. So one end is always ' + z + '. ' + cutText(o) }; continue; } }
      bi.forEach(function (n) { if (S.SEE[e][n] && p.indexOf(n) < 0 && S.m[n] & bit(d)) q.push([p.concat(n), LOW[S.m[n] & ~bit(d)]]); }); } }); }); return best;
  };
  function push(S, c, d) {
    var W = { v: S.v.slice(), m: S.m.slice(), P: S.P, SEE: S.SEE }, tr = [[c, d]], bad = null; put(W, c, d);
    for (;;) { var go = null; for (var x = 0; x < 81 && !bad; x++) if (!W.v[x]) { if (!W.m[x]) bad = nm(x) + ' would have no candidate left'; else if (!go && CNT[W.m[x]] === 1) go = [x, LOW[W.m[x]]]; }
      for (var h = 0; h < 27 && !bad; h++) for (var q = 1; q < 10 && !bad; q++) { var n = 0, w = -1; for (var z = 0; z < 9; z++) { var y = H[h][z]; if (W.v[y] === q) { n = 9; break; } if (W.m[y] & bit(q)) { n++; w = y; } } if (!n) bad = hn(h) + ' would have no place left for a ' + q; else if (n === 1 && !go) go = [w, q]; }
      if (bad || !go) break; put(W, go[0], go[1]); tr.push(go); } W.tr = tr; W.bad = bad; return W;
  }
  T.forcing = function (S) {
    var best = null; for (var c = 0; c < 81; c++) { if (CNT[S.m[c]] !== 2) continue; var d = ds(S.m[c]), a = push(S, c, d[0]), b = push(S, c, d[1]); if (a.bad || b.bad) continue;
      for (var x = 0; x < 81; x++) { if (S.v[x] || x === c) continue; if (a.v[x] && a.v[x] === b.v[x]) { var w = idx(a, x) + idx(b, x); if (!best || w < best.w) best = { w: w, t: 'forcing', put: [x, a.v[x]], c: [c], t2: [x], h: [], d: a.v[x], text: 'Look at ' + nm(c) + '. If it is ' + d[0] + ', the singles that follow make ' + nm(x) + ' a ' + a.v[x] + '. If it is ' + d[1] + ', they also make ' + nm(x) + ' a ' + a.v[x] + '. Both roads end in the same place, so ' + nm(x) + ' is ' + a.v[x] + '.' }; }
        else { var ma = a.v[x] ? bit(a.v[x]) : a.m[x], mb = b.v[x] ? bit(b.v[x]) : b.m[x], k = S.m[x] & ~(ma | mb); if (k) { w = a.tr.length + b.tr.length + 6; if (!best || w < best.w) { var o = ds(k).map(function (e) { return [x, e]; }); best = { w: w, t: 'forcing', out: o, c: [c], t2: [x], h: [], ds: ds(k), text: 'Look at ' + nm(c) + '. If it is ' + d[0] + ', the singles that follow rule out ' + list(ds(k)) + ' in ' + nm(x) + '. If it is ' + d[1] + ', the same thing happens. ' + cutText(o) }; } } } } }
    return best; function idx(W, x) { for (var q = 0; q < W.tr.length; q++) if (W.tr[q][0] === x) return q; return 99; }
  };
  T.contra = function (S) {
    var best = null; for (var c = 0; c < 81; c++) if (S.m[c]) ds(S.m[c]).forEach(function (d) { var a = push(S, c, d); if (a.bad && (!best || a.tr.length < best.w)) best = { w: a.tr.length, t: 'contra', out: [[c, d]], c: [c], h: [], d: d, line: a.tr.map(function (x) { return x[0]; }).slice(0, 12), text: 'Suppose ' + nm(c) + ' were ' + d + '. Follow the singles for ' + a.tr.length + (a.tr.length > 1 ? ' steps' : ' step') + ' and ' + a.bad + '. That cannot happen. ' + cutText([[c, d]]) }; }); return best;
  };
  /* Killer: which digit sets can fill a cage */
  function cageSets(S, g) { var e = g.c.filter(function (c) { return !S.v[c]; }), rest = g.s, used = 0; g.c.forEach(function (c) { if (S.v[c]) { rest -= S.v[c]; used |= bit(S.v[c]); } }); var ok = e.map(function () { return 0; }), sets = {}; (function f(q, r, u, t) { if (q === e.length) { if (r === 0) { t.forEach(function (d, z) { ok[z] |= bit(d); }); sets[t.slice().sort().join('+')] = 1; } return; } for (var d = 1; d < 10 && d <= r; d++) if (S.m[e[q]] & bit(d) && !(u & bit(d))) f(q + 1, r - d, u | bit(d), t.concat(d)); })(0, rest, used, []); return { e: e, ok: ok, sets: Object.keys(sets), rest: rest }; }
  T.cage = function (S) {
    if (!S.cages) return; var best = null; S.cages.forEach(function (g) { var x = cageSets(S, g); if (!x.e.length) return; var o = []; x.e.forEach(function (c, z) { ds(S.m[c] & ~x.ok[z]).forEach(function (d) { o.push([c, d]); }); }); if (o.length && (!best || x.sets.length < best.n)) best = { n: x.sets.length, t: 'cage', out: o, c: x.e, h: [], ds: [], text: 'The ' + (x.e.length < g.c.length ? 'rest of the ' : '') + g.s + ' cage at ' + nm(g.c[0]) + (x.sets.length < 5 ? ' can only be ' + list(x.sets).replace(' and ', ' or ') : ' leaves only some digits for each cell') + '. ' + cutText(o) }; }); return best;
  };
  T.rule45 = function (S) {
    if (!S.cages) return; var best = null; for (var h = 0; h < 27; h++) { var inn = [], out = [], si = 0, so = 0; S.cages.forEach(function (g) { var a = g.c.filter(function (c) { return U[c].indexOf(h) >= 0; }), b = g.c.filter(function (c) { return U[c].indexOf(h) < 0; }); if (!a.length) return; if (!b.length) { si += g.s; so += g.s; return; } so += g.s; inn = inn.concat(a); out = out.concat(b); });
      [[inn, 45 - si, 'inside'], [out, so - 45, 'outside']].forEach(function (z) { var l = z[0].filter(function (c) { return !S.v[c]; }), r = z[0].reduce(function (a, c) { return a - S.v[c]; }, z[1]); if (l.length === 1 && S.m[l[0]] & bit(r)) { best = best || { t: 'rule45', put: [l[0], r], c: l, h: [h], d: r, text: 'Rule of 45: ' + hn(h) + ' adds up to 45. Count the cages that belong to it, and the one cell left ' + z[2] + ' (' + nm(l[0]) + ') must be ' + r + '.' }; } }); if (best) return best; } 
  };
  var ORDER = ['single', 'rule45', 'cage', 'pointing', 'claiming', 'npair', 'hpair', 'ntriple', 'htriple', 'xwing', 'nquad', 'ur', 'xywing', 'swordfish', 'xyzwing', 'xchain', 'jellyfish', 'xychain', 'forcing', 'contra'];
  var NAME = { single: 'Hidden single', naked: 'Naked single', rule45: 'Rule of 45', cage: 'Cage sums', pointing: 'Pointing pair', claiming: 'Box-line reduction', npair: 'Naked pair', hpair: 'Hidden pair', ntriple: 'Naked triple', htriple: 'Hidden triple', xwing: 'X-Wing', nquad: 'Naked quad', ur: 'Unique rectangle', xywing: 'XY-Wing', swordfish: 'Swordfish', xyzwing: 'XYZ-Wing', xchain: 'X-Chain', jellyfish: 'Jellyfish', xychain: 'XY-Chain', forcing: 'Forcing chain', contra: 'Contradiction chain' };
  var LEVEL = { single: 1, naked: 1, rule45: 2, cage: 1, pointing: 2, claiming: 2, npair: 2, hpair: 2, ntriple: 3, htriple: 3, xwing: 3, nquad: 3, ur: 4, xywing: 4, swordfish: 4, xyzwing: 4, xchain: 4, jellyfish: 5, xychain: 5, forcing: 5, contra: 6 };
  function next(S) { for (var q = 0; q < ORDER.length; q++) { var s = T[ORDER[q]](S); if (s) { s.name = NAME[s.t]; s.level = LEVEL[s.t]; return s; } } return null; }
  function grade(v, cages, cap) { var S = start(v, cages), used = {}, max = 0, n = 0; while (S.v.indexOf(0) >= 0) { var s = next(S); if (!s || n++ > 400) return { ok: false, used: used, level: 9 }; used[s.t] = (used[s.t] || 0) + 1; max = Math.max(max, s.level); if (cap && max > cap) return { ok: false, used: used, level: max }; apply(S, s); } return { ok: true, used: used, level: max, v: S.v }; }

  /* Numbered puzzles: a number always gives the same grid. Each base grid is turned, shuffled and renumbered without changing its logic. */
  function rng(a) { a = a >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(a, r) { for (var q = a.length - 1; q > 0; q--) { var z = Math.floor(r() * (q + 1)), t = a[q]; a[q] = a[z]; a[z] = t; } return a; }
  function numbered(bank, no, salt) { var r = rng(Math.imul(no, 2654435761) + (salt || 0)), v = bank[Math.floor(r() * bank.length)], dg = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], r), tp = r() < .5; function ln() { var o = []; shuffle([0, 1, 2], r).forEach(function (b) { shuffle([0, 1, 2], r).forEach(function (x) { o.push(b * 3 + x); }); }); return o; } var rw = ln(), cl = ln(), o = []; for (var c = 0; c < 81; c++) { var a = rw[R(c)], b = cl[C(c)], x = +v[tp ? b * 9 + a : a * 9 + b] || 0; o.push(x ? dg[x - 1] : 0); } return o; }
  /* A killer grid can be turned, mirrored, and swapped from d to 10 - d */
  function killerNo(bank, no) {
    var r = rng(Math.imul(no, 2654435761) + 77), k = unpackKiller(bank[Math.floor(r() * bank.length)]), f = Math.floor(r() * 8), nn = r() < .5, sol = [];
    function mv(c) { var y = R(c), x = C(c), t; if (f & 1) x = 8 - x; if (f & 2) y = 8 - y; if (f & 4) { t = x; x = y; y = t; } return y * 9 + x; }
    k.sol.forEach(function (d, c) { sol[mv(c)] = nn ? 10 - d : d; });
    return { sol: sol, cages: k.cages.map(function (g) { return { s: nn ? g.c.length * 10 - g.s : g.s, c: g.c.map(mv).sort(function (a, b) { return a - b; }) }; }) };
  }
  function unpackKiller(s) { var m = {}; var p = s.split('|'), sums = p[1].split(','); Array.prototype.forEach.call(p[0], function (ch, c) { (m[ch] = m[ch] || []).push(c); }); return { sol: parse(p[2]), cages: Object.keys(m).sort(function (a, b) { return m[a][0] - m[b][0]; }).map(function (k, z) { return { s: +sums[z], c: m[k] }; }) }; }
  return { H: H, P: P, U: U, R: R, C: C, B: B, CNT: CNT, LOW: LOW, ds: ds, bit: bit, nm: nm, hn: hn, parse: parse, start: start, put: put, apply: apply, solve: solve, next: next, grade: grade, NAME: NAME, LEVEL: LEVEL, rng: rng, shuffle: shuffle, numbered: numbered, killerNo: killerNo, unpackKiller: unpackKiller, cageSets: cageSets };
});
