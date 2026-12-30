/*!
 * power-branch-card 1.4.0
 * Live power flow for Home Assistant with any number of devices branching off Home.
 * https://github.com/rickboy/ha-power-branch-card
 * MIT licence
 */
(function () {
  const PAL = ['#d4c94a', '#c2509f', '#9b59b6', '#4fc3b8', '#5b9bd5', '#e08a4f', '#7cb342', '#e57373', '#7986cb', '#4db6ac'];
  const SUN = ['#ffb74d', '#ffd54f', '#ff8a65', '#ffe082', '#ffa726', '#ffab91'];
  const C = {
    solar: 'var(--energy-solar-color,#ff9800)', grid: 'var(--energy-grid-consumption-color,#488fc2)',
    ret: 'var(--energy-grid-return-color,#8353d1)', bin: 'var(--energy-battery-in-color,#f06292)',
    bout: 'var(--energy-battery-out-color,#4db6ac)', other: '#8a8a8a'
  };
  const LABELS = {
    title: 'Title', home: 'Total house load', solar: 'Solar', grid: 'Grid', battery: 'Battery', entity: 'Power sensor', name: 'Name',
    import: 'Or: import sensor', export: 'Export sensor', charge: 'Or: charging sensor', discharge: 'Discharging sensor',
    positive: 'A positive reading means', state_of_charge: 'State of charge', devices: 'Devices', untracked: 'Show untracked power', animate: 'Moving dots', fill: 'Fill circles with colour', tap_action: 'Tap action', sources: 'Arrays (shown above Solar)', color: 'Colour', home_color: 'Home circle colour',
    max_power: 'Power at full dot speed', slowest: 'Dot trip time near zero power', fastest: 'Dot trip time at full speed'
  };
  const NS = 'http://www.w3.org/2000/svg', ROW = 46;
  const STYLE = ':host{display:block}ha-card{padding:12px 12px 14px;overflow:hidden}.t{font-size:var(--ha-card-header-font-size,24px);padding:4px 4px 12px}' +
    '.w{position:relative}svg{position:absolute;inset:0;overflow:visible}path{fill:none;stroke-linecap:round}' +
    '.b{stroke-width:1.2}.d{position:absolute;left:-3px;top:-3px;width:6px;height:6px;border-radius:50%;pointer-events:none}' +
    '.n{position:absolute;box-sizing:border-box;border:2px solid;border-radius:50%;background:var(--card-background-color,#1c1c1c);display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--primary-text-color);font-size:12px;line-height:1.25;cursor:pointer}' +
    '.n ha-icon{--mdc-icon-size:var(--i,22px)}.s ha-icon{--mdc-icon-size:18px}.h{border-width:4px}.f .n{isolation:isolate}.f .n::before{content:"";position:absolute;inset:0;border-radius:50%;background:var(--tint);opacity:.2;z-index:-1}.n b{font-weight:500;white-space:pre;text-align:center}' +
    '.l{position:absolute;font-size:12px;color:var(--secondary-text-color);white-space:nowrap;text-align:center;width:90px}' +
    '.k{position:absolute;right:0;font-size:13px;line-height:17px;cursor:pointer;color:var(--primary-text-color)}.k span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.k .p{color:var(--secondary-text-color);font-variant-numeric:tabular-nums}' +
    '.q{position:absolute;font-size:12px;line-height:15px;text-align:center;cursor:pointer;color:var(--primary-text-color)}.q span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.q .p{color:var(--secondary-text-color);font-variant-numeric:tabular-nums}' +
    '.z{opacity:.5}:focus-visible{outline:2px solid var(--primary-color);outline-offset:2px}@media(prefers-reduced-motion:reduce){.d{display:none}}';
  // Home Assistant's colour picker gives names such as 'deep-purple', which live in theme variables. YAML can also use any CSS colour or [r, g, b].
  const NAMES = 'primary accent red pink purple deep-purple indigo blue light-blue cyan teal green light-green lime yellow amber orange deep-orange brown light-grey grey dark-grey blue-grey black white disabled'.split(' ');
  const colour = v => {
    if (v === undefined || v === null || v === '' || v === 'none' || v === 'default') return undefined;
    const x = Array.isArray(v) ? 'rgb(' + v.join(',') + ')' : NAMES.includes(v) ? 'var(--' + v + '-color' + (v.includes('-') || v === 'primary' || v === 'accent' || v === 'disabled' ? '' : ',' + v) + ')' : String(v);
    if (!CSS.supports('color', x)) throw new Error('"' + v + '" is not a colour');
    return x;
  };
  const el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; if (p) p.appendChild(e); return e; };

  // Works out how much each source sends where, from totals in watts. Same order as Home Assistant's Energy dashboard:
  // import the home can't have used charged the battery; then solar charges, exports and supplies the home.
  const split = (solar, imp, exp, charge, discharge) => {
    const home = Math.max(0, solar + imp + discharge - exp - charge);
    const early = Math.min(charge, Math.max(0, imp - home));
    const sb = Math.min(solar, charge - early), sg = Math.min(solar - sb, exp), bg = Math.min(discharge, exp - sg);
    const gb = early + Math.min(imp - early, charge - early - sb);
    const sh = Math.min(solar - sb - sg, home), bh = Math.min(discharge - bg, home - sh), gh = Math.min(imp - gb, home - sh - bh);
    return { sh, sb, sg, gh, gb, bh, bg };
  };

  const OFF = ['off', 'false', 'no', 'disconnected', 'not_connected', 'unplugged'];

  class PowerBranchCard extends HTMLElement {
    setConfig(c) {
      if (!c.home) throw new Error('home: set the entity for total house load');
      const list = (c.devices || []).map((d, i) => { const o = Object.assign({}, typeof d === 'string' ? { entity: d } : d); o.color = colour(o.color) || PAL[i % PAL.length]; return o; });
      list.forEach(d => {
        if (d.parent && !list.some(p => p !== d && p.name === d.parent)) throw new Error('No device named "' + d.parent + '" to use as parent');
        if (!d.entity && !list.some(k => k.parent && k.parent === d.name)) throw new Error('Device "' + (d.name || '?') + '" needs an entity, or children');
      });
      const num = (k, d) => { const v = c[k] === undefined ? d : Number(c[k]); if (!(v > 0)) throw new Error(k + ' must be a number above 0'); return v; };
      this._max = num('max_power', 8000); this._slow = num('slowest', 1.5); this._fast = num('fastest', 0.375);
      this._rows = [];
      const walk = (p, depth) => list.filter(d => (d.parent || '') === p).forEach(d => {
        this._rows.push({ d: d, depth: depth, up: this._rows.find(x => p && x.d.name === p) });
        if (d.name) walk(d.name, depth + 1);
      });
      walk('', 0);
      if (this._rows.length < list.length) throw new Error('Device parents form a loop');
      if (c.untracked !== false) this._rows.push({ d: { name: 'Untracked', icon: 'mdi:help', color: C.other }, depth: 0, other: true });
      const arrays = ((c.solar && c.solar.sources) || []).map((d, i) => { const o = Object.assign({}, typeof d === 'string' ? { entity: d } : d); o.color = colour(o.color) || SUN[i % SUN.length]; return o; });
      arrays.forEach(d => { if (!d.entity) throw new Error('Solar source "' + (d.name || '?') + '" needs an entity'); });
      this._src = arrays.map(d => ({ d: d }));
      const used = (o, keys) => (o && keys.some(k => o[k]) ? o : undefined);
      this._c = Object.assign({}, c, { solar: arrays.length ? c.solar : used(c.solar, ['entity']), grid: used(c.grid, ['entity', 'import', 'export']), battery: used(c.battery, ['entity', 'charge', 'discharge']) });
      // A colour set on a circle replaces its split ring. It also follows that source's line to Home and its share of other rings.
      const own = this._own = { solar: colour(c.solar && c.solar.color), grid: colour(c.grid && c.grid.color), battery: colour(c.battery && c.battery.color), home: colour(c.home_color || c.home.color) };
      this._pal = Object.assign({}, C, own.solar && { solar: own.solar }, own.grid && { grid: own.grid }, own.battery && { bout: own.battery });
      this._sig = ''; this._w = 0;
      if (this._hass) this._draw();
    }
    set hass(h) { this._hass = h; this._draw(); }
    connectedCallback() {
      this._ro = this._ro || new ResizeObserver(() => this._draw());
      this._ro.observe(this);
      this._io = this._io || new IntersectionObserver(es => this._show(es[es.length - 1].isIntersecting));
      this._io.observe(this);
    }
    disconnectedCallback() {
      if (this._ro) { this._ro.disconnect(); this._io.disconnect(); }
      this._show(false); // otherwise the dots keep running after the card has gone
    }
    _show(seen) {
      this._seen = seen;
      if (this._f) Object.values(this._f).concat(this._rows.map(o => o.f), this._src.map(o => o.f)).forEach(f => f && this._run(f));
    }
    getCardSize() { return Math.ceil((this._height() + (this._src && this._src.length ? 76 : 0)) / 50) + 1; }
    getGridOptions() { return { columns: 12, min_columns: 6 }; }
    _height() { return Math.max(300, (this._rows || []).length * ROW + 8); }

    _watts(id) {
      const s = id && this._hass.states[id], v = s ? parseFloat(s.state) : NaN;
      if (!isFinite(v)) return null;
      return v * ({ kW: 1000, MW: 1e6, mW: 0.001 }[s.attributes.unit_of_measurement] || 1);
    }
    // Reads grid or battery as [into the house, out of the house], from separate sensors or one signed sensor. null = no reading.
    _pair(o, inKey, outKey, outIsPositive) {
      if (!o) return [0, 0];
      if (o[inKey] || o[outKey]) {
        const a = this._watts(o[inKey]), b = this._watts(o[outKey]);
        return a === null && b === null ? null : [Math.max(0, a || 0), Math.max(0, b || 0)];
      }
      const v = this._watts(o.entity), x = outIsPositive ? -v : v;
      return v === null ? null : [Math.max(0, x), Math.max(0, -x)];
    }
    _fmt(w) {
      if (w === null) return 'n/a';
      return Math.abs(w) >= 1000 ? (w / 1000).toFixed(1) + ' kW' : Math.round(w) + ' W';
    }
    // o is the circle's settings. Without a tap action, a tap opens the sensor. Actions go to Home Assistant's own handler.
    _tap(e, o) {
      const has = k => o[k] && o[k].action && o[k].action !== 'none', off = o.tap_action && o.tap_action.action === 'none';
      if (!(has('tap_action') || has('hold_action') || has('double_tap_action') || (o.entity && !off))) { e.style.cursor = 'default'; return; }
      const send = (type, detail) => this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail: detail }));
      const act = kind => {
        const a = o[kind + '_action'];
        if (has(kind + '_action')) send('hass-action', { action: kind, config: Object.assign({}, o, { entity: a.entity || o.entity }) });
        else if (kind === 'tap' && !off && o.entity) send('hass-more-info', { entityId: o.entity });
      };
      let hold, held = false, wait;
      e.tabIndex = 0; e.setAttribute('role', 'button');
      if (has('hold_action')) {
        e.onpointerdown = () => { held = false; clearTimeout(hold); hold = setTimeout(() => { held = true; act('hold'); }, 500); };
        e.onpointerup = e.onpointerleave = e.onpointercancel = () => clearTimeout(hold);
        e.oncontextmenu = ev => ev.preventDefault();
        e.style.touchAction = 'manipulation';
      }
      e.onclick = () => {
        if (held) { held = false; return; }
        if (!has('double_tap_action')) { act('tap'); return; }
        if (wait) { clearTimeout(wait); wait = 0; act('double_tap'); } else wait = setTimeout(() => { wait = 0; act('tap'); }, 250);
      };
      e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act('tap'); } };
    }
    _node(x, y, rad, color, icon, conf, cls) {
      const n = el('div', 'n ' + cls, this._wrap);
      n.style.cssText = 'left:' + (x - rad) + 'px;top:' + (y - rad) + 'px;width:' + 2 * rad + 'px;height:' + 2 * rad + 'px;border-color:' + color + ';--tint:' + color;
      el('ha-icon', '', n).setAttribute('icon', icon);
      this._tap(n, conf);
      return n;
    }
    _line(d, color) {
      const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', 'b'); p.style.stroke = color; this._gb.appendChild(p);
      if (this._c.animate === false) return { a: p, c: color };
      // The dot is its own element moved with transforms, so the graphics chip can animate it without redrawing the card.
      const b = el('div', 'd', this._dots), len = p.getTotalLength(), n = Math.max(1, Math.ceil(len / 3)), at = i => p.getPointAtLength(len * i / n), pts = [];
      b.style.background = color;
      for (let i = 0; i <= n; i++) {
        const q = at(i), u = pts[pts.length - 1], v = pts[pts.length - 2];
        // drop points on a straight run, only corners need more than their ends
        if (v && Math.abs((u.x - v.x) * (q.y - v.y) - (u.y - v.y) * (q.x - v.x)) < 0.01) pts.pop();
        pts.push({ x: q.x, y: q.y, i: i });
      }
      const m = b.animate(pts.map(q => ({ offset: q.i / n, transform: 'translate(' + q.x.toFixed(2) + 'px,' + q.y.toFixed(2) + 'px)' })), { duration: 1000, iterations: Infinity });
      m.pause(); this._all.push(m); b.style.visibility = 'hidden';
      return { a: p, b: b, c: color, m: m };
    }
    _build(w) {
      const C = this._pal, own = this._own, c = this._c, z = this._z = Math.min(1, Math.max(0, (w - 340) / 110)), R = this._R = 31 + 5 * z, r = 15 + 2 * z, IND = 27 + 2 * z;
      if (!this.shadowRoot) this.attachShadow({ mode: 'open' });
      const st = 64 + 24 * z, x0 = R + 2, x1 = c.grid ? x0 + st : x0, x2 = c.grid || c.solar || c.battery ? x1 + (c.solar || c.battery ? st : 0) : x0;
      const X = { g: x0, s: x1, h: x2 }, lx = X.h + R + r + 26 + 20 * z;
      // Solar arrays sit in a row above Solar. They use spare height if they fit beside the devices, otherwise the card grows.
      const base = this._height(), src = this._src, ns = src.length, gap = ns > 1 ? Math.min(62 + 10 * z, (w - 60) / (ns - 1)) : 0, span = gap * (ns - 1);
      const left = Math.max(30, Math.min(X.s - span / 2, w - 30 - span)), beside = left + span + 34 < lx - r - 14;
      const spare = base / 2 - 98 - R, band = !ns ? 0 : beside ? Math.max(0, 94 - spare) : 88, H = base + band, m = band + base / 2, ys = m - 98, yb = m + 98;
      (this._all || []).forEach(m => m.cancel()); this._all = []; // dots from the previous layout
      const root = this.shadowRoot; root.textContent = '';
      el('style', '', root).textContent = STYLE;
      const card = el('ha-card', '', root);
      if (c.title) el('div', 't', card).textContent = c.title;
      const wrap = this._wrap = el('div', c.fill ? 'w f' : 'w', card); wrap.style.height = H + 'px';
      if (this._k < 1) wrap.style.cssText += ';width:' + w + 'px;transform-origin:0 0;transform:scale(' + this._k + ');margin-bottom:' + H * (this._k - 1) + 'px';
      this._svg = document.createElementNS(NS, 'svg'); this._svg.setAttribute('width', '100%'); this._svg.setAttribute('height', H); wrap.appendChild(this._svg);
      this._svg.appendChild(this._gb = document.createElementNS(NS, 'g')); this._dots = el('div', '', wrap); // lines, then dots, then circles
      const solar = c.solar, grid = c.grid, bat = c.battery, F = this._f = {}, V = this._v = {};
      const big = (key, x, y, color, icon, conf, name, ly, side) => {
        const n = this._node(x, y, R, color, conf.icon || icon, conf, key === 'home' ? 'h' : '');
        V[key] = el('b', '', n);
        const l = el('div', 'l', wrap); l.textContent = conf.name || name; l.style.cssText = side ? 'left:0;width:' + Math.max(0, x - R - 6) + 'px;text-align:right;overflow:hidden;text-overflow:ellipsis;top:' + (y - 9) + 'px' : 'left:' + (x - 45) + 'px;top:' + ly + 'px';
        return n;
      };
      const S = [X.s, ys], G = [X.g, m], B = [X.s, yb];
      // every line: straight run, one 12px corner, straight run, touching both circles
      const e = Math.sqrt(R * R - 144) - 1, q = R - 1, xr = S[0] + 12, xl = S[0] - 12, yu = m - 12, yd = m + 12;
      const add = (k, pts, col) => { F[k] = this._line(this._path(pts), col); };
      if (solar) add('sh', [[xr, ys + e], [xr, yu], [X.h - e, yu]], C.solar);
      if (solar && bat) add('sb', [[S[0], ys + q], [S[0], yb - q]], C.bin);
      if (solar && grid) add('sg', [[xl, ys + e], [xl, yu], [X.g + e, yu]], C.ret);
      if (grid) add('gh', [[X.g + q, m], [X.h - q, m]], C.grid);
      if (grid && bat) {
        const pts = [[X.g + e, yd], [xl, yd], [xl, yb - e]];
        add('gb', pts, C.grid); add('bg', pts.slice().reverse(), C.ret);
      }
      if (bat) add('bh', [[xr, yb - e], [xr, yd], [X.h - e, yd]], C.bout);
      src.forEach((o, i) => {
        o.x = left + i * gap; o.y = beside ? ys - R - 43 : 51;
        const bus = o.y + r + 15, pts = Math.abs(o.x - X.s) < 1 ? [[X.s, o.y + r - 1], [X.s, ys - q]] : [[o.x, o.y + r - 1], [o.x, bus], [X.s, bus], [X.s, ys - q]];
        o.f = this._line(this._path(pts), o.d.color);
        if (o.f.m) o.f.m.currentTime = i * 370 % 1000;
      });
      const top = m - this._rows.length * ROW / 2 + ROW / 2;
      this._rows.forEach((o, i) => { o.x = lx + o.depth * IND; o.y = top + i * ROW; });
      this._rows.forEach(o => {
        const u = o.up, ex = o.x - r + 1, hx = X.h + q, t = (hx + ex) / 2;
        o.f = this._line(this._path(u ? [[u.x, u.y + r - 1], [u.x, o.y], [ex, o.y]] : [[hx, m], [t, m], [t, o.y], [ex, o.y]]), o.d.color);
        o.f.low = o.other;
        if (o.f.m) o.f.m.currentTime = (o.y - top) / ROW * 370 % 1000; // stagger dots on the shared stretch
      });
      if (solar) big('solar', S[0], S[1], C.solar, 'mdi:solar-power', solar, 'Solar', ys - R - 18, ns);
      if (grid) big('grid', G[0], G[1], own.grid || C.grid, 'mdi:transmission-tower', Object.assign({}, grid, { entity: grid.import || grid.export || grid.entity }), 'Grid', m + R + 3);
      if (bat) { this._bn = big('battery', B[0], B[1], own.battery || C.bin, 'mdi:battery-high', Object.assign({}, bat, { entity: bat.charge || bat.discharge || bat.entity }), 'Battery', yb + R + 3); if (z < 0.6) { this._bn.style.fontSize = '10.5px'; this._bn.style.setProperty('--i', '18px'); } }
      big('home', X.h, m, own.home || C.solar, 'mdi:home', c.home.entity ? c.home : { entity: c.home }, 'Home', m + R + 3);
      src.forEach(o => {
        const st = this._hass.states[o.d.entity], wide = Math.min(90, (gap || 90) - 3);
        o.n = this._node(o.x, o.y, r, o.d.color, o.d.icon || 'mdi:solar-panel', o.d, 's');
        o.t = el('div', 'q', wrap); o.t.style.cssText = 'left:' + (o.x - wide / 2) + 'px;width:' + wide + 'px;top:' + (o.y - r - 33) + 'px';
        const a = el('span', '', o.t); a.textContent = a.title = o.d.name || (st && st.attributes.friendly_name) || o.d.entity; o.p = el('span', 'p', o.t);
        this._tap(o.t, o.d); o.t.removeAttribute('tabindex');
      });
      this._rows.forEach(o => {
        const st = o.d.entity && this._hass.states[o.d.entity], nm = o.d.name || (st && st.attributes.friendly_name) || o.d.entity;
        o.n = this._node(o.x, o.y, r, o.d.color, o.d.icon || (st && st.attributes.icon) || 'mdi:power-socket-au', o.d, 's');
        o.t = el('div', 'k', wrap); o.t.style.cssText = 'left:' + (o.x + r + 6) + 'px;top:' + (o.y - 17) + 'px';
        const a = el('span', '', o.t); a.textContent = a.title = nm; o.p = el('span', 'p', o.t);
        this._tap(o.t, o.d); o.t.removeAttribute('tabindex');
      });
    }
    _path(p) {
      let d = 'M' + p[0];
      for (let i = 1; i < p.length - 1; i++) {
        const [x, y] = p[i], [ax, ay] = p[i - 1], [bx, by] = p[i + 1], a = Math.hypot(x - ax, y - ay), b = Math.hypot(bx - x, by - y);
        const c = Math.min(12, i > 1 ? a / 2 : a, i < p.length - 2 ? b / 2 : b);
        if (c >= 0.5) d += 'L' + (x - (x - ax) / a * c) + ' ' + (y - (y - ay) / a * c) + 'Q' + x + ' ' + y + ' ' + (x + (bx - x) / b * c) + ' ' + (y + (by - y) / b * c);
      }
      return d + 'L' + p[p.length - 1];
    }
    // Dots only run while their line is in use and the card is on screen.
    _run(f) {
      const go = !!(f.on && this._seen !== false);
      if (f.m && f.go !== go) { f.go = go; if (go) f.m.play(); else f.m.pause(); }
    }
    _flow(f, w) {
      if (!f) return;
      const on = w >= 1;
      if (f.on !== on) { f.on = on; if (on && !f.low) this._gb.appendChild(f.a); else this._gb.prepend(f.a); }
      f.a.style.stroke = on ? f.c : 'var(--secondary-text-color)'; f.a.style.opacity = on ? 1 : 0.35;
      if (!f.m) return;
      // seconds per trip run from slowest (near 0 W) to fastest (max_power and above); changing the rate keeps the dot's position
      const rate = 1 / (this._slow - (this._slow - this._fast) * Math.min(1, w / this._max));
      if (on && Math.abs(rate / (f.rate || 1e9) - 1) > 0.01) { f.rate = rate; f.m.updatePlaybackRate(rate); }
      if (f.live !== on) { f.live = on; f.b.style.visibility = on ? '' : 'hidden'; }
      this._run(f);
    }
    // Colours a circle by its shares: clockwise from 3 o'clock, in the order given. plain is used when there is nothing to share out.
    // solid is a colour the user chose, shown instead of the shares.
    _ring(n, parts, plain, solid) {
      const used = parts.filter(p => p[1] > 0), total = used.reduce((a, p) => a + p[1], 0), face = 'var(--card-background-color,#1c1c1c)';
      let at = 0;
      const stops = solid ? [solid + ' 0% 100%'] : total > 0 ? used.map(p => { const from = at; at += p[1] / total * 100; return p[2] + ' ' + from + '% ' + at + '%'; }) : [plain + ' 0% 100%'];
      n.style.borderColor = 'transparent';
      n.style.background = 'linear-gradient(' + face + ',' + face + ') padding-box,conic-gradient(from 90deg,' + stops.join(',') + ') border-box';
      n.style.setProperty('--tint', solid ? solid : total > 0 ? used.reduce((a, p) => (p[1] > a[1] ? p : a))[2] : plain);
      n.title = used.map(p => p[0] + ' ' + Math.round(p[1] / total * 100) + '%').join(', ');
    }
    _draw() {
      const C = this._pal, own = this._own;
      if (!this._hass || !this._c || !this.isConnected) return;
      const room = (this.clientWidth || 420) - 24, w = Math.max(340, room, 60 + 40 * (this._src.length - 1)); // if there isn't room, shrink the drawing to fit
      if (room !== this._w) { this._w = room; this._k = room / w; this._sig = ''; }
      const c = this._c, home = c.home.entity || c.home;
      const gc = c.grid || {}, bt = c.battery || {};
      const ids = [home, c.solar && c.solar.entity, gc.entity, gc.import, gc.export, bt.entity, bt.charge, bt.discharge, bt.state_of_charge].concat(this._rows.map(o => o.d.entity), this._rows.map(o => o.d.connected), this._src.map(o => o.d.entity));
      const sig = ids.map(i => i && this._hass.states[i] ? this._hass.states[i].state : '').join('|');
      if (sig === this._sig) return;
      if (this._sig === '') this._build(w);
      this._sig = sig;
      const pos = v => Math.max(0, v || 0), V = this._v, F = this._f;
      this._src.forEach(o => { o.w = this._watts(o.d.entity); });
      const known = this._src.filter(o => o.w !== null);
      const s = !c.solar ? 0 : c.solar.entity ? this._watts(c.solar.entity) : known.length ? known.reduce((a, o) => a + pos(o.w), 0) : null;
      const g = this._pair(c.grid, 'import', 'export', gc.positive === 'export'), b = this._pair(c.battery, 'discharge', 'charge', bt.positive !== 'discharge');
      const h = this._watts(home), [gi, ge] = g || [0, 0], [bd, bc] = b || [0, 0];
      const flows = split(pos(s), gi, ge, bc, bd), bg = flows.bg;
      Object.keys(flows).forEach(k => this._flow(F[k], flows[k]));
      if (F.gb) { F.gb.a.style.display = bg >= 1 ? 'none' : ''; F.bg.a.style.display = bg >= 1 ? '' : 'none'; }
      if (V.solar) V.solar.textContent = this._fmt(s);
      this._src.forEach(o => {
        o.p.textContent = this._fmt(o.w); this._flow(o.f, pos(o.w));
        const z = !(o.w >= 1) ? 'add' : 'remove'; o.n.classList[z]('z'); o.t.classList[z]('z');
      });
      const both = (x, up, y, down, ok) => !ok ? 'n/a' : [[x, up], [y, down]].filter(p => p[0] >= 1).map(p => p[1] + ' ' + this._fmt(p[0])).join('\n') || '0 W';
      if (V.grid) { V.grid.textContent = both(ge, '\u2190', gi, '\u2192', g); this._ring(V.grid.parentNode, ge > gi ? [['Battery', flows.bg, C.bout], ['Solar', flows.sg, C.solar]] : [], ge > gi ? C.ret : C.grid, own.grid); }
      if (V.battery) {
        const q = c.battery.state_of_charge && this._hass.states[c.battery.state_of_charge], soc = q ? parseFloat(q.state) : NaN;
        V.battery.textContent = both(bc, '\u2193', bd, '\u2191', b);
        const tone = own.battery || (bd > bc ? C.bout : C.bin); this._bn.style.borderColor = tone; this._bn.style.setProperty('--tint', tone);
        if (isFinite(soc)) {
          if (!V.soc) { V.soc = el('span', '', this._bn); this._bn.insertBefore(V.soc, V.battery); }
          V.soc.textContent = Math.round(soc) + '%';
          const t = Math.round(soc / 10) * 10;
          if (!c.battery.icon) this._bn.querySelector('ha-icon').setAttribute('icon', t >= 100 ? 'mdi:battery' : t < 10 ? 'mdi:battery-outline' : 'mdi:battery-' + t);
        }
      }
      V.home.textContent = this._fmt(h);
      this._ring(V.home.parentNode, [['Grid', flows.gh, C.grid], ['Battery', flows.bh, C.bout], ['Solar', flows.sh, C.solar]], C.grid, own.home);
      for (let i = this._rows.length - 1; i >= 0; i--) {
        const o = this._rows[i];
        if (o.other) continue;
        const kids = this._rows.filter(x => x.up === o && x.w !== null);
        o.w = o.d.entity ? this._watts(o.d.entity) : kids.length ? kids.reduce((a, x) => a + x.w, 0) : null;
      }
      const listed = this._rows.filter(o => !o.up && !o.other).reduce((a, o) => a + pos(o.w), 0);
      this._rows.forEach(o => {
        if (o.other) o.w = h === null ? null : Math.max(0, h - listed);
        const pct = o.w !== null && h ? o.w / h * 100 : NaN;
        o.p.textContent = this._fmt(o.w) + (!o.up && this._z > 0.6 && pct >= 1 ? ' \u00b7 ' + Math.min(100, Math.round(pct)) + '%' : '');
        this._flow(o.f, pos(o.w));
        // unplugged: only when the sensor says so and nothing is flowing
        const cs = o.d.connected && this._hass.states[o.d.connected], out = !!cs && OFF.includes(String(cs.state).toLowerCase()) && !(o.w >= 1);
        if (out) o.p.textContent = 'Unplugged';
        o.f.a.style.strokeDasharray = out ? '3 4' : '';
        const z = !(o.w >= 1) ? 'add' : 'remove'; o.n.classList[z]('z'); o.t.classList[z]('z');
      });
    }
    static get split() { return split; }
    static getStubConfig() { return { home: '', devices: [] }; }
    static getConfigForm() {
      const p = { entity: { filter: { device_class: 'power' } } };
      const src = (name, extra) => ({ name: name, type: 'expandable', schema: [{ name: 'entity', selector: p }, { name: 'name', selector: { text: {} } }, { name: 'color', selector: { ui_color: {} } }].concat(extra, { name: 'tap_action', selector: { ui_action: {} } }) });
      const dir = o => ({ name: 'positive', selector: { select: { mode: 'dropdown', options: o } } });
      return { schema: [
        { name: 'title', selector: { text: {} } }, { name: 'home', required: true, selector: p }, { name: 'home_color', selector: { ui_color: {} } },
        src('solar', [{ name: 'sources', selector: { object: { multiple: true, label_field: 'name', description_field: 'entity', fields: {
          name: { label: 'Name', selector: { text: {} } }, entity: { label: 'Power sensor', required: true, selector: p }, icon: { label: 'Icon', selector: { icon: {} } }, color: { label: 'Colour', selector: { ui_color: {} } }, tap_action: { label: 'Tap action', selector: { ui_action: {} } } } } } }]), src('grid', [dir(['import', 'export']), { name: 'import', selector: p }, { name: 'export', selector: p }]),
        src('battery', [dir(['charge', 'discharge']), { name: 'charge', selector: p }, { name: 'discharge', selector: p }, { name: 'state_of_charge', selector: { entity: { filter: { device_class: 'battery' } } } }]),
        { name: 'devices', selector: { object: { multiple: true, label_field: 'name', description_field: 'entity', fields: {
          name: { label: 'Name', selector: { text: {} } }, entity: { label: 'Power sensor', selector: p }, icon: { label: 'Icon', selector: { icon: {} } }, color: { label: 'Colour', selector: { ui_color: {} } },
          parent: { label: 'Parent device name (blank = Home)', selector: { text: {} } }, connected: { label: 'Plugged-in sensor', selector: { entity: { filter: { domain: ['binary_sensor', 'input_boolean', 'switch', 'sensor'] } } } },
          tap_action: { label: 'Tap action', selector: { ui_action: {} } } } } } },
        { name: 'untracked', default: true, selector: { boolean: {} } }, { name: 'animate', default: true, selector: { boolean: {} } }, { name: 'fill', default: false, selector: { boolean: {} } },
        { name: 'max_power', default: 8000, selector: { number: { min: 100, max: 100000, step: 100, mode: 'box', unit_of_measurement: 'W' } } },
        { name: 'slowest', default: 1.5, selector: { number: { min: 0.1, max: 20, step: 0.1, mode: 'box', unit_of_measurement: 's' } } },
        { name: 'fastest', default: 0.375, selector: { number: { min: 0.1, max: 20, step: 'any', mode: 'box', unit_of_measurement: 's' } } }],
      computeLabel: f => LABELS[f.name] };
    }
  }
  if (!customElements.get('power-branch-card')) {
    customElements.define('power-branch-card', PowerBranchCard);
    (window.customCards = window.customCards || []).push({ type: 'power-branch-card', name: 'Power Branch Card', description: 'Live power flow with any number of devices', preview: false, documentationURL: 'https://github.com/rickboy/ha-power-branch-card' });
  }
})();
