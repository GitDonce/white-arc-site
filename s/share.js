(function () {
  var PLAY = 'https://play.google.com/store/apps/details?id=com.whitearc.app';
  var MAX_BYTES = 8192;
  var ANDROID = /Android/i.test(navigator.userAgent);
  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON_FIRST = [1, 2, 3, 4, 5, 6, 0];
  var PER = { week: 'a week', month: 'a month', whole: 'total' };
  var AVG = { day: 'daily', week: 'weekly avg', month: 'monthly avg', whole: 'avg' };
  var MACRO = { protein: 'Eat enough protein', kcal: 'Calories' };
  var TITLE = { goals: 'Hit food goals', supps: 'Take supplements' };
  var HINT = {
    'Work out': 'Any workout counts',
    'Eat enough protein': 'The app adds it up from your meals',
    'Hit food goals': 'The app adds up calories and protein',
    'Take supplements': 'Creatine, vitamins, whatever you take'
  };
  var KIND = {
    challenge: { word: 'challenge', start: 'Start day 1', called: 'challenged you', cold: 'You got challenged', render: challenge },
    program: { word: 'program', start: 'Use the program', render: program },
    mealplan: { word: 'meal plan', start: 'Use the meal plan', render: mealPlan },
    meal: { word: 'meal', start: 'Get the meal', render: meal }
  };

  var $ = function (id) { return document.getElementById(id); };
  var str = function (s, max) { return typeof s === 'string' ? s.trim().slice(0, max || 60) : ''; };
  var num = function (n) { return typeof n === 'number' && isFinite(n) ? n : 0; };
  var list = function (a, max) { return Array.isArray(a) ? a.slice(0, max) : []; };
  var round = function (n) { return Math.round(n * 10) / 10; };
  var plural = function (n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function hero(kicker, title, lead) {
    $('kicker').textContent = kicker;
    $('title').textContent = title;
    $('lead').textContent = lead;
    $('lead').hidden = !lead;
  }

  function ask(name, word) {
    var h = $('title');
    h.textContent = '';
    h.append('Are you up for the ', el('span', 'arc', name), ' ' + word + '?');
    h.classList.toggle('is-long', name.length > 22);
    document.title = name + ' · WhiteArc';
  }

  function stamps(texts) {
    var box = $('stamps');
    texts.filter(Boolean).forEach(function (t) { box.append(el('span', 'stamp', t)); });
    box.hidden = !box.children.length;
  }

  function plain(title, lead) {
    document.body.classList.add('is-plain');
    hero('WhiteArc', title, lead);
    $('fine').hidden = true;
  }

  function broken() {
    plain('This link is broken', 'Ask for a fresh one from whoever shared it.');
    $('get').hidden = true;
    $('help').hidden = true;
  }

  function tooNew() {
    plain('This link needs a newer WhiteArc', 'Update the app, then tap the link again.');
    $('get').href = PLAY;
    $('get-label').textContent = 'Update WhiteArc';
    $('get-sub').textContent = 'On Google Play';
    $('help').hidden = true;
  }

  function lastDay(days) {
    var d = new Date();
    d.setDate(d.getDate() + days - 1);
    return d.toLocaleDateString('en', { day: 'numeric', month: 'long' });
  }

  function dayGrid(days) {
    var box = el('div', 'days');
    var cells = el('div', 'cells');
    cells.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < days; i++) cells.append(el('i'));
    var ends = el('p', 'ends');
    ends.append(el('b', '', 'Day 1 is today'), el('span', '', 'Done ' + lastDay(days)));
    box.append(cells, ends);
    $('stamps').after(box);
    return box;
  }

  var ASK = 'Are you in? Tap each one';

  function pledge(rows, grid) {
    var head = el('h2', 'block-title', ASK);
    var ul = el('ul', 'rows pledge');
    var buttons = rows.map(function (r) {
      var li = el('li');
      var b = el('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', 'false');
      var says = el('span', 'says');
      says.append(el('span', 'what', r[0]));
      if (HINT[r[0]]) says.append(el('small', '', HINT[r[0]]));
      b.append(el('span', 'disc'), says, el('span', 'when', r[1]));
      b.addEventListener('click', function () {
        b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
        var yes = buttons.filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; }).length;
        var all = yes === buttons.length;
        head.textContent = all ? 'You are in. Start today.' : yes ? yes + ' of ' + buttons.length : ASK;
        head.classList.toggle('is-in', all);
        $('get').classList.toggle('is-in', all);
        if (grid) grid.classList.toggle('is-in', all);
      });
      li.append(b);
      ul.append(li);
      return b;
    });
    return [head, ul];
  }

  function goalRow(g) {
    if (!g) return null;
    if (g.kind === 'macro') return [MACRO[g.macro] || 'Macro', AVG[g.cadence] || ''];
    if (g.kind === 'gain') return [str(g.exercise), '+' + num(g.gainKg) + ' kg'];
    if (g.kind === 'bodyweight') { var d = num(g.deltaKg); return ['Weight', (d > 0 ? '+' : '') + d + ' kg']; }
    var title = g.kind === 'check' ? str(g.label) : TITLE[g.kind];
    if (!title) return null;
    if (g.cadence === 'day') return [title, 'daily'];
    if (g.times) return [title, num(g.times) + 'x ' + (PER[g.cadence] || '')];
    return [title, g.kind === 'check' ? '1x ' + (PER[g.cadence] || '') : 'every day'];
  }

  function challenge(d, body) {
    var days = num(d.days);
    var rows = list(d.goals, 12).map(goalRow).filter(Boolean);
    var brought = week(d.p);
    var programName = brought.groups.length ? str(d.p.name) : '';
    stamps([days > 0 && plural(days, 'day'), programName && programName + ' program']);
    var grid = days > 0 && days <= 100 ? dayGrid(days) : null;
    if (rows.length) {
      pledge(rows, grid).forEach(function (node) { body.append(node); });
    }
    if (programName) {
      body.append(el('h2', 'block-title', 'The program: ' + programName));
      brought.groups.forEach(function (g) { body.append(g); });
    }
  }

  function setsText(sets) {
    var groups = [];
    list(sets, 15).forEach(function (s) {
      var reps = num(s && s[0]);
      var kind = s && s[1] === 'W' ? 'warm-up' : s && s[1] === 'F' ? 'failure' : '';
      var last = groups[groups.length - 1];
      if (last && last.kind === kind && last.reps === reps) last.n += 1;
      else groups.push({ n: 1, reps: reps, kind: kind });
    });
    return groups.map(function (g) {
      if (g.kind === 'failure') return g.n + ' x failure';
      var text = g.reps ? g.n + ' x ' + g.reps : plural(g.n, 'set');
      return g.kind ? text + ' ' + g.kind : text;
    }).join(', ');
  }

  function group(title, side, lines) {
    var box = el('section', 'group');
    var head = el('div', 'group-head');
    head.append(el('h3', '', title), el('span', '', side));
    var ul = el('ul');
    lines.forEach(function (line) {
      var li = el('li');
      li.append(el('b', '', line[0]));
      if (line[1]) li.append(el('span', '', line[1]));
      ul.append(li);
    });
    box.append(head, ul);
    return box;
  }

  function week(d) {
    var workouts = list(d && d.workouts, 21).filter(Boolean).sort(function (a, b) {
      return MON_FIRST.indexOf(num(a.d)) - MON_FIRST.indexOf(num(b.d));
    });
    var exercises = 0;
    var groups = workouts.map(function (w) {
      var lines = list(w.e, 20).filter(Boolean).map(function (e) {
        exercises += 1;
        var rest = num(e.r) ? 'rest ' + num(e.r) : '';
        return [str(e.n), [setsText(e.s), rest].filter(Boolean).join(' · ')];
      });
      return group(str(w.n), WEEKDAYS[num(w.d)] || '', lines);
    });
    return { groups: groups, exercises: exercises };
  }

  function program(d, body) {
    var own = week(d);
    stamps([own.groups.length && plural(own.groups.length, 'workout') + ' a week', own.exercises && plural(own.exercises, 'exercise')]);
    if (!own.groups.length) return;
    body.append(el('h2', 'block-title', 'The week'));
    own.groups.forEach(function (g) { body.append(g); });
  }

  function eaten(ings, foods) {
    var sum = { kcal: 0, protein: 0, exact: true, lines: [] };
    list(ings, 30).forEach(function (ing) {
      var food = foods[num(ing && ing[0])];
      if (!food || !Array.isArray(food.b) || !Array.isArray(food.m)) { sum.exact = false; return; }
      var amount = num(ing[1]);
      var unit = str(ing[2], 12);
      if (unit && unit !== food.b[1]) sum.exact = false;
      else if (num(food.b[0]) > 0) {
        sum.kcal += (amount / num(food.b[0])) * num(food.m[0]);
        sum.protein += (amount / num(food.b[0])) * num(food.m[1]);
      }
      sum.lines.push([str(food.n), round(amount) + ' ' + (unit || str(food.b[1], 12))]);
    });
    return sum;
  }

  function meal(d, body) {
    var sum = eaten(d.i, list(d.foods, 30));
    stamps([
      sum.lines.length && plural(sum.lines.length, 'food'),
      sum.exact && Math.round(sum.kcal) + ' kcal',
      sum.exact && Math.round(sum.protein) + ' g protein'
    ]);
    if (!sum.lines.length) return;
    var ul = el('ul', 'rows');
    sum.lines.forEach(function (line) {
      var li = el('li');
      li.append(el('span', 'what', line[0]), el('span', 'when', line[1]));
      ul.append(li);
    });
    body.append(el('h2', 'block-title', 'The foods'), ul);
  }

  function mealPlan(d, body) {
    var foods = list(d.foods, 80);
    var totals = [];
    var groups = list(d.days, 7).map(function (day, n) {
      var kcal = 0, protein = 0, exact = true;
      var lines = list(day, 8).filter(Boolean).map(function (m) {
        var sum = eaten(m.i, foods);
        kcal += sum.kcal;
        protein += sum.protein;
        exact = exact && sum.exact;
        return [str(m.n), sum.lines.map(function (line) { return line[1] + ' ' + line[0]; }).join(', ')];
      });
      if (exact) totals.push([kcal, protein]);
      var side = exact ? Math.round(kcal) + ' kcal · ' + Math.round(protein) + ' g protein' : '';
      return group('Day ' + (n + 1), side, lines);
    });
    var avg = function (i) { return Math.round(totals.reduce(function (sum, t) { return sum + t[i]; }, 0) / totals.length); };
    stamps([
      groups.length && plural(groups.length, 'day'),
      totals.length && 'about ' + avg(0) + ' kcal a day',
      totals.length && avg(1) + ' g protein'
    ]);
    groups.forEach(function (g) { body.append(g); });
  }

  function bytesOf(b64url) {
    var b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function inflate(bytes) {
    var reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    var chunks = [], total = 0;
    for (;;) {
      var r = await reader.read();
      if (r.done) break;
      total += r.value.length;
      if (total > MAX_BYTES) { reader.cancel(); throw new Error('too big'); }
      chunks.push(r.value);
    }
    var all = new Uint8Array(total), at = 0;
    chunks.forEach(function (c) { all.set(c, at); at += c.length; });
    return new TextDecoder().decode(all);
  }

  var query = new URLSearchParams(location.search);
  var slug = document.body.dataset.slug;
  var hashBy = slug ? str(new URLSearchParams(location.hash.slice(1)).get('by'), 30) : '';
  var payload = (slug ? document.body.dataset.payload : location.hash.slice(1) || query.get('p') || '').trim();
  if (!/^[A-Za-z0-9_-]{1,4096}$/.test(payload)) return broken();
  if (query.has('card')) document.body.classList.add('is-card');

  if (ANDROID) {
    var byPart = hashBy ? 'by=' + encodeURIComponent(hashBy) : '';
    var target = slug ? 'whitearc.app/s/' + slug + '/' + (byPart && '?' + byPart) : 'whitearc.app/s?p=' + payload;
    var referrer = slug ? 's=' + slug + (byPart && '&' + byPart) : 'p=' + payload;
    var install = PLAY + '&referrer=' + encodeURIComponent(referrer);
    $('get').href = 'intent://' + target +
      '#Intent;scheme=https;package=com.whitearc.app;S.browser_fallback_url=' + encodeURIComponent(install) + ';end';
    $('get-label').textContent = 'Open in WhiteArc';
    $('get-sub').textContent = 'Fully free · no ads · no account';
    $('scheme').href = 'whitearc://s?p=' + payload;
    $('help').hidden = false;
  }

  if (typeof DecompressionStream === 'undefined') return;
  inflate(bytesOf(payload)).then(function (text) {
    var data = JSON.parse(text);
    if (!data || typeof data.v !== 'number' || typeof data.k !== 'string') throw new Error('shape');
    var kind = Object.prototype.hasOwnProperty.call(KIND, data.k) ? KIND[data.k] : null;
    if (data.v > 1 || !kind) return tooNew();
    var name = str(data.d && data.d.name);
    if (data.v !== 1 || !name) throw new Error('shape');
    var by = str(data.by, 30) || hashBy;
    hero(by ? by + ' ' + (kind.called || 'invited you') : kind.cold || 'You are invited', '', '');
    ask(name, kind.word);
    if (ANDROID) $('get-label').textContent = kind.start;
    kind.render(data.d, $('body'));
  }).catch(broken);
})();
