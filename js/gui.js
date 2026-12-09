/* =========================================================================
   gui.js — 由 CONFIG_SCHEMA 自动生成的参数面板（G 键开关）
   ========================================================================= */
(function () {
  'use strict';
  const getK = (o, k) => k.split('.').reduce((a, b) => (a ? a[b] : undefined), o);
  const setK = (o, k, v) => { const p = k.split('.'); const last = p.pop(); p.reduce((a, b) => a[b], o)[last] = v; };

  const GUI = {
    el: null, inputs: {},
    build(schema, cfg, h) {
      const el = document.getElementById('gui');
      this.el = el;
      el.innerHTML = '';
      const head = document.createElement('div');
      head.className = 'gui-head';
      head.innerHTML = '<span>PARAMETERS</span><button data-a="close">×</button>';
      el.appendChild(head);

      const bar = document.createElement('div');
      bar.className = 'gui-bar';
      bar.innerHTML =
        '<label class="btn">Import video<input type="file" accept="video/*" multiple hidden></label>' +
        '<button data-a="export">Export parameters</button><button data-a="reset">Restart observation</button>';
      el.appendChild(bar);
      bar.querySelector('input').addEventListener('change', (e) => { h.onImport(e.target.files); e.target.value = ''; });
      el.addEventListener('click', (e) => {
        const a = e.target.dataset && e.target.dataset.a;
        if (a === 'close') this.toggle(false);
        if (a === 'export') h.onExport();
        if (a === 'reset') h.onReset();
      });

      let box = el;
      for (const s of schema) {
        if (s.group) {
          box = document.createElement('div'); box.className = 'gui-group';
          box.innerHTML = `<div class="gui-title">${s.group}</div>`;
          el.appendChild(box); continue;
        }
        const row = document.createElement('div'); row.className = 'gui-row';
        const lab = document.createElement('label'); lab.textContent = s.label; row.appendChild(lab);
        let inp, out = null;
        const v = getK(cfg, s.key);
        if (s.type === 'bool') {
          inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = !!v;
          inp.addEventListener('change', () => { setK(cfg, s.key, inp.checked); h.onChange(s.key); });
        } else if (s.type === 'select') {
          inp = document.createElement('select');
          for (const o of s.options) { const op = document.createElement('option'); op.value = o; op.textContent = o; inp.appendChild(op); }
          inp.value = v;
          inp.addEventListener('change', () => { setK(cfg, s.key, inp.value); h.onChange(s.key); });
        } else {
          inp = document.createElement('input'); inp.type = 'range';
          inp.min = s.min; inp.max = s.max; inp.step = s.step; inp.value = v;
          out = document.createElement('span'); out.className = 'gui-val'; out.textContent = v;
          inp.addEventListener('input', () => { const n = parseFloat(inp.value); setK(cfg, s.key, n); out.textContent = n; h.onChange(s.key); });
        }
        row.appendChild(inp); if (out) row.appendChild(out);
        box.appendChild(row);
        this.inputs[s.key] = { inp, out, s };
      }
    },
    /* 外部（键盘）修改参数后同步面板 */
    sync(cfg) {
      for (const k in this.inputs) {
        const { inp, out, s } = this.inputs[k]; const v = getK(cfg, k);
        if (s.type === 'bool') inp.checked = !!v;
        else { inp.value = v; if (out) out.textContent = typeof v === 'number' ? +v.toFixed(3) : v; }
      }
    },
    toggle(force) {
      const show = force === undefined ? this.el.classList.contains('hidden') : force;
      this.el.classList.toggle('hidden', !show);
    },
    isOpen() { return this.el && !this.el.classList.contains('hidden'); },
  };
  window.GUI = GUI;
})();
