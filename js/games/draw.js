/* ارسم ولوّن — لوح رسم مع دلو تلوين ورسومات جاهزة */
(function () {
  'use strict';
  const L = window.L, h = L.h;
  const COLORS = ['#16132E', '#D63B3B', '#F07F2F', '#F5B82E', '#7CC243', '#1FA58C', '#4BA3F5', '#8C6FE8', '#E86AA6', '#8B5A3C', '#FFFFFF'];
  const STAMPS = ['⭐', '❤️', '🌸', '🦋', '🐱', '🚗', '🌈', '☀️', '🐟', '🎈'];

  /* رسومات جاهزة للتلوين (خطوط فقط) */
  const TEMPLATES = {
    house(c, W, H) {
      const s = Math.min(W, H) / 10, x = W / 2, y = H / 2 + s;
      c.beginPath(); c.rect(x - 3 * s, y - 2.5 * s, 6 * s, 4.5 * s);
      c.moveTo(x - 3.6 * s, y - 2.5 * s); c.lineTo(x, y - 5.5 * s); c.lineTo(x + 3.6 * s, y - 2.5 * s); c.closePath();
      c.rect(x - 0.8 * s, y - 0.2 * s, 1.6 * s, 2.2 * s);
      c.rect(x - 2.5 * s, y - 1.8 * s, 1.3 * s, 1.2 * s); c.rect(x + 1.2 * s, y - 1.8 * s, 1.3 * s, 1.2 * s);
      c.moveTo(x + 2.8 * s, y - 6.2 * s); c.arc(x + 2.2 * s, y - 6.2 * s, 0.6 * s, 0, Math.PI * 2);
      c.stroke();
      c.beginPath(); c.arc(W * 0.15, H * 0.12, s * 0.9, 0, Math.PI * 2); c.stroke();
    },
    fish(c, W, H) {
      const s = Math.min(W, H) / 10, x = W / 2, y = H / 2;
      c.beginPath(); c.ellipse(x, y, 3.2 * s, 2 * s, 0, 0, Math.PI * 2);
      c.moveTo(x + 3 * s, y); c.lineTo(x + 5 * s, y - 1.6 * s); c.lineTo(x + 5 * s, y + 1.6 * s); c.closePath();
      c.moveTo(x - 1.6 * s, y - 0.5 * s); c.arc(x - 1.9 * s, y - 0.5 * s, 0.32 * s, 0, Math.PI * 2);
      c.moveTo(x - 0.3 * s, y - 1.95 * s); c.quadraticCurveTo(x + 0.6 * s, y - 3.4 * s, x + 1.6 * s, y - 1.6 * s);
      c.moveTo(x + 0.2 * s, y - 1.6 * s); c.quadraticCurveTo(x + 0.6 * s, y, x + 0.2 * s, y + 1.6 * s);
      c.stroke();
      [[-3.6, 2.6, 0.5], [-4.2, 3.6, 0.35], [3.6, -3.4, 0.45]].forEach(([dx, dy, r]) => { c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); c.stroke(); });
    },
    flower(c, W, H) {
      const s = Math.min(W, H) / 10, x = W / 2, y = H / 2 - s;
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        c.beginPath(); c.ellipse(x + Math.cos(a) * 1.9 * s, y + Math.sin(a) * 1.9 * s, 1.3 * s, 0.8 * s, a, 0, Math.PI * 2); c.stroke();
      }
      c.beginPath(); c.arc(x, y, 1 * s, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(x, y + 2.8 * s); c.lineTo(x, y + 6 * s); c.stroke();
      c.beginPath(); c.ellipse(x + 1 * s, y + 4.4 * s, 1 * s, 0.45 * s, -0.5, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.ellipse(x - 1 * s, y + 5 * s, 1 * s, 0.45 * s, 0.5, 0, Math.PI * 2); c.stroke();
    }
  };

  L.register({
    id: 'draw', group: 'kids', icon: '🖍️',
    title: 'ارسم ولوّن',
    blurb: 'لوح رسم وألوان وملصقات، ورسومات جاهزة تلوّنها بالدلو.',
    meta: 'للصغار',
    rules: [
      'اختر لون وارسم بإصبعك.',
      '🪣 الدلو يعبّي المكان المقفول باللون.',
      'الملصقات تحطها بلمسة وحدة.',
      'من «رسمة جاهزة» تطلع لك رسمة تلوّنها، و«احفظ» تنزّل رسمتك صورة.'
    ],
    mount(body) {
      let color = COLORS[1], size = 8, tool = 'pen', stamp = STAMPS[0];
      const cv = h('canvas', { class: 'dcanvas', 'aria-label': 'لوح الرسم' });
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      let dpr = 1, W = 0, Hh = 0, drawing = false, last = null;
      const undo = [];

      function fitCanvas() {
        const r = cv.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        const old = W ? cv.toDataURL() : null;
        W = r.width; Hh = r.height;
        cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, Hh);
        if (old) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0, W, Hh); im.src = old; }
      }
      function snapshot() {
        try { undo.push(ctx.getImageData(0, 0, cv.width, cv.height)); if (undo.length > 15) undo.shift(); } catch (e) { /* ذاكرة */ }
      }
      function pt(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

      function fill(x, y) {
        const px = Math.floor(x * dpr), py = Math.floor(y * dpr);
        const img = ctx.getImageData(0, 0, cv.width, cv.height);
        const d = img.data, w = cv.width, hh = cv.height;
        const i0 = (py * w + px) * 4;
        const t = [d[i0], d[i0 + 1], d[i0 + 2]];
        const n = parseInt(color.slice(1), 16);
        const fc = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
        if (Math.abs(t[0] - fc[0]) + Math.abs(t[1] - fc[1]) + Math.abs(t[2] - fc[2]) < 10) return;
        const tol = 90;
        const same = (i) => Math.abs(d[i] - t[0]) + Math.abs(d[i + 1] - t[1]) + Math.abs(d[i + 2] - t[2]) <= tol;
        const seen = new Uint8Array(w * hh);
        const stack = [px, py];
        while (stack.length) {
          const yy = stack.pop(), xx0 = stack.pop();
          let xx = xx0;
          while (xx >= 0 && !seen[yy * w + xx] && same((yy * w + xx) * 4)) xx--;
          xx++;
          let up = false, down = false;
          while (xx < w && !seen[yy * w + xx] && same((yy * w + xx) * 4)) {
            const k = yy * w + xx, i = k * 4;
            seen[k] = 1; d[i] = fc[0]; d[i + 1] = fc[1]; d[i + 2] = fc[2]; d[i + 3] = 255;
            if (yy > 0) { const ok = !seen[k - w] && same(i - w * 4); if (ok && !up) { stack.push(xx, yy - 1); up = true; } else if (!ok) up = false; }
            if (yy < hh - 1) { const ok = !seen[k + w] && same(i + w * 4); if (ok && !down) { stack.push(xx, yy + 1); down = true; } else if (!ok) down = false; }
            xx++;
          }
        }
        ctx.putImageData(img, 0, 0);
      }

      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const p = pt(e);
        snapshot();
        if (tool === 'fill') { fill(p.x, p.y); L.sound.pop(); return; }
        if (tool === 'stamp') {
          ctx.font = size * 6 + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(stamp, p.x, p.y); L.sound.pop(); return;
        }
        drawing = true; last = p;
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* */ }
        ctx.beginPath(); ctx.fillStyle = tool === 'eraser' ? '#fff' : color;
        ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2); ctx.fill();
      });
      cv.addEventListener('pointermove', (e) => {
        if (!drawing) return;
        const p = pt(e);
        ctx.strokeStyle = tool === 'eraser' ? '#fff' : color;
        ctx.lineWidth = tool === 'eraser' ? size * 2.5 : size;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        last = p;
      });
      const endDraw = () => { drawing = false; };
      cv.addEventListener('pointerup', endDraw);
      cv.addEventListener('pointercancel', endDraw);

      function setTool(t) {
        tool = t;
        L.$$('[data-tool]', root).forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
        stampRow.hidden = t !== 'stamp';
      }
      const colorRow = h('div', { class: 'd-colors', role: 'radiogroup', 'aria-label': 'الألوان' }, COLORS.map((c) =>
        h('button', { type: 'button', class: 'd-color' + (c === color ? ' on' : ''), style: { background: c }, 'aria-label': 'لون', onclick: (e) => {
          color = c; L.$$('.d-color', colorRow).forEach((b) => b.classList.toggle('on', b === e.currentTarget));
          if (tool === 'eraser' || tool === 'stamp') setTool('pen');
        } })));
      const sizeRow = h('div', { class: 'd-sizes' }, [4, 8, 16].map((s) =>
        h('button', { type: 'button', class: 'd-size' + (s === size ? ' on' : ''), 'aria-label': 'حجم الفرشاة ' + s, onclick: (e) => {
          size = s; L.$$('.d-size', sizeRow).forEach((b) => b.classList.toggle('on', b === e.currentTarget));
        } }, h('i', { style: { width: s + 4 + 'px', height: s + 4 + 'px' } }))));
      const stampRow = h('div', { class: 'd-stamps', hidden: true }, STAMPS.map((s) =>
        h('button', { type: 'button', class: 'd-stamp' + (s === stamp ? ' on' : ''), onclick: (e) => {
          stamp = s; L.$$('.d-stamp', stampRow).forEach((b) => b.classList.toggle('on', b === e.currentTarget));
        } }, s)));
      const tools = h('div', { class: 'd-tools' },
        h('button', { type: 'button', class: 'd-tool on', 'data-tool': 'pen', onclick: () => setTool('pen') }, '🖍️', h('small', {}, 'قلم')),
        h('button', { type: 'button', class: 'd-tool', 'data-tool': 'fill', onclick: () => setTool('fill') }, '🪣', h('small', {}, 'دلو')),
        h('button', { type: 'button', class: 'd-tool', 'data-tool': 'stamp', onclick: () => setTool('stamp') }, '⭐', h('small', {}, 'ملصق')),
        h('button', { type: 'button', class: 'd-tool', 'data-tool': 'eraser', onclick: () => setTool('eraser') }, '🧽', h('small', {}, 'ممحاة')),
        h('button', { type: 'button', class: 'd-tool', onclick: () => { const im = undo.pop(); if (im) ctx.putImageData(im, 0, 0); } }, '↩️', h('small', {}, 'تراجع')));
      const actions = h('div', { class: 'btn-row d-actions' },
        h('button', { type: 'button', class: 'btn', onclick: () => {
          const keys = Object.keys(TEMPLATES);
          const k = keys[(keys.indexOf(root.dataset.tpl) + 1) % keys.length];
          root.dataset.tpl = k;
          snapshot();
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, Hh);
          ctx.strokeStyle = '#16132E'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          TEMPLATES[k](ctx, W, Hh);
          setTool('fill');
        } }, '🖼️ رسمة جاهزة'),
        h('button', { type: 'button', class: 'btn', onclick: () => { snapshot(); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, Hh); } }, '🗑️ امسح'),
        h('button', { type: 'button', class: 'btn btn-primary', onclick: () => {
          const a = h('a', { href: cv.toDataURL('image/png'), download: 'رسمتي.png' });
          document.body.append(a); a.click(); a.remove();
          L.toast('حفظنا رسمتك 🎨');
        } }, '💾 احفظ'));

      const root = h('div', { class: 'draw', 'data-tpl': '' }, colorRow, tools, stampRow, sizeRow, cv, actions);
      body.replaceChildren(root);
      requestAnimationFrame(fitCanvas);
      let rt = null;
      const onResize = () => { clearTimeout(rt); rt = setTimeout(fitCanvas, 200); };
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }
  });
})();
