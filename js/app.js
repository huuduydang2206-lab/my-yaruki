(() => {
      'use strict';
      const STORAGE_KEY = ACCOUNT.key('ngay-thang-planner-v1'); // Keep the same key so old data is not lost
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      let viewYear = today.getFullYear();
      let viewMonth = today.getMonth();
      let selectedDate = new Date(today);
      let store = {};
      let savedNoteRange = null;
      let saveTimer = null;
      let toastTimer = null;
      let undoAction = null;

      try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        store = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
      } catch { store = {}; }

      /* ---------- Utilities ---------- */
      const $ = (id) => document.getElementById(id);
      const pad = (n) => String(n).padStart(2, '0');
      const keyOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
      const parseKey = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
      const cap = (s) => s.charAt(0).toLocaleUpperCase('vi-VN') + s.slice(1);
      const selKey = () => keyOf(selectedDate);
      const tasksOf = (data) => (data && Array.isArray(data.tasks) ? data.tasks : []);
      const escapeHtml = (value) => String(value).normalize('NFC').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const shiftByMonth = (date, n) => {
        const lastDay = new Date(date.getFullYear(), date.getMonth() + n + 1, 0).getDate();
        return new Date(date.getFullYear(), date.getMonth() + n, Math.min(date.getDate(), lastDay));
      };

      /* ---------- Data ---------- */
      function persist() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); }
        catch (error) { showToast('Không thể lưu dữ liệu (bộ nhớ trình duyệt bị chặn hoặc đã đầy).'); }
      }

      // All changes go through here: never create empty days, delete days with no content left.
      function mutate(key, fn) {
        const data = store[key] || { note: '', tasks: [] };
        if (!Array.isArray(data.tasks)) data.tasks = [];
        fn(data);
        if (data.note || data.tasks.length || (data.tags && data.tags.length)) store[key] = data; else delete store[key];
        persist();
      }

      const snapshot = (key) => JSON.stringify(store[key] ?? null);
      function restore(key, snap) {
        const value = JSON.parse(snap);
        if (value) store[key] = value; else delete store[key];
        persist(); renderAll();
      }

      /* ---------- Settings, labels, recurring tasks (stored separately, day data unaffected) ---------- */
      const META_KEY = ACCOUNT.key('ngay-thang-meta-v1');
      const ACCENTS = ['#f08aa0', '#f5a15c', '#e9b949', '#5fbf9f', '#5aa9e6', '#a88be0', '#3768c8'];
      const LABEL_COLORS = ['#3768c8', '#d9822b', '#2e9e6b', '#b24fb0', '#d6567a', '#7c5cd6', '#2e9e8f'];
      const FREQ = { daily: 'Mỗi ngày', weekdays: 'Thứ 2–6', weekly: 'Mỗi tuần', monthly: 'Mỗi tháng' };
      const isHex = (c) => /^#[0-9a-f]{6}$/i.test(String(c));
      const isKey = (k) => /^\d{4}-\d{2}-\d{2}$/.test(String(k));
      let meta = { style: 'iras', mode: 'auto', accent: ACCENTS[0], view: null, rules: [], spans: [],
        labels: ['Học', 'Công việc', 'Sức khỏe', 'Cá nhân'].map((name, i) => ({ id: 'd' + i, name, color: LABEL_COLORS[i] })) };
      try { Object.assign(meta, JSON.parse(localStorage.getItem(META_KEY) || '{}')); } catch { /* use defaults */ }
      if (!Array.isArray(meta.labels)) meta.labels = [];
      meta.labels = meta.labels.filter((l) => l && l.id && l.name && isHex(l.color));
      meta.rules = (Array.isArray(meta.rules) ? meta.rules : []).filter((r) => r && r.id && r.text && FREQ[r.freq] && isKey(r.start));
      if (!isHex(meta.accent)) meta.accent = ACCENTS[0];
      if (!['iras', 'game', 'tet', 'plain', 'ocean', 'galaxy', 'bar', 'noel'].includes(meta.style)) meta.style = 'iras';
      let filterLabel = null;
      let subOpen = null; // Task whose subtask input is open ("type:id")
      let removingLabels = false; // Label delete mode: click a label to delete it
      let query = '';
      let dateTarget = null; // Date parsed from the search box text (if any)
      const persistMeta = () => { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* ignore */ } };
      const labelOf = (id) => meta.labels.find((l) => l.id === id);
      const tagsOf = (key) => (Array.isArray(store[key] && store[key].tags) ? store[key].tags : []).map(labelOf).filter(Boolean);

      // Recurring tasks: check whether a rule falls on `date`
      function occursOn(rule, date) {
        const start = parseKey(rule.start);
        if (date < start) return false;
        if (rule.freq === 'daily') return true;
        if (rule.freq === 'weekdays') return date.getDay() % 6 !== 0;
        if (rule.freq === 'weekly') return date.getDay() === start.getDay();
        const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
        return date.getDate() === Math.min(start.getDate(), lastDay); // monthly
      }
      const timeOf = (value) => (/^\d{2}:\d{2}$/.test(String(value)) ? value : '');
      // A day's tasks = recurring tasks + that day's own tasks (timed ones first, by time)
      function itemsFor(key, date) {
        const rules = meta.rules.filter((r) => occursOn(r, date)).map((r) => ({ src: 'rule', ref: r.id, text: r.text, label: r.label, freq: r.freq, time: timeOf(r.time), star: Boolean(r.star), subs: (r.subs || []).map((text, i) => ({ text: String(text), done: Boolean(r.subDone && r.subDone[key] && r.subDone[key].includes(i)) })), done: Boolean(r.done && r.done[key]) }));
        const own = tasksOf(store[key]).map((t, i) => ({ src: 'task', ref: String(i), text: t.text, label: t.label, time: timeOf(t.time), star: Boolean(t.star), subs: (Array.isArray(t.subs) ? t.subs : []).map((x) => ({ text: String(x.text), done: Boolean(x.done) })), done: Boolean(t.done) }));
        return [...rules, ...own].sort((a, b) => (Number(b.star) - Number(a.star)) || (a.time && b.time ? a.time.localeCompare(b.time) : a.time ? -1 : b.time ? 1 : 0)); // ★ first, then by time
      }

      /* ---------- Appearance: light / dark + accent color ---------- */
      const darkQuery = matchMedia('(prefers-color-scheme: dark)');
      function applyTheme() {
        const themed = ['ocean', 'galaxy', 'bar', 'noel', 'tet'].includes(meta.style); // These styles have their own accent color (each has light and dark variants)
        const dark = meta.mode === 'dark' || (meta.mode === 'auto' && darkQuery.matches);
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
        document.documentElement.dataset.style = meta.style;
        $('styleSel').value = meta.style;
        if (themed) document.documentElement.style.removeProperty('--accent'); else document.documentElement.style.setProperty('--accent', meta.accent);
        document.querySelector('.theme-box:not(.focus)').classList.toggle('off', themed);
        $('modeBtn').textContent = { auto: '◐ Tự động', light: '☀ Sáng', dark: '☾ Tối' }[meta.mode];
        document.querySelectorAll('.swatch[data-color]').forEach((b) => b.classList.toggle('on', b.dataset.color === meta.accent));
      }
      darkQuery.addEventListener('change', applyTheme);

      // Allow only basic formatting tags and safe text/background colors in notes.
      function sanitizeNoteHtml(html) {
        const parsed = new DOMParser().parseFromString(String(html || ''), 'text/html');
        const allowedTags = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'P', 'DIV', 'SPAN', 'UL', 'OL', 'LI', 'MARK', 'A', 'IMG', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD']);
        const dangerousTags = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH']);
        const validColor = (value) => /^(#[0-9a-f]{3,8}|rgba?\([0-9\s.,%]+\)|hsla?\([0-9\s.,%]+\)|[a-z]{1,20})$/i.test(String(value || '').trim());

        function cleanChildren(parent) {
          Array.from(parent.childNodes).forEach(node => {
            if (node.nodeType === Node.TEXT_NODE) return;
            if (node.nodeType !== Node.ELEMENT_NODE) { node.remove(); return; }

            const tag = node.tagName;
            if (dangerousTags.has(tag)) { node.remove(); return; }

            if (tag === 'FONT') {
              const span = parsed.createElement('span');
              const fontColor = node.getAttribute('color');
              if (validColor(fontColor)) span.style.color = fontColor;
              while (node.firstChild) span.appendChild(node.firstChild);
              node.replaceWith(span);
              cleanChildren(span);
              return;
            }

            if (!allowedTags.has(tag)) {
              cleanChildren(node);
              node.replaceWith(...Array.from(node.childNodes));
              return;
            }

            const styleValues = {};
            if (node.hasAttribute('style')) {
              const style = node.style;
              ['color', 'background-color'].forEach(property => {
                const value = style.getPropertyValue(property).trim();
                if (value && validColor(value)) styleValues[property] = value;
              });
              const decoration = style.getPropertyValue('text-decoration').trim();
              if (/^(underline|line-through)(\s+(underline|line-through))*$/i.test(decoration)) styleValues['text-decoration'] = decoration;
              const weight = style.getPropertyValue('font-weight').trim();
              if (/^(bold|[6-9]00)$/i.test(weight)) styleValues['font-weight'] = weight;
              const fontStyle = style.getPropertyValue('font-style').trim();
              if (fontStyle === 'italic' || fontStyle === 'oblique') styleValues['font-style'] = fontStyle;
            }

            const href = tag === 'A' ? String(node.getAttribute('href') || '') : '';
            const src = tag === 'IMG' ? String(node.getAttribute('src') || '') : '';
            const alt = tag === 'IMG' ? node.getAttribute('alt') || '' : '';
            Array.from(node.attributes).forEach(attribute => node.removeAttribute(attribute.name));
            // Accept only embedded images, never load images from other sites
            if (tag === 'IMG') {
              if (!/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(src)) { node.remove(); return; }
              node.setAttribute('src', src); node.setAttribute('alt', alt);
              return;
            }
            if (/^(https?:\/\/|mailto:)/i.test(href)) { node.setAttribute('href', href); node.setAttribute('target', '_blank'); node.setAttribute('rel', 'noopener noreferrer'); }
            const safeStyle = Object.entries(styleValues).map(([property, value]) => `${property}: ${value}`).join('; ');
            if (safeStyle) node.setAttribute('style', safeStyle);
            cleanChildren(node);
          });
        }

        cleanChildren(parsed.body);
        return parsed.body.innerHTML;
      }

      function getNoteHtml(data) {
        if (!data || !data.note) return '';
        // Old data without noteFormat is plain text, so it still displays intact.
        if (data.noteFormat !== 'html') return escapeHtml(data.note).replace(/\r?\n/g, '<br>');
        return sanitizeNoteHtml(data.note).normalize('NFC');
      }

      function noteHasText(html) {
if (/<table/i.test(html)) return true; // empty tables are kept
        const parsed = new DOMParser().parseFromString(String(html || ''), 'text/html');
        return Boolean(parsed.body.querySelector('img') || parsed.body.textContent.replace(/\u00a0/g, ' ').trim());
      }

      /* ---------- Toast + Undo ---------- */
      function showToast(message, undo) {
        undoAction = undo || null;
        $('toastMsg').textContent = message;
        $('toastUndo').hidden = !undo;
        $('toast').hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { $('toast').hidden = true; }, 6000);
      }
      $('toastUndo').addEventListener('click', () => {
        if (undoAction) undoAction();
        undoAction = null; $('toast').hidden = true;
      });

      /* ---------- Rendering ---------- */
      const dateFmt = (options) => ({ format: (date) => new Intl.DateTimeFormat(I18N.locale(), options).format(date) });
      const monthName = dateFmt({ month: 'long', year: 'numeric' });
      const fullDate = dateFmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      $('todayLabel').textContent = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(today);
      const grid = $('daysGrid');
      const noteEditor = $('noteInput');

      const norm = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
      const weekdayShort = dateFmt({ weekday: 'short' });
      const currentView = () => meta.view || (matchMedia('(max-width: 640px)').matches ? 'list' : 'grid');

      /* ---------- Keyword search: no need for exact phrase, order or diacritics ----------
         Prefer results matching every keyword; otherwise take those matching the most words. */
      function searchAll(text) {
        const words = [...new Set(norm(text.trim()).split(/[\s,;]+/).filter(Boolean))];
        const score = (value) => { const hay = norm(value); return words.filter((w) => hay.includes(w)).length; };
        const found = [];
        const add = (key, kind, main, extra, ref) => {
          const n = score(`${main} ${extra}`);
          if (n) found.push({ key, kind, text: main, ref, n });
        };
        const labelName = (id) => labelOf(id)?.name || '';
        Object.entries(store).forEach(([key, data]) => {
          if (!isKey(key) || !data) return;
          const tags = tagsOf(key).map((l) => l.name).join(' ');
          const note = noteToText(getNoteHtml(data));
          if (note || tags) add(key, 'note', note || tags, tags, 'note');
          tasksOf(data).forEach((t, i) => add(key, 'task', String(t.text), `${labelName(t.label)} ${(Array.isArray(t.subs) ? t.subs : []).map((x) => x.text).join(' ')}`, String(i)));
        });
        // Recurring tasks: list once, at the next occurrence from today
        meta.rules.forEach((r) => {
          const start = parseKey(r.start);
          let date = start > today ? start : today;
          for (let i = 0; i < 62 && !occursOn(r, date); i++) date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
          add(keyOf(date), 'rule', String(r.text), `${labelName(r.label)} ${(r.subs || []).join(' ')}`, r.id);
        });
        const best = found.reduce((max, f) => Math.max(max, f.n), 0);
        const now = keyOf(today);
        const results = found.filter((f) => f.n === best)
          .sort((a, b) => (Number(a.key < now) - Number(b.key < now)) || (a.key < now ? b.key.localeCompare(a.key) : a.key.localeCompare(b.key))); // upcoming first, then past
        return { results, words };
      }

      // Consecutive days with all tasks done (days without tasks are skipped)
      function streakDays() {
        let streak = 0;
        for (let i = 0; i < 365; i++) {
          const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
          const items = itemsFor(keyOf(date), date);
          if (!items.length) continue;
          if (items.every((t) => t.done)) streak++; else if (i > 0) break;
        }
        return streak;
      }

      function renderStats(done, total, hits) {
        const pct = total ? Math.round((done / total) * 100) : 0;
        $('stats').innerHTML = `<span><b>${done}/${total}</b> việc trong tháng</span>
          <span class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></span>
          <span><b>${pct}%</b></span><span>🔥 <b>${streakDays()}</b> ngày liên tiếp</span>${hits === null ? '' : `<span>🔎 <b>${hits}</b> ngày khớp</span>`}`;
      }

      function renderLabels() {
        renderDayTags();
        $('labelBar').innerHTML = meta.labels.map((l) => `<button type="button" class="lbl ${filterLabel === l.id ? 'on' : ''} ${removingLabels ? 'del' : ''}" style="--c:${l.color}" data-label="${escapeHtml(l.id)}" aria-pressed="${filterLabel === l.id}" title="${removingLabels ? 'Bấm để xóa nhãn' : 'Bấm: lọc · Nhấp đúp hoặc chuột phải: đổi tên'}" ${removingLabels ? `aria-label="Xóa nhãn ${escapeHtml(l.name)}"` : ''}>${removingLabels ? '× ' : ''}${escapeHtml(l.name)}</button>`).join('')
          + '<button type="button" class="lbl add" id="addLabel">+ Nhãn</button>'
          + (meta.labels.length ? `<button type="button" class="lbl add ${removingLabels ? 'on' : ''}" id="delLabelMode" aria-pressed="${removingLabels}">${removingLabels ? '✓ Xong' : '− Xóa nhãn'}</button>` : '')
          + (removingLabels ? '<span class="hint">Bấm vào một nhãn để xóa</span>' : '');
        const keep = $('taskLabel').value;
        $('taskLabel').innerHTML = '<option value="">Không nhãn</option>' + meta.labels.map((l) => `<option value="${escapeHtml(l.id)}">${escapeHtml(l.name)}</option>`).join('');
        $('taskLabel').value = keep;
        if (!$('taskLabel').value) $('taskLabel').value = ''; // Label was deleted → fall back to "No label"
        if (!$('taskRepeat').options.length) $('taskRepeat').innerHTML = '<option value="">Không lặp</option>' + Object.entries(FREQ).map(([k, v]) => `<option value="${k}">↻ ${v}</option>`).join('');
      }

      const SEASON = ['🎍', '👹', '🎎', '🌸', '🎏', '☔', '🎋', '🍉', '🎑', '🎃', '🍁', '🎄']; // Japanese-style monthly motifs
      const STYLE_ICON = { ocean: '🌊 ', galaxy: '🌌 ', bar: '🍸 ', noel: '🎄 ', game: '🎮 ', tet: '🧧 ' };

      // Chick mascot (hand-drawn SVG in irasutoya style): expression follows today's progress
      function buddySvg(mood) {
        const ink = '#6b4f2c';
        const line = (d) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`;
        const dots = `<circle cx="31" cy="43" r="2.8" fill="${ink}"/><circle cx="49" cy="43" r="2.8" fill="${ink}"/>`;
        const eyes = { rest: line('M27 43h8M45 43h8'), start: dots + line('M26 36l8 2M54 36l-8 2'), going: dots, done: line('M27 44q4-6 8 0M45 44q4-6 8 0') }[mood];
        const extra = {
          rest: `<text x="58" y="20" font-size="12" font-weight="700" fill="${ink}">z</text><text x="66" y="11" font-size="9" font-weight="700" fill="${ink}">z</text>`,
          done: '<path d="M14 16l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM64 10l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="#ffd166" stroke="#e0a82e"/>',
          start: '', going: '',
        }[mood];
        return `<svg viewBox="0 0 80 80" aria-hidden="true">${extra}
          <path d="M32 70v6M48 70v6M28 76h7M44 76h7" stroke="#ff9f43" stroke-width="2.6" stroke-linecap="round"/>
          <ellipse cx="16" cy="50" rx="6" ry="10" fill="#ffd34d" stroke="${ink}" stroke-width="2" transform="rotate(20 16 50)"/>
          <ellipse cx="64" cy="50" rx="6" ry="10" fill="#ffd34d" stroke="${ink}" stroke-width="2" transform="rotate(-20 64 50)"/>
          <ellipse cx="40" cy="47" rx="27" ry="24" fill="#ffe27a" stroke="${ink}" stroke-width="2"/>
          ${line('M36 24q2-8 6-4M42 22q4-8 8-2')}${eyes}
          <circle cx="23" cy="51" r="4.5" fill="#ffb3b3" opacity=".75"/><circle cx="57" cy="51" r="4.5" fill="#ffb3b3" opacity=".75"/>
          <path d="M36 49l4 4 4-4z" fill="#ff9f43" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
      }
      // Icon + message for styles other than Kawai ({d} = tasks done, {n} = total tasks today)
      const BUDDY_COPY = {
tet: [['🍵', 'Chưa có việc nào — pha ấm trà, nghỉ ngơi nhé.'], ['🧹', 'Hôm nay có {n} việc. Dọn từng việc một nào!'], ['🌸', 'Lộc đang tới! Xong {d}/{n} việc rồi.'], ['🧧', 'Xong hết việc rồi — nhận lì xì thôi!']],
game: [['🛡️', 'Chưa có nhiệm vụ nào — nghỉ hồi máu nhé.'], ['⚔️', 'Hôm nay có {n} nhiệm vụ. Xuất phát thôi!'], ['🔥', 'Đang combo! Xong {d}/{n} nhiệm vụ rồi.'], ['🏆', 'Phá đảo hôm nay rồi!']],
        ocean: [['🐚', 'Biển lặng — hôm nay chưa có việc nào, thả mình trôi nhé.'], ['🐠', 'Hôm nay có {n} việc. Bơi thử 5 phút thôi — nhập cuộc rồi sẽ có động lực!'], ['🐬', 'Đang lướt sóng tốt! Xong {d}/{n} việc rồi, cố lên.'], ['🐳', 'Cập bến rồi — xong hết việc hôm nay!']],
        galaxy: [['🌙', 'Trời đêm yên ắng — chưa có việc nào, nghỉ ngơi nhé.'], ['🚀', 'Hôm nay có {n} việc. Đếm ngược… cất cánh 5 phút thôi!'], ['🛸', 'Đang bay đúng quỹ đạo! Xong {d}/{n} việc rồi.'], ['🌟', 'Hạ cánh an toàn — xong hết việc hôm nay!']],
        noel: [['⛄', 'Đêm đông yên bình — chưa có việc nào, sưởi ấm nghỉ ngơi nhé.'], ['🦌', 'Hôm nay có {n} việc. Kéo xe trượt tuyết 5 phút thôi!'], ['🛷', 'Xe đang lướt êm! Xong {d}/{n} việc rồi.'], ['🎅', 'Quà đã trao đủ — xong hết việc hôm nay!']],
        bar: [['🥃', 'Quầy vắng — chưa có việc nào, nghỉ chút nhé.'], ['🍸', 'Hôm nay có {n} việc. Gọi ly đầu tiên: làm 5 phút thôi!'], ['🍹', 'Đang vào guồng! Xong {d}/{n} việc rồi, thêm một ly nữa nào.'], ['🥂', 'Cạn ly! Xong hết việc hôm nay rồi.']],
      };
      function whaleSvg(mood) {
const eye = mood === 'rest' ? '<path d="M30 52q5 4 10 0" fill="none" stroke="#08384f" stroke-width="3" stroke-linecap="round"/>' : mood === 'done' ? '<path d="M30 54q5-8 10 0" fill="none" stroke="#08384f" stroke-width="3" stroke-linecap="round"/>' : '<circle cx="35" cy="51" r="4.5" fill="#08384f"/><circle cx="36.5" cy="49.5" r="1.5" fill="#fff"/>';
const top = mood === 'done' ? '<path d="M38 24l4-14 8 9 8-9 4 14z" fill="#ffd166"/>' : mood === 'rest' ? '<text x="62" y="24" font-size="16" fill="#4f8299">z z</text>' : '<path d="M50 28q-2-12-14-14M50 28q2-12 14-14" fill="none" stroke="#7fd6ea" stroke-width="4" stroke-linecap="round"/>';
return `<svg viewBox="0 0 110 100" width="96" height="88" style="max-width:100%;max-height:100%" aria-hidden="true">${top}<path d="M12 58c0-22 18-32 40-32 24 0 34 16 36 28 8-2 10-10 10-18 8 6 10 14 6 20 6 0 10 4 10 10-10 0-14 0-22 6-8 14-22 20-40 20-24 0-40-14-40-34z" fill="#2aa9c9" stroke="#076a8c" stroke-width="3"/><path d="M15 66c10 6 30 8 58 3-7 13-18 18-31 18-13 0-24-8-27-21z" fill="#e4f8fb"/>${eye}<circle cx="27" cy="63" r="4" fill="#ff9fb0" opacity=".8"/><path d="M38 64q5 5 10 0" fill="none" stroke="#08384f" stroke-width="2.5" stroke-linecap="round"/></svg>`;
}
// baby goat for Lunar New Year 2027 (Year of the Goat)
function goatSvg(mood) {
const eyes = mood === 'rest' || mood === 'done' ? `<path d="M37 ${mood === 'done' ? '50q5-7 10 0M63 50q5-7 10 0' : '48q5 4 10 0M63 48q5 4 10 0'}" fill="none" stroke="#4a2a18" stroke-width="3" stroke-linecap="round"/>` : '<circle cx="42" cy="49" r="4" fill="#4a2a18"/><circle cx="68" cy="49" r="4" fill="#4a2a18"/>';
return `<svg viewBox="0 0 110 100" width="96" height="88" style="max-width:100%;max-height:100%" aria-hidden="true"><path d="M38 28C30 4 8 8 12 26c6-9 14-8 18 7zM72 28C80 4 102 8 98 26c-6-9-14-8-18 7z" fill="#e0a52e"/><ellipse cx="20" cy="46" rx="14" ry="7" fill="#f3dcc0" transform="rotate(22 20 46)"/><ellipse cx="90" cy="46" rx="14" ry="7" fill="#f3dcc0" transform="rotate(-22 90 46)"/><ellipse cx="55" cy="54" rx="30" ry="32" fill="#fff8ec" stroke="#c9975c" stroke-width="3"/>${eyes}<ellipse cx="55" cy="68" rx="14" ry="10" fill="#f6dcc4"/><path d="M50 67h.1M60 67h.1M50 73q5 4 10 0" fill="none" stroke="#4a2a18" stroke-width="3" stroke-linecap="round"/><circle cx="34" cy="62" r="5" fill="#ff8f8f" opacity=".7"/><circle cx="76" cy="62" r="5" fill="#ff8f8f" opacity=".7"/><path d="M32 82q23 14 46 0l-4 16H36z" fill="#d3241c"/><circle cx="55" cy="92" r="5" fill="#ffd15c"/>${mood === 'done' ? '<rect x="80" y="70" width="18" height="24" rx="3" fill="#d3241c"/><circle cx="89" cy="82" r="5" fill="#ffd15c"/>' : ''}</svg>`;
}
function isLite() { return document.documentElement.classList.contains('lite'); }
function renderBuddy() {
        const box = $('buddy');
        if (meta.style === 'plain') { box.innerHTML = ''; return; }
        const items = itemsFor(keyOf(today), today);
        const done = items.filter((t) => t.done).length;
        const step = !items.length ? 0 : !done ? 1 : done < items.length ? 2 : 3;
        if (meta.style === 'tet') {
const [, text] = BUDDY_COPY.tet[step];
box.innerHTML = `${goatSvg(['rest', 'start', 'going', 'done'][step])}<div class="bubble"><span>${text.replace('{d}', done).replace('{n}', items.length)}</span></div>`;
return;
}
if (meta.style === 'ocean') {
const [, text] = BUDDY_COPY.ocean[step];
box.innerHTML = `${whaleSvg(['rest', 'start', 'going', 'done'][step])}<div class="bubble"><span>${text.replace('{d}', done).replace('{n}', items.length)}</span></div>`;
return;
}
if (meta.style !== 'iras' && meta.style !== 'game') {
          const [icon, text] = BUDDY_COPY[meta.style][step];
          box.innerHTML = `<div class="emoji-buddy" aria-hidden="true">${icon}</div><div class="bubble"><span>${text.replace('{d}', done).replace('{n}', items.length)}</span></div>`;
          return;
        }
        const [jp, vi] = [
          ['今日はのんびり', 'Hôm nay chưa có việc nào — nghỉ ngơi, hoặc thêm một việc nhỏ nhé.'],
          ['まずは5分だけ！', `Hôm nay có ${items.length} việc. Bắt đầu 5 phút thôi — làm rồi sẽ có động lực!`],
          ['いいね、その調子！', `Tốt lắm! Xong ${done}/${items.length} việc rồi, cố thêm chút nữa.`],
          ['はなまる！', 'Hoàn thành hết việc hôm nay rồi — giỏi quá! 💮'],
        ][step];
        box.innerHTML = `${buddySvg(['rest', 'start', 'going', 'done'][step])}<div class="bubble"><b lang="ja">${jp}</b><span>${vi}</span></div>`;
      }

      // Statistics: bar chart of the last 7 days + per-label progress for the viewed month
      function renderInsights() {
        if (!$('insights').open) return;
        const stats = Array.from({ length: 7 }, (_, i) => {
          const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i);
          const items = itemsFor(keyOf(date), date);
          return { date, total: items.length, done: items.filter((t) => t.done).length };
        });
        const max = Math.max(1, ...stats.map((d) => d.total));
        const week = stats.map((d) => `<div class="wk" title="${d.done}/${d.total} việc"><div class="wk-bar"><i style="height:${(d.total / max) * 100}%"><u style="height:${d.total ? (d.done / d.total) * 100 : 0}%"></u></i></div><small>${weekdayShort.format(d.date)}</small><b>${d.done}/${d.total}</b></div>`).join('');
        const perLabel = new Map();
        for (let d = 1, last = new Date(viewYear, viewMonth + 1, 0).getDate(); d <= last; d++) {
          const date = new Date(viewYear, viewMonth, d);
          itemsFor(keyOf(date), date).forEach((t) => {
            const id = labelOf(t.label) ? t.label : '';
            const entry = perLabel.get(id) || { total: 0, done: 0 };
            entry.total++; if (t.done) entry.done++;
            perLabel.set(id, entry);
          });
        }
        const rows = [...perLabel.entries()].map(([id, v]) => {
          const label = labelOf(id);
          const color = label ? label.color : 'var(--muted)';
          return `<div class="lrow"><span class="lname" style="--c:${color}">${escapeHtml(label ? label.name : 'Không nhãn')}</span><span class="bar"><i style="width:${Math.round((v.done / v.total) * 100)}%;background:${color}"></i></span><b>${v.done}/${v.total}</b></div>`;
        }).join('');
        $('insightsBody').innerHTML = `<div class="hint">7 ngày gần nhất (phần màu = đã xong)</div><div class="wk-wrap">${week}</div><div class="hint">Theo nhãn trong tháng này</div>${rows || '<div class="hint">Chưa có việc nào trong tháng.</div>'}`;
      }

      // Convert note HTML to plain text but KEEP line breaks (<br>, paragraphs, list items)
      function noteToText(html) {
        const doc = new DOMParser().parseFromString(String(html || '').replace(/<br\s*\/?>/gi, '\n'), 'text/html');
        doc.body.querySelectorAll('li').forEach((el) => el.prepend('• '));
doc.body.querySelectorAll('td, th').forEach((el) => { if (el.nextElementSibling) el.append(' | '); });
doc.body.querySelectorAll('tr').forEach((el) => el.append('\n'));
        doc.body.querySelectorAll('div, p, li').forEach((el) => el.append('\n'));
        doc.body.querySelectorAll('div, p, ul, ol').forEach((el) => el.before('\n'));
        return doc.body.textContent.replace(/\u00a0/g, ' ').replace(/[ \t]*\n\s*/g, '\n').trim();
      }

      // "Upcoming" strip: next 14 days with notes or unfinished tasks, with countdown
      function renderUpcoming() {
        const cards = [];
        for (let i = 0; i < 14 && cards.length < 6; i++) {
          const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
          const key = keyOf(date);
          const todo = itemsFor(key, date).filter((t) => !t.done);
          const html = store[key] ? getNoteHtml(store[key]) : '';
          const plain = html ? noteToText(html) : '';
          if (!todo.length && !plain && !html.includes('<img ')) continue;
          const when = i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : `Còn ${i} ngày`;
          cards.push(`<button type="button" class="up" data-date="${key}"><b>${when}</b><small>${weekdayShort.format(date)}, ${pad(date.getDate())}/${pad(date.getMonth() + 1)}</small>${plain ? `<span>${escapeHtml(plain)}</span>` : ''}${todo.map((t) => `<span>• ${t.time ? t.time + ' ' : ''}${escapeHtml(t.text)}</span>`).join('')}</button>`);
        }
        $('upcoming').innerHTML = cards.length ? '<span class="hint">Sắp tới</span>' + cards.join('') : '';
      }

      /* ---------- Multi-day events: one continuous bar across days ---------- */
      const allSpans = () => (Array.isArray(meta.spans) ? meta.spans : []).filter((s) => s && isKey(s.start) && isKey(s.end));
      const spansOn = (key) => allSpans().filter((s) => s.start <= key && key <= s.end && (!filterLabel || s.label === filterLabel));
      const spanColor = (s) => { const l = labelOf(s.label); return l ? l.color : 'var(--accent)'; };
      // Lane per event inside one week, so a bar stays on the same line in every cell
      function weekLanes(from, to) {
        const ends = [], lanes = new Map();
        allSpans().filter((s) => s.start <= to && s.end >= from && (!filterLabel || s.label === filterLabel))
          .sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end))
          .forEach((s) => { let n = ends.findIndex((end) => end < s.start); if (n < 0) n = ends.length; ends[n] = s.end; lanes.set(s, n); });
        return lanes;
      }
      function spanBars(date, key, list) {
        if (list) return spansOn(key).map((s) => `<span class="span-bar solo" style="--c:${spanColor(s)}"><span>${escapeHtml(s.text)}</span></span>`).join('');
        const column = (date.getDay() + 6) % 7;
        const from = keyOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() - column));
        const to = keyOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 6 - column));
        const here = [];
        weekLanes(from, to).forEach((lane, s) => { if (s.start <= key && key <= s.end) here[lane] = s; });
        return Array.from(here, (s) => {
          if (!s) return '<span class="span-bar empty-lane"></span>';
          const first = s.start === key || column === 0;
          const last = s.end === key || column === 6;
          // The title sits in the first cell of each week and stretches over the following ones
          let days = 1;
          while (first && column + days < 7 && keyOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)) <= s.end) days++;
          return `<span class="span-bar${s.start === key ? ' from' : ''}${s.end === key ? ' to' : ''}${first ? '' : ' join-l'}${last ? '' : ' join-r'}" style="--c:${spanColor(s)};--n:${days}" title="${escapeHtml(s.text)}">${first ? `<span>${escapeHtml(s.text)}</span>` : ''}</span>`;
        }).join('');
      }
      function renderSpanList() {
        $('spanList').innerHTML = spansOn(selKey()).map((s) => `<li style="--c:${spanColor(s)}"><span><b>${escapeHtml(s.text)}</b> <small>${shortDate(s.start)} → ${shortDate(s.end)}</small></span><button type="button" class="btn" data-span="${escapeHtml(s.id)}" aria-label="Xóa sự kiện">✕</button></li>`).join('');
      }
      $('spanList').addEventListener('click', (event) => {
        const button = event.target.closest('[data-span]');
        if (!button) return;
        const removed = meta.spans.find((s) => s.id === button.dataset.span);
        meta.spans = meta.spans.filter((s) => s !== removed);
        persistMeta(); refresh();
        showToast(`Đã xóa “${removed.text}”`, () => { meta.spans.push(removed); persistMeta(); refresh(); });
      });

      function renderCalendar() {
        renderSpanList();
        const view = currentView();
        const list = view === 'list';
        const week = view === 'week';
        document.querySelector('.calendar').classList.toggle('list-view', list || (week && matchMedia('(max-width: 900px)').matches)); // On small screens the week view stacks into a vertical list
        document.querySelector('.calendar').classList.toggle('week-view', week);
        document.querySelectorAll('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
        $('monthTitle').textContent = (meta.style === 'iras' ? SEASON[viewMonth] + ' ' : STYLE_ICON[meta.style] || '') + cap(monthName.format(new Date(viewYear, viewMonth, 1)));
        const offset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // Week starts on Monday
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const cells = week ? 7 : offset + daysInMonth > 35 ? 42 : 35; // Drop the extra row when 5 weeks are enough
        const selectedKey = selKey();
        const todayKey = keyOf(today);
        const q = dateTarget ? '' : norm(query.trim()); // No text filtering while a date is typed
        let html = '', monthDone = 0, monthTotal = 0, hits = 0;
        const matches = q ? searchAll(query).results : [];
        const hitDays = new Set(matches.filter((f) => f.kind !== 'rule').map((f) => f.key));
        const hitRules = new Set(matches.filter((f) => f.kind === 'rule').map((f) => f.ref));
        for (let i = 0; i < cells; i++) {
          const date = week ? new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() - ((selectedDate.getDay() + 6) % 7) + i) : new Date(viewYear, viewMonth, i - offset + 1); // Date handles month overflow by itself
          const key = keyOf(date);
          const inMonth = date.getMonth() === viewMonth;
          const items = itemsFor(key, date);
          const done = items.filter((t) => t.done).length;
          if (inMonth) { monthTotal += items.length; monthDone += done; }
          const shown = filterLabel ? items.filter((t) => t.label === filterLabel) : items;
          const noteHtml = store[key] ? getNoteHtml(store[key]) : '';
          const tags = tagsOf(key);
          const plain = noteHtml ? new DOMParser().parseFromString(noteHtml, 'text/html').body.textContent.replace(/\u00a0/g, ' ').trim() : '';
          const hasNote = Boolean(plain) || noteHtml.includes('<img ');
        const hit = (!q || hitDays.has(key) || items.some((t) => t.src === 'rule' && hitRules.has(t.ref))) && (!filterLabel || shown.length > 0 || tags.some((l) => l.id === filterLabel));
          if (inMonth && hit && (q || filterLabel)) hits++;
          const selected = key === selectedKey;
          if (list && !selected && !(inMonth && hit && (hasNote || shown.length || tags.length || spansOn(key).length))) continue; // List view: only days with content
          const classes = ['day', !inMonth && !week && 'outside', i % 7 >= 5 && 'weekend', i % 7 === 5 && 'sat', i % 7 === 6 && 'sun', selected && 'selected', key === todayKey && 'today', !hit && 'dim'].filter(Boolean).join(' ');
          const label = fullDate.format(date) + (hasNote ? ', có ghi chú' : '') + (items.length ? `, ${done}/${items.length} việc hoàn thành` : '');
          const taskLines = shown.map((t) => {
            const l = labelOf(t.label);
            return `<span class="day-task ${t.done ? 'done' : ''}"${l ? ` style="--c:${l.color}"` : ''}>${t.done ? '✓' : t.src === 'rule' ? '↻' : '•'} ${t.star ? '★ ' : ''}${t.time ? `<b>${t.time}</b> ` : ''}${escapeHtml(t.text)}${t.subs.length ? ` <i class="subcount">${t.subs.filter((x) => x.done).length}/${t.subs.length}</i>` : ''}</span>${t.subs.map((x) => `<span class="day-task sub ${x.done ? 'done' : ''}">${x.done ? '✓' : '◦'} ${escapeHtml(x.text)}</span>`).join('')}`;
          }).join('');
          html += `<div class="${classes}" role="button" tabindex="${selected ? 0 : -1}" data-date="${key}" aria-pressed="${selected}" ${key === todayKey ? 'aria-current="date"' : ''} aria-label="${escapeHtml(label)}">
            <span class="day-number">${date.getDate()}</span>${items.length && done === items.length ? '<span class="stamp" aria-hidden="true">💮</span>' : ''}<span class="day-wd">${weekdayShort.format(date)}</span>
            <div class="day-spans">${spanBars(date, key, document.querySelector('.calendar').classList.contains('list-view'))}</div>
            <div class="day-body">${tags.length ? `<div class="day-tags-line">${tags.map((l) => `<i class="chip" style="--c:${l.color}">${escapeHtml(l.name)}</i>`).join('')}</div>` : ''}${hasNote ? `<div class="day-note">${noteHtml}</div>` : ''}${taskLines}</div>
            <div class="day-badges">${hasNote ? '<i class="dot"></i>' : ''}${tags.map((l) => `<i class="dot" style="background:${l.color}"></i>`).join('')}${items.length ? `<span>${done}/${items.length}</span>` : ''}</div>
          </div>`;
        }
        grid.innerHTML = html || '<div class="empty">Không có nội dung nào khớp trong tháng này.</div>';
        if (week) {
          const first = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() - ((selectedDate.getDay() + 6) % 7));
          const last = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 6);
          $('monthTitle').textContent = `Tuần ${pad(first.getDate())}/${pad(first.getMonth() + 1)} – ${pad(last.getDate())}/${pad(last.getMonth() + 1)}/${last.getFullYear()}`;
        }
        renderStats(monthDone, monthTotal, q || filterLabel ? hits : null);
        renderUpcoming();
        renderBuddy();
        renderInsights();
      }

      function renderDayTags() {
        const active = new Set(tagsOf(selKey()).map((l) => l.id));
        $('dayTags').innerHTML = '<span class="hint">Gắn nhãn:</span>' + (meta.labels.length ? meta.labels.map((l) => `<button type="button" class="lbl ${active.has(l.id) ? 'on' : ''}" style="--c:${l.color}" data-tag="${escapeHtml(l.id)}" aria-pressed="${active.has(l.id)}">${escapeHtml(l.name)}</button>`).join('') : '<span class="hint">chưa có nhãn nào</span>');
      }

      function renderNote() {
        const label = fullDate.format(selectedDate);
        $('detailDate').textContent = cap(label);
        noteEditor.innerHTML = getNoteHtml(store[selKey()]);
        savedNoteRange = null;
        renderDayTags();
      }

      function subsHtml(t, attrs) {
        const open = subOpen === `${t.src}:${t.ref}`;
        if (!t.subs.length && !open) return '';
        return `<div class="subs">${t.subs.map((x, i) => `<label class="sub ${x.done ? 'done' : ''}"><input type="checkbox" ${attrs} data-sub="${i}" ${x.done ? 'checked' : ''} /><span class="sub-text">${escapeHtml(x.text)}</span><button type="button" class="delete-btn" data-sub-del="${i}" ${attrs} aria-label="Xóa việc con">×</button></label>`).join('')}${open ? `<input class="task-input sub-input" ${attrs} placeholder="Việc con… (Enter để thêm, Esc để đóng)" maxlength="100" />` : ''}</div>`;
      }

      function renderTasks() {
        const items = itemsFor(selKey(), selectedDate);
        $('taskList').innerHTML = items.length ? items.map((t) => {
          const l = labelOf(t.label);
          const attrs = `data-src="${t.src}" data-ref="${escapeHtml(t.ref)}"`;
          const isRule = t.src === 'rule';
          return `<li class="task-item ${t.done ? 'done' : ''} ${t.star ? 'starred' : ''}" data-ref="${escapeHtml(t.ref)}" draggable="${t.src === 'task'}">
            <input type="checkbox" ${attrs} ${t.done ? 'checked' : ''} aria-label="Đánh dấu hoàn thành" />
            ${t.time ? `<span class="tm">⏰ ${t.time}</span>` : ''}<span class="task-text" title="Nhấp đúp để sửa">${escapeHtml(t.text)}</span>
            ${l ? `<i class="chip" style="--c:${l.color}">${escapeHtml(l.name)}</i>` : ''}${isRule ? `<span class="rep">↻ ${FREQ[t.freq]}</span>` : ''}${t.subs.length ? `<span class="rep">☑ ${t.subs.filter((x) => x.done).length}/${t.subs.length}</span>` : ''}
            <button type="button" class="star-btn" data-sub-open ${attrs} title="Thêm việc con (checklist nhỏ)" aria-label="Thêm việc con">☑</button>
            <button type="button" class="star-btn ${t.star ? 'on' : ''}" data-star ${attrs} aria-pressed="${Boolean(t.star)}" aria-label="Đánh dấu quan trọng" title="Quan trọng">★</button>
            <button type="button" class="delete-btn" data-delete ${attrs} aria-label="${isRule ? 'Xóa chuỗi việc lặp' : 'Xóa công việc'}" title="${isRule ? 'Xóa toàn bộ chuỗi lặp' : 'Xóa'}">×</button>
            ${subsHtml(t, attrs)}
          </li>`;
        }).join('') : '<li class="empty">Chưa có công việc nào.</li>';
        const done = items.filter((t) => t.done).length;
        $('dayProgress').textContent = items.length ? `${done}/${items.length} công việc hoàn thành` : '';
      }

      const refresh = () => { renderCalendar(); renderTasks(); };
      const renderAll = () => { renderCalendar(); renderNote(); renderTasks(); };

      /* ---------- Select date / change month ---------- */
      function selectDate(date, focusCell) {
        flushSave(); // Save the pending note to the previous day before switching
        subOpen = null;
        selectedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        viewYear = selectedDate.getFullYear(); viewMonth = selectedDate.getMonth();
        renderAll();
        if (focusCell) grid.querySelector('.day.selected')?.focus();
      }

      grid.addEventListener('click', (event) => {
        const cell = event.target.closest('.day');
        if (!cell) return;
        selectDate(parseKey(cell.dataset.date));
        if (matchMedia('(max-width: 1099px)').matches) $('detailDate').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      grid.addEventListener('keydown', (event) => {
        if (!event.target.closest('.day')) return;
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
        if (step) {
          event.preventDefault();
          selectDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() + step), true);
        } else if (event.key === 'PageUp' || event.key === 'PageDown') {
          event.preventDefault();
          selectDate(shiftByMonth(selectedDate, event.key === 'PageUp' ? -1 : 1), true);
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          noteEditor.focus();
        }
      });
      const stepView = (dir) => selectDate(currentView() === 'week' ? new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() + 7 * dir) : shiftByMonth(selectedDate, dir));
      $('prevMonth').addEventListener('click', () => stepView(-1));
      $('nextMonth').addEventListener('click', () => stepView(1));
      $('todayBtn').addEventListener('click', () => { if (location.hash !== '#lich') location.hash = 'lich'; selectDate(today); });

      /* ---------- Notes (auto-save, debounced) ---------- */
      const setStatus = (text) => { $('saveStatus').textContent = text; };

      function saveNote() {
        clearTimeout(saveTimer); saveTimer = null;
        const html = sanitizeNoteHtml(noteEditor.innerHTML).normalize('NFC');
        mutate(selKey(), (data) => { data.note = noteHasText(html) ? html : ''; data.noteFormat = 'html'; });
        renderCalendar();
        setStatus('Đã lưu');
      }
      function queueSave() { setStatus('Đang lưu…'); clearTimeout(saveTimer); saveTimer = setTimeout(saveNote, 400); }
      function flushSave() { if (saveTimer) saveNote(); }
      window.addEventListener('pagehide', flushSave);
      document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });

      function saveNoteSelection() {
        const selection = window.getSelection();
        if (!selection || !selection.rangeCount) return;
        const range = selection.getRangeAt(0);
        if (noteEditor.contains(range.commonAncestorContainer)) savedNoteRange = range.cloneRange();
      }
      function restoreNoteSelection() {
        noteEditor.focus();
        const selection = window.getSelection();
        if (selection && savedNoteRange && noteEditor.contains(savedNoteRange.commonAncestorContainer)) {
          selection.removeAllRanges();
          selection.addRange(savedNoteRange);
        }
      }
      function exec(command, value) {
        restoreNoteSelection();
        const applied = document.execCommand(command, false, value ?? null);
        if (!applied && command === 'hiliteColor') document.execCommand('backColor', false, value);
        saveNoteSelection();
        queueSave();
      }

      const formatButtons = document.querySelectorAll('[data-command]');
      formatButtons.forEach((button) => {
        button.addEventListener('mousedown', (event) => event.preventDefault()); // Keep the selection inside the note box
        button.addEventListener('click', () => exec(button.dataset.command));
      });
      // Highlight active format buttons (bold, italic, ...) based on the cursor position
      document.addEventListener('selectionchange', () => {
        if (!noteEditor.contains(document.getSelection()?.anchorNode)) return;
        saveNoteSelection();
        formatButtons.forEach((button) => {
          let on = false;
          try { on = document.queryCommandState(button.dataset.command); } catch { /* ignore */ }
          button.classList.toggle('active', on);
        });
      });
      // Color swatch picker (text + background)
      const TEXT_COLORS = ['#232833', '#e03131', '#e8590c', '#f08c00', '#2f9e44', '#0c8599', '#1971c2', '#6741d9', '#c2255c', '#868e96'];
      const HL_COLORS = ['#fff2a8', '#ffd8a8', '#ffc9c9', '#d3f9d8', '#c5f6fa', '#d0ebff', '#e5dbff', '#fcc2d7', '#e9ecef', 'transparent'];
      const pops = [
        { btn: 'textColorBtn', pop: 'textColorPop', bar: 'textColorBar', cmd: 'foreColor', colors: TEXT_COLORS },
        { btn: 'hlBtn', pop: 'hlPop', bar: null, cmd: 'hiliteColor', colors: HL_COLORS },
      ];
      function closePops() { pops.forEach((p) => { $(p.pop).hidden = true; $(p.btn).setAttribute('aria-expanded', 'false'); }); }
      pops.forEach(({ btn, pop, bar, cmd, colors }) => {
        const popEl = $(pop), btnEl = $(btn);
        popEl.innerHTML = colors.map((c) => `<button type="button" class="tile ${c === 'transparent' ? 'none' : ''}" style="--c:${c}" data-c="${c}" aria-label="${c === 'transparent' ? 'Không tô nền' : 'Màu ' + c}" title="${c === 'transparent' ? 'Bỏ tô nền' : c}"></button>`).join('')
          + '<label class="tile custom" title="Màu tùy chọn"><input type="color" aria-label="Màu tùy chọn" /></label>';
        const apply = (color, keepOpen) => {
          exec(cmd, color);
          if (bar && color !== 'transparent') $(bar).style.background = color;
          if (!keepOpen) closePops();
        };
        btnEl.addEventListener('mousedown', (event) => { event.preventDefault(); saveNoteSelection(); }); // Keep the selection inside the note
        btnEl.addEventListener('click', () => { const open = popEl.hidden; closePops(); popEl.hidden = !open; btnEl.setAttribute('aria-expanded', String(open)); });
        popEl.addEventListener('mousedown', (event) => { if (!event.target.closest('input')) event.preventDefault(); });
        popEl.addEventListener('click', (event) => { const tile = event.target.closest('[data-c]'); if (tile) apply(tile.dataset.c); });
        popEl.querySelector('input').addEventListener('input', (event) => apply(event.target.value, true));
      });
      document.addEventListener('mousedown', (event) => { if (!event.target.closest('.pop-wrap')) closePops(); });
      document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closePops(); });

      // Add / remove labels for the whole day
      $('dayTags').addEventListener('click', (event) => {
        const button = event.target.closest('[data-tag]');
        if (!button) return;
        flushSave();
        mutate(selKey(), (data) => {
          const tags = new Set(Array.isArray(data.tags) ? data.tags : []);
          if (tags.has(button.dataset.tag)) tags.delete(button.dataset.tag); else tags.add(button.dataset.tag);
          data.tags = [...tags];
        });
        renderDayTags(); renderCalendar();
      });

      noteEditor.addEventListener('input', queueSave);
      // Paste as plain text to avoid bringing unsafe code or formatting into the calendar.
      noteEditor.addEventListener('paste', (event) => {
        event.preventDefault();
        const text = (event.clipboardData || window.clipboardData).getData('text/plain');
        document.execCommand('insertText', false, text);
      });

      /* ---------- Tasks ---------- */
      $('taskForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const text = $('taskInput').value.trim().normalize('NFC');
        if (!text) { $('taskInput').focus(); return; }
        flushSave();
        const label = $('taskLabel').value;
        const freq = $('taskRepeat').value;
        const time = $('taskTime').value;
        const end = $('taskEnd').value;
        if (end && end !== selKey()) {
          if (end < selKey()) { showToast('“Đến ngày” phải sau ngày đang chọn.'); return; }
          if (!Array.isArray(meta.spans)) meta.spans = [];
          meta.spans.push({ id: 's' + uid(), text, label, start: selKey(), end });
          persistMeta();
          $('taskInput').value = ''; $('taskEnd').value = ''; $('taskRepeat').value = ''; $('taskTime').value = '';
          refresh(); return;
        }
        if (time && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
        if (freq) meta.rules.push({ id: 'r' + Date.now().toString(36), text, label, freq, time, start: selKey(), done: {} });
        else mutate(selKey(), (data) => data.tasks.push({ text, label, time, done: false }));
        if (freq) persistMeta();
        $('taskInput').value = ''; $('taskRepeat').value = ''; $('taskTime').value = '';
        refresh(); $('taskInput').focus();
      });
      $('taskList').addEventListener('change', (event) => {
        if (event.target.dataset.sub !== undefined) { toggleSub(event.target.dataset, event.target.checked); return; }
        const { src, ref } = event.target.dataset;
        if (!src) return;
        if (src === 'rule') {
          const rule = meta.rules.find((r) => r.id === ref);
          rule.done = rule.done || {};
          if (event.target.checked) rule.done[selKey()] = true; else delete rule.done[selKey()];
          persistMeta();
        } else mutate(selKey(), (data) => { data.tasks[Number(ref)].done = event.target.checked; });
        refresh();
      });
      $('taskList').addEventListener('click', (event) => {
        const subOpenBtn = event.target.closest('[data-sub-open]');
        if (subOpenBtn) {
          const id = `${subOpenBtn.dataset.src}:${subOpenBtn.dataset.ref}`;
          subOpen = subOpen === id ? null : id;
          renderTasks(); focusSubInput();
          return;
        }
        const subDel = event.target.closest('[data-sub-del]');
        if (subDel) { removeSub(subDel.dataset); return; }
        const starBtn = event.target.closest('[data-star]');
        if (starBtn) {
          const { src, ref } = starBtn.dataset;
          if (src === 'rule') { const rule = meta.rules.find((r) => r.id === ref); rule.star = !rule.star; persistMeta(); }
          else mutate(selKey(), (data) => { const task = data.tasks[Number(ref)]; task.star = !task.star; });
          refresh();
          return;
        }
        const button = event.target.closest('[data-delete]');
        if (!button) return;
        const { src, ref } = button.dataset;
        if (src === 'rule') {
          const before = JSON.stringify(meta.rules);
          meta.rules = meta.rules.filter((r) => r.id !== ref);
          persistMeta(); refresh();
          showToast('Đã xóa chuỗi việc lặp', () => { meta.rules = JSON.parse(before); persistMeta(); refresh(); });
          return;
        }
        const key = selKey();
        const snap = snapshot(key);
        mutate(key, (data) => data.tasks.splice(Number(ref), 1));
        refresh();
        showToast('Đã xóa công việc', () => restore(key, snap));
      });
      $('moveBtn').addEventListener('click', () => {
        flushSave();
        const key = selKey();
        const next = keyOf(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() + 1));
        const pending = tasksOf(store[key]).filter((t) => !t.done);
        if (!pending.length) { showToast('Không có việc riêng nào chưa xong để dời.'); return; }
        const [snapA, snapB] = [snapshot(key), snapshot(next)];
        mutate(key, (data) => { data.tasks = data.tasks.filter((t) => t.done); });
        mutate(next, (data) => data.tasks.push(...pending));
        refresh();
        showToast(`Đã dời ${pending.length} việc sang ngày mai`, () => { restore(key, snapA); restore(next, snapB); });
      });
      $('clearDayBtn').addEventListener('click', () => {
        flushSave();
        const key = selKey();
        if (!store[key]) return;
        const snap = snapshot(key);
        delete store[key]; persist(); renderAll();
        showToast('Đã xóa nội dung ngày', () => restore(key, snap));
      });

      /* ---------- Accent color, view mode, labels, search ---------- */
      $('swatches').innerHTML = ACCENTS.map((c) => `<button type="button" class="swatch" data-color="${c}" style="--c:${c}" aria-label="Màu ${c}"></button>`).join('');
      const setAccent = (color) => { meta.accent = color; persistMeta(); applyTheme(); };
      $('swatches').addEventListener('click', (event) => { const b = event.target.closest('[data-color]'); if (b) setAccent(b.dataset.color); });
      $('customAccent').addEventListener('input', (event) => setAccent(event.target.value));
      $('styleSel').addEventListener('change', (event) => { meta.style = event.target.value; persistMeta(); applyTheme(); renderCalendar(); restartTrack(); });
      $('modeBtn').addEventListener('click', () => { meta.mode = { auto: 'light', light: 'dark', dark: 'auto' }[meta.mode]; persistMeta(); applyTheme(); });
      document.querySelector('.seg').addEventListener('click', (event) => {
        const b = event.target.closest('[data-view]');
        if (b) { meta.view = b.dataset.view; persistMeta(); renderCalendar(); }
      });
      // Remove a label from the list; tasks/days using it just hide it, content is kept
      function removeLabel(id) {
        const label = labelOf(id);
        if (!label) return;
        const before = JSON.stringify(meta.labels);
        meta.labels = meta.labels.filter((l) => l.id !== id);
        if (filterLabel === id) filterLabel = null;
        if (!meta.labels.length) removingLabels = false;
        persistMeta(); renderLabels(); refresh();
        showToast(`Đã xóa nhãn “${label.name}”`, () => { meta.labels = JSON.parse(before); persistMeta(); renderLabels(); refresh(); });
      }
      $('labelBar').addEventListener('click', (event) => {
        const b = event.target.closest('button');
        if (!b) return;
        if (b.id === 'delLabelMode') { removingLabels = !removingLabels; renderLabels(); return; }
        if (removingLabels && b.dataset.label) { removeLabel(b.dataset.label); return; }
        if (b.id === 'addLabel') {
          const name = (prompt(I18N.t('Tên nhãn mới:')) || '').trim().slice(0, 20);
          if (!name) return;
          meta.labels.push({ id: 'l' + Date.now().toString(36), name, color: LABEL_COLORS[meta.labels.length % LABEL_COLORS.length] });
          persistMeta();
        } else filterLabel = filterLabel === b.dataset.label ? null : b.dataset.label; // Click again to clear the filter
        renderLabels(); renderCalendar();
      });
      // Search by date: supports 25/12, 25-12-2026, 25.12.26, 2026-12-25, "hôm nay", "hôm qua", "ngày mai"
      function parseDateQuery(text) {
        const q = norm(text.trim());
        const relative = new Map([['hom nay', 0], ['today', 0], ['hom qua', -1], ['ngay mai', 1]]);
        if (relative.has(q)) return new Date(today.getFullYear(), today.getMonth(), today.getDate() + relative.get(q));
        let y, m, d, match;
        if ((match = q.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [y, m, d] = match.slice(1).map(Number);
        else if ((match = q.match(/^(?:ngay\s*)?(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2}|\d{4}))?$/))) {
          d = Number(match[1]); m = Number(match[2]);
          y = match[3] ? (match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3])) : viewYear; // No year given = the year being viewed
        } else return null;
        const date = new Date(y, m - 1, d);
        return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null; // Reject dates that don't exist (31/02)
      }
      function updateDateHint() {
        dateTarget = parseDateQuery(query);
        const box = $('dateHint');
        box.hidden = !query.trim();
        box.classList.toggle('results', !dateTarget);
        if (box.hidden) return;
        if (dateTarget) { box.innerHTML = `<button type="button" id="dateGo">📅 Đi tới <b>${escapeHtml(cap(fullDate.format(dateTarget)))}</b><kbd>↵ Enter</kbd></button>`; return; }
        const { results, words } = searchAll(query);
        const icon = { note: '📝', task: '☐', rule: '↻' };
        // Cut a snippet around the first keyword found
        const snippet = (text) => {
          const flat = text.normalize('NFC').replace(/\s+/g, ' ');
          const hay = norm(flat);
          const at = Math.min(...words.map((w) => hay.indexOf(w)).filter((i) => i >= 0), flat.length);
          const from = at < flat.length ? Math.max(0, at - 20) : 0;
          return (from ? '…' : '') + flat.slice(from, from + 80) + (flat.length > from + 80 ? '…' : '');
        };
        box.innerHTML = results.slice(0, 30).map((f) => `<button type="button" data-go="${f.key}"><span aria-hidden="true">${icon[f.kind]}</span><span class="sr-text">${escapeHtml(snippet(f.text))}</span><small>${f.key.slice(8)}/${f.key.slice(5, 7)}/${f.key.slice(0, 4)}</small></button>`).join('')
          || '<div class="empty">Không tìm thấy kết quả.</div>';
      }
      function goToDate(date) {
        query = ''; dateTarget = null;
        $('searchInput').value = ''; $('dateHint').hidden = true;
        selectDate(date, true);
      }
      $('searchInput').addEventListener('input', (event) => { query = event.target.value; updateDateHint(); renderCalendar(); });
      $('searchInput').addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && !event.isComposing) {
          const first = $('dateHint').querySelector('[data-go]');
          if (dateTarget) { event.preventDefault(); goToDate(dateTarget); }
          else if (first) { event.preventDefault(); goToDate(parseKey(first.dataset.go)); }
        }
        else if (event.key === 'Escape' && query) { query = ''; event.target.value = ''; updateDateHint(); renderCalendar(); }
      });
      $('dateHint').addEventListener('click', (event) => {
        const result = event.target.closest('[data-go]');
        if (result) goToDate(parseKey(result.dataset.go));
        else if (event.target.closest('#dateGo') && dateTarget) goToDate(dateTarget);
      });
      document.addEventListener('mousedown', (event) => { if (!event.target.closest('.search-box')) $('dateHint').hidden = true; });
      $('searchInput').addEventListener('focus', updateDateHint);
      /* Mini calendar for picking a date (custom-drawn so it works in every browser) */
      let pickerMonth = new Date(today);
      function drawPicker() {
        const y = pickerMonth.getFullYear(), m = pickerMonth.getMonth();
        const offset = (new Date(y, m, 1).getDay() + 6) % 7;
        const count = new Date(y, m + 1, 0).getDate();
        const days = Array.from({ length: count }, (_, i) => {
          const key = keyOf(new Date(y, m, i + 1));
          return `<button type="button" class="pk-day ${key === selKey() ? 'on' : ''} ${key === keyOf(today) ? 'now' : ''}" data-pick="${key}">${i + 1}</button>`;
        }).join('');
        const monthShort = dateFmt({ month: 'long' });
        const months = Array.from({ length: 12 }, (_, i) => `<option value="${i}" ${i === m ? 'selected' : ''}>${escapeHtml(cap(monthShort.format(new Date(2000, i, 1))))}</option>`).join('');
        const first = Math.min(1900, y), last = Math.max(2100, y);
        const years = Array.from({ length: last - first + 1 }, (_, i) => `<option value="${first + i}" ${first + i === y ? 'selected' : ''}>${first + i}</option>`).join('');
        $('picker').innerHTML = `<div class="pk-head"><button type="button" data-step="-1" aria-label="Tháng trước">‹</button><select data-part="month" aria-label="Month">${months}</select><select data-part="year" aria-label="Year">${years}</select><button type="button" data-step="1" aria-label="Tháng sau">›</button></div>
          <div class="pk-grid">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => `<small>${d}</small>`).join('')}${'<span></span>'.repeat(offset)}${days}</div>`;
      }
      function togglePicker(open) {
        $('picker').hidden = !open;
        $('jumpBtn').setAttribute('aria-expanded', String(open));
      }
      $('jumpBtn').addEventListener('click', () => {
        if (!$('picker').hidden) { togglePicker(false); return; }
        pickerMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
        drawPicker(); togglePicker(true);
      });
      $('picker').addEventListener('change', (event) => {
        const part = event.target.dataset.part;
        if (!part) return;
        const value = Number(event.target.value);
        pickerMonth = new Date(part === 'year' ? value : pickerMonth.getFullYear(), part === 'month' ? value : pickerMonth.getMonth(), 1);
        drawPicker();
        $('picker').querySelector(`[data-part="${part}"]`).focus();
      });
      $('picker').addEventListener('click', (event) => {
        const step = event.target.closest('[data-step]');
        if (step) {
          const n = Number(step.dataset.step);
          pickerMonth = new Date(pickerMonth.getFullYear(), pickerMonth.getMonth() + n, 1);
          drawPicker();
          $('picker').querySelector(`[data-step="${n}"]`).focus();
          return;
        }
        const day = event.target.closest('[data-pick]');
        if (day) { togglePicker(false); goToDate(parseKey(day.dataset.pick)); }
      });
      document.addEventListener('mousedown', (event) => { if (!event.target.closest('.jump')) togglePicker(false); });
      document.addEventListener('keydown', (event) => { if (event.key === 'Escape') togglePicker(false); });
      document.addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, textarea, select, [contenteditable]')) return;
        if (event.key === '/') { event.preventDefault(); $('searchInput').focus(); }
        else if (event.key === 't' && currentPage === 'lich') selectDate(today, true);
        else if (event.key === '?') $('helpDlg').showModal();
      });

      /* ---------- Backup / restore / sync across tabs ---------- */
      $('exportBtn').addEventListener('click', () => {
        flushSave();
        const payload = { version: 3, data: store, meta: { labels: meta.labels, rules: meta.rules, spans: meta.spans }, modules: mods };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `lich-sao-luu-${keyOf(today)}.json` });
        link.click();
        URL.revokeObjectURL(link.href);
      });
      $('importBtn').addEventListener('click', () => $('importInput').click());
      $('importInput').addEventListener('change', async (event) => {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          const incoming = parsed && parsed.data ? parsed.data : parsed;
          if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) throw new Error('invalid');
          const before = JSON.stringify({ store, meta, mods });
          Object.entries(incoming).forEach(([key, value]) => { if (isKey(key) && value && typeof value === 'object') store[key] = value; });
          const extra = (parsed && parsed.meta) || {};
          mergeModules(parsed && parsed.modules);
          (extra.labels || []).forEach((l) => { if (l && l.id && l.name && isHex(l.color) && !labelOf(l.id)) meta.labels.push({ id: String(l.id), name: String(l.name), color: l.color }); });
          (extra.rules || []).forEach((r) => {
            if (r && r.id && r.text && FREQ[r.freq] && isKey(r.start) && !meta.rules.some((x) => x.id === r.id)) {
              meta.rules.push({ id: String(r.id), text: String(r.text), label: r.label || '', freq: r.freq, time: timeOf(r.time), star: Boolean(r.star), subs: Array.isArray(r.subs) ? r.subs.map(String) : [], subDone: r.subDone && typeof r.subDone === 'object' ? r.subDone : {}, start: r.start, done: r.done && typeof r.done === 'object' ? r.done : {} });
            }
          });
          if (!Array.isArray(meta.spans)) meta.spans = [];
          (extra.spans || []).forEach((s) => {
            if (s && s.id && s.text && isKey(s.start) && isKey(s.end) && !meta.spans.some((x) => x.id === s.id)) meta.spans.push({ id: String(s.id), text: String(s.text), label: s.label || '', start: s.start, end: s.end });
          });
          persist(); persistMeta(); renderLabels(); renderAll();
          showToast('Đã khôi phục dữ liệu', () => { ({ store, meta, mods } = JSON.parse(before)); persist(); persistMeta(); persistMods(); renderLabels(); renderAll(); route(); });
        } catch { showToast('File sao lưu không hợp lệ.'); }
      });
      window.addEventListener('storage', (event) => {
        if (event.key === META_KEY) {
          try { Object.assign(meta, JSON.parse(event.newValue || '{}')); } catch { /* keep as is */ }
          applyTheme(); renderLabels();
        } else if (event.key === STORAGE_KEY) {
          try { store = JSON.parse(event.newValue || '{}') || {}; } catch { store = {}; }
        } else return;
        refresh();
        if (document.activeElement !== noteEditor) renderNote();
      });

      /* ---------- Timed task reminders ---------- */
      const reminded = new Set();
      function beep() {
        try {
          const ctx = new (window.AudioContext || window.webkitAudioContext)();
          const osc = ctx.createOscillator();
          osc.frequency.value = 880; osc.connect(ctx.destination);
          osc.start(); osc.stop(ctx.currentTime + 0.25);
        } catch { /* browser blocked audio: ignore */ }
      }
      function checkReminders() {
        const now = new Date();
        const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        itemsFor(keyOf(day), day).forEach((t) => {
          const id = `${keyOf(day)}|${t.src}|${t.ref}|${t.time}`;
          if (!t.time || t.done || t.time !== hhmm || reminded.has(id)) return;
          reminded.add(id);
          showToast(`⏰ ${t.time} · ${t.text}`); beep();
          if ('Notification' in window && Notification.permission === 'granted') new Notification(I18N.t('Nhắc việc'), { body: `${t.time} · ${t.text}` });
        });
      }
      setInterval(checkReminders, 15000);

      /* ---------- Inline task editing (double-click) ---------- */
      $('taskList').addEventListener('dblclick', (event) => {
        const span = event.target.closest('.task-text');
        if (!span) return;
        const { src, ref } = span.closest('li').querySelector('input[type="checkbox"]').dataset;
        const input = Object.assign(document.createElement('input'), { className: 'task-input', value: span.textContent, maxLength: 120 });
        span.replaceWith(input); input.focus(); input.select();
        let finished = false;
        const finish = (save) => {
          if (finished) return;
          finished = true;
          const text = input.value.trim().normalize('NFC');
          if (save && text) {
            if (src === 'rule') { meta.rules.find((r) => r.id === ref).text = text; persistMeta(); }
            else mutate(selKey(), (data) => { data.tasks[Number(ref)].text = text; });
          }
          refresh();
        };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); });
        input.addEventListener('blur', () => finish(true));
      });

      /* ---------- "Upcoming" strip, label renaming, summary copy ---------- */
      $('upcoming').addEventListener('click', (event) => {
        const card = event.target.closest('[data-date]');
        if (card) selectDate(parseKey(card.dataset.date));
      });
      const renameLabel = (event) => {
        const button = event.target.closest('[data-label]');
        const label = button && !removingLabels && labelOf(button.dataset.label);
        if (!label) return;
        event.preventDefault();
        const name = (prompt(I18N.t('Đổi tên nhãn:'), label.name) || '').trim().slice(0, 20);
        if (name) { label.name = name; persistMeta(); renderLabels(); refresh(); }
      };
      $('labelBar').addEventListener('dblclick', renameLabel);
      $('labelBar').addEventListener('contextmenu', renameLabel);
      $('copyBtn').addEventListener('click', async () => {
        flushSave();
        const key = selKey();
        const lines = [cap(fullDate.format(selectedDate))];
        const tags = tagsOf(key).map((l) => '#' + l.name).join(' ');
        if (tags) lines.push(tags);
        const note = noteEditor.innerText.trim();
        if (note) lines.push('', note);
        const items = itemsFor(key, selectedDate);
        if (items.length) lines.push('', ...items.flatMap((t) => [`${t.done ? '[x]' : '[ ]'} ${t.time ? t.time + ' ' : ''}${t.text}`, ...t.subs.map((x) => `    ${x.done ? '[x]' : '[ ]'} ${x.text}`)]));
        try { await navigator.clipboard.writeText(lines.join('\n').normalize('NFC')); showToast('Đã sao chép tóm tắt ngày.'); }
        catch { showToast('Không thể sao chép (trình duyệt chặn).'); }
      });

      /* ---------- Focus timer (Pomodoro) ---------- */
      const cleanPresets = (list) => [...new Set((Array.isArray(list) ? list : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 180))].slice(0, 8);
      let PRESETS = cleanPresets(meta.presets);
      if (!PRESETS.length) PRESETS = [5, 15, 25, 45];
      const mmss = (sec) => `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
      let focusMin = PRESETS.includes(25) ? 25 : PRESETS[0], focusLeft = focusMin * 60, focusEnd = 0, focusTimer = null;
      function drawFocus() {
        $('focusPreset').textContent = `${focusMin}′`;
        $('focusPreset').title = `Đổi thời lượng (${PRESETS.join(' / ')} phút)`;
        $('focusTime').textContent = mmss(focusLeft);
        $('focusToggle').textContent = focusTimer ? '⏸' : '▶';
        document.title = focusTimer ? `${mmss(focusLeft)} · ${I18N.t('Lịch tháng')}` : I18N.t('Lịch tháng');
      }
      function stopFocus() { clearInterval(focusTimer); focusTimer = null; }

      /* ---------- 30-second alarm when the countdown ends ---------- */
      const ALARM_SECONDS = 30;
      let alarmCtx = null, alarmOut = null, alarmTimeout = null;
      function unlockAlarm() {
        try {
          alarmCtx = alarmCtx || new (window.AudioContext || window.webkitAudioContext)();
          alarmCtx.resume();
        } catch { /* browser does not support audio */ }
      }
      function silenceAlarm() {
        clearTimeout(alarmTimeout);
        alarmOut?.disconnect(); alarmOut = null;
      }
      function startAlarm(message) {
        silenceAlarm();
        $('alarmMsg').textContent = message;
        if (!$('alarmDlg').open) $('alarmDlg').showModal();
        unlockAlarm();
        if (alarmCtx) {
          alarmOut = alarmCtx.createGain();
          alarmOut.connect(alarmCtx.destination);
          // 4 beeps per second; scheduled ahead on the audio clock so background tabs stay steady
          for (let second = 0; second < ALARM_SECONDS; second++) {
            for (let i = 0; i < 4; i++) {
              const at = alarmCtx.currentTime + second + i * 0.15;
              const osc = alarmCtx.createOscillator(), gain = alarmCtx.createGain();
              osc.type = 'square'; osc.frequency.value = 988;
              gain.gain.setValueAtTime(0.18, at);
              gain.gain.exponentialRampToValueAtTime(0.001, at + 0.11);
              osc.connect(gain); gain.connect(alarmOut);
              osc.start(at); osc.stop(at + 0.12);
            }
          }
        }
        alarmTimeout = setTimeout(() => $('alarmDlg').close(), ALARM_SECONDS * 1000);
      }
      $('alarmStop').addEventListener('click', () => $('alarmDlg').close());
      $('alarmDlg').addEventListener('close', silenceAlarm); // also when Esc is pressed
      $('focusToggle').addEventListener('click', () => {
        if (focusTimer) { stopFocus(); drawFocus(); return; }
        unlockAlarm(); // unlock audio right when ▶ is pressed, so the browser allows the alarm later
        focusEnd = Date.now() + focusLeft * 1000;
        focusTimer = setInterval(() => {
          focusLeft = Math.max(0, Math.round((focusEnd - Date.now()) / 1000));
          if (!focusLeft) { stopFocus(); focusLeft = focusMin * 60; startAlarm(`🎉 Xong ${focusMin} phút tập trung! Nghỉ một chút nhé.`); }
          drawFocus();
        }, 500);
        drawFocus();
      });
      $('focusEdit').addEventListener('click', () => {
        $('focusInput').value = PRESETS.join(', ');
        $('focusError').hidden = true;
        $('focusDlg').showModal();
        $('focusInput').select();
      });
      function savePresets() {
        const list = cleanPresets($('focusInput').value.split(/[^0-9.]+/).filter(Boolean));
        if (!list.length) { $('focusError').hidden = false; return; }
        PRESETS = list; meta.presets = list; persistMeta();
        stopFocus(); focusMin = list[0]; focusLeft = focusMin * 60; drawFocus();
        $('focusDlg').close();
      }
      $('focusSave').addEventListener('click', savePresets);
      $('focusInput').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); savePresets(); } });
      $('focusCancel').addEventListener('click', () => $('focusDlg').close());
      $('focusReset').addEventListener('click', () => { stopFocus(); focusLeft = focusMin * 60; drawFocus(); });
      $('focusPreset').addEventListener('click', () => {
        stopFocus();
        focusMin = PRESETS[(PRESETS.indexOf(focusMin) + 1) % PRESETS.length];
        focusLeft = focusMin * 60;
        drawFocus();
      });

      /* ---------- Header menus, shortcuts dialog, back-to-calendar button ---------- */
      const menus = [['viewMenuBtn', 'viewMenu'], ['moreMenuBtn', 'moreMenu'], ['accBtn', 'accMenu']];
      function closeMenus() { menus.forEach(([button, menu]) => { $(menu).hidden = true; $(button).setAttribute('aria-expanded', 'false'); }); }
      menus.forEach(([button, menu]) => $(button).addEventListener('click', () => {
        const willOpen = $(menu).hidden;
        closeMenus();
        $(menu).hidden = !willOpen;
        $(button).setAttribute('aria-expanded', String(willOpen));
      }));
      document.addEventListener('mousedown', (event) => { if (!event.target.closest('.menu-wrap')) closeMenus(); });
      document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMenus(); });
      $('moreMenu').addEventListener('click', (event) => { if (event.target.closest('button')) closeMenus(); });
      $('helpBtn').addEventListener('click', () => $('helpDlg').showModal());
      // Bug report: fill in the form, then open a pre-written email in the mail app
      $('bugBtn').addEventListener('click', () => { location.hash = 'bao-loi'; });
      $('bugForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const name = $('bugName').value.trim(), email = $('bugEmail').value.trim(), text = $('bugDesc').value.trim();
        if (!name || !text) return;
        const body = [`${I18N.t('Tên:')} ${name}`, `Email: ${email}`, '', I18N.t('Mô tả lỗi:'), text.replace(/\r?\n/g, '\r\n'), '', '---',
          `${document.documentElement.lang} | ${document.documentElement.dataset.style || 'plain'} | ${innerWidth}x${innerHeight}`,
          navigator.userAgent].join('\r\n');
        const link = document.createElement('a');
        link.href = `mailto:huuduydang2206@gmail.com?subject=${encodeURIComponent(`${I18N.t('[YARUKI] Báo lỗi')} - ${name}`)}&body=${encodeURIComponent(body)}`;
        link.click();
      });
      $('helpClose').addEventListener('click', () => $('helpDlg').close());
      $('backTop').addEventListener('click', () => document.querySelector('.calendar').scrollIntoView({ behavior: 'smooth', block: 'start' }));

      /* ---------- Mini checklist (subtasks) ----------
         Own task: task.subs = [{ text, done }]. Recurring: rule.subs = [text] and rule.subDone[date] = [completed indexes]. */
      function focusSubInput() { const input = $('taskList').querySelector('.sub-input'); if (input) input.focus(); }
      function addSub({ src, ref }, value) {
        const text = value.trim().normalize('NFC');
        if (!text) return;
        if (src === 'rule') {
          const rule = meta.rules.find((r) => r.id === ref);
          (rule.subs = rule.subs || []).push(text);
          if (rule.done) delete rule.done[selKey()]; // A new unfinished subtask → parent task is not done
          persistMeta();
        } else mutate(selKey(), (data) => {
          const task = data.tasks[Number(ref)];
          (task.subs = Array.isArray(task.subs) ? task.subs : []).push({ text, done: false });
          task.done = false;
        });
        subOpen = `${src}:${ref}`;
        refresh(); focusSubInput();
      }
      // When every subtask is done, the parent is checked automatically
      function toggleSub({ src, ref, sub }, checked) {
        const index = Number(sub), key = selKey();
        if (src === 'rule') {
          const rule = meta.rules.find((r) => r.id === ref);
          rule.subDone = rule.subDone || {}; rule.done = rule.done || {};
          const doneSet = new Set(rule.subDone[key] || []);
          if (checked) doneSet.add(index); else doneSet.delete(index);
          rule.subDone[key] = [...doneSet];
          if (doneSet.size === rule.subs.length) rule.done[key] = true; else delete rule.done[key];
          persistMeta();
        } else mutate(key, (data) => { const task = data.tasks[Number(ref)]; task.subs[index].done = checked; task.done = task.subs.every((x) => x.done); });
        refresh();
      }
      function removeSub({ src, ref, subDel }) {
        const index = Number(subDel);
        if (src === 'rule') {
          const rule = meta.rules.find((r) => r.id === ref);
          rule.subs.splice(index, 1);
          Object.keys(rule.subDone || {}).forEach((k) => { rule.subDone[k] = rule.subDone[k].filter((i) => i !== index).map((i) => (i > index ? i - 1 : i)); });
          persistMeta();
        } else mutate(selKey(), (data) => { data.tasks[Number(ref)].subs.splice(index, 1); });
        refresh();
      }
      $('taskList').addEventListener('keydown', (event) => {
        const input = event.target.closest('.sub-input');
        if (!input) return;
        if (event.key === 'Enter') { event.preventDefault(); addSub(input.dataset, input.value); }
        else if (event.key === 'Escape') { subOpen = null; renderTasks(); }
      });

      /* ---------- Drag a day's own task to another day on the calendar ---------- */
      $('taskList').addEventListener('dragstart', (event) => {
        const item = event.target.closest('li[draggable="true"]');
        if (!item) return;
        event.dataTransfer.setData('text/plain', JSON.stringify({ key: selKey(), ref: Number(item.dataset.ref) }));
        event.dataTransfer.effectAllowed = 'move';
      });
      grid.addEventListener('dragover', (event) => {
        const cell = event.target.closest('.day');
        if (cell) { event.preventDefault(); cell.classList.add('drop'); }
      });
      grid.addEventListener('dragleave', (event) => { const cell = event.target.closest('.day'); if (cell) cell.classList.remove('drop'); });
      grid.addEventListener('drop', (event) => {
        const cell = event.target.closest('.day');
        if (!cell) return;
        event.preventDefault();
        let payload;
        try { payload = JSON.parse(event.dataTransfer.getData('text/plain')); } catch { return; }
        const from = payload.key, target = cell.dataset.date;
        const task = tasksOf(store[from])[payload.ref];
        if (!task || from === target) { renderCalendar(); return; }
        const [snapFrom, snapTarget] = [snapshot(from), snapshot(target)];
        mutate(from, (data) => data.tasks.splice(payload.ref, 1));
        mutate(target, (data) => data.tasks.push(task));
        refresh();
        const [, month, day] = target.split('-');
        showToast(`Đã chuyển “${task.text}” sang ${day}/${month}`, () => { restore(from, snapFrom); restore(target, snapTarget); });
      });

      /* Print version: builds a separate table of the viewed month, independent of the theme */
      const printSheet = document.createElement('section');
      printSheet.id = 'printSheet';
      document.body.append(printSheet);
      function buildPrintSheet() {
        pageStyle.textContent = '';
        flushSave();
        const offset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
        const count = new Date(viewYear, viewMonth + 1, 0).getDate();
        const text = (value) => `<div><span class="sr-text">${escapeHtml(value)}</span></div>`;
        const cells = Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, i) => {
          const day = i - offset + 1;
          if (day < 1 || day > count) return '<td></td>';
          const date = new Date(viewYear, viewMonth, day), key = keyOf(date);
          const html = store[key] ? getNoteHtml(store[key]) : '';
          const note = noteToText(html) || (html.includes('<img ') ? I18N.t('[Ảnh]') : '');
          const tasks = itemsFor(key, date).map((t) => text(`${t.done ? '☑' : '☐'} ${t.time ? t.time + ' ' : ''}${t.text}`)).join('');
          return `<td><b>${day}</b>${note ? text(note) : ''}${tasks}</td>`;
        });
        const rows = [];
        for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).join('')}</tr>`);
        printSheet.innerHTML = `<h1>${escapeHtml(cap(monthName.format(new Date(viewYear, viewMonth, 1))))}</h1>
          <table><thead><tr>${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => `<th>${I18N.t(d)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
      }
      let cardPrint = null; // deck being printed ('' = all), null = printing the calendar
// Paper orientation: calendar is landscape, cards are portrait
const pageStyle = document.createElement('style');
document.head.append(pageStyle);
// Estimated text width: Japanese/Chinese characters count double a Latin letter
const textWidth = (t) => [...String(t || '')].reduce((n, ch) => n + (/[\u2e80-\u9fff\uff00-\uff60]/.test(ch) ? 2 : 1), 0);
// Column widths by content: Example column 44–60%, the rest split between both sides (each at least 18%)
function cardColumns(list) {
const typical = (values) => { const n = values.map(textWidth).filter(Boolean).sort((a, b) => a - b); return n.length ? Math.max(6, n[Math.floor((n.length - 1) * 0.8)]) : 6; };
const front = typical(list.map((c) => c.front)), back = typical(list.map((c) => c.back));
const example = typical(list.flatMap((c) => c.example ? [c.example.jp, c.example.tr] : []));
const ex = Math.round(Math.min(60, Math.max(44, 100 * example / (example + front + back))));
const rest = 100 - ex;
const f = Math.round(Math.min(rest - 18, Math.max(18, rest * front / (front + back))));
return [f, rest - f, ex];
}
// Often forgotten: ease was lowered, or "Again" was pressed and the interval is still under 21 days
const isHard = (c) => c.ease < 2.5 || (c.lapses > 0 && c.ivl < 21);
const printCards = (deck) => mods.cards.filter((c) => (!deck || c.deck === deck) && (!$('fcPdfHard').checked || isHard(c)));
function buildCardSheet() {
pageStyle.textContent = '@page { size: A4 portrait; margin: 10mm; }';
const list = printCards(cardPrint).sort((a, b) => a.deck.localeCompare(b.deck));
const mode = $('fcPdfMode').value;
const example = (ex) => ex ? `<div lang="ja">${escapeHtml(ex.jp)}</div>${ex.tr && mode !== 'back' ? `<div class="fc-print-tr">${escapeHtml(ex.tr)}</div>` : ''}` : '';
printSheet.innerHTML = `<h1>${escapeHtml(cardPrint || 'Tất cả bộ thẻ')} (${list.length} thẻ${$('fcPdfHard').checked ? ' hay quên' : ''})</h1><table class="fc-print"><colgroup>${cardColumns(list).map((w) => `<col style="width:${w}%">`).join('')}</colgroup><thead><tr><th>Mặt trước</th><th>Mặt sau</th><th>Ví dụ</th></tr></thead><tbody>${list.map((c) => `<tr><td lang="ja">${escapeHtml(c.front)}</td><td>${mode === 'back' ? '' : escapeHtml(c.back)}</td><td>${mode === 'ex' ? '' : example(c.example)}</td></tr>`).join('')}</tbody></table>`;
}
window.addEventListener('beforeprint', () => (cardPrint === null ? buildPrintSheet() : buildCardSheet()));
window.addEventListener('afterprint', () => { cardPrint = null; });

      $('insights').addEventListener('toggle', renderInsights);
      $('printBtn').addEventListener('click', () => { cardPrint = null; buildPrintSheet(); window.print(); });

      /* ======================= ECOSYSTEM: each module is its own page with its own data (separate from the calendar) ======================= */
      const MOD_KEYS = { habits: 'ngay-thang-habits-v1', cards: 'ngay-thang-cards-v1', notes: 'ngay-thang-notes-v1', money: 'ngay-thang-money-v1', study: 'ngay-thang-study-v1' };
      let mods = {};
      Object.entries(MOD_KEYS).forEach(([name, key]) => {
        try { const value = JSON.parse(localStorage.getItem(ACCOUNT.key(key))); mods[name] = Array.isArray(value) ? value : []; } catch { mods[name] = []; }
      });
      function persistMods() {
        Object.entries(MOD_KEYS).forEach(([name, key]) => { try { localStorage.setItem(ACCOUNT.key(key), JSON.stringify(mods[name])); } catch { showToast('Không thể lưu dữ liệu (bộ nhớ trình duyệt bị chặn hoặc đã đầy).'); } });
      }
      // Restore: add missing items (by id), keep current data
      function mergeModules(incoming) {
        if (!incoming || typeof incoming !== 'object') return;
        Object.keys(MOD_KEYS).forEach((name) => {
          (Array.isArray(incoming[name]) ? incoming[name] : []).forEach((item) => {
            if (item && item.id && !mods[name].some((x) => x.id === item.id)) mods[name].push(item);
          });
        });
        persistMods(); route();
      }
      const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
      const todayStr = () => keyOf(today);
      const shortDate = (k) => `${k.slice(8)}/${k.slice(5, 7)}`;
      const moneyFmt = new Intl.NumberFormat('vi-VN');
      // Remove an item, with Undo
      function removeItem(name, id, label) {
        const before = JSON.stringify(mods[name]);
        mods[name] = mods[name].filter((x) => x.id !== id);
        persistMods(); route();
        showToast(`Đã xóa ${label}`, () => { mods[name] = JSON.parse(before); persistMods(); route(); });
      }

      /* ---------- Habits: 14-day check grid + consecutive-day streak ---------- */
      function habitStreak(habit) {
        let n = 0;
        for (let i = habit.days[todayStr()] ? 0 : 1; i < 800 && habit.days[keyOf(addDays(today, -i))]; i++) n++;
        return n;
      }
      // Daily sprout: seed → sprout → more leaves → bloom (when all habits are done)
      function sprout(done, total, i = 0) {
        if (!done) return '<ellipse rx="6" ry="3" fill="#c69a6d"/><ellipse cy="-2" rx="3.5" ry="2.6" fill="#8d6844"/>';
        const ratio = done / total, h = 16 + ratio * 24, bend = (i % 2 ? -1 : 1) * (2 + (i % 3));
        // Point on the curved stem, so leaves always grow from the stem
        const at = (t) => [2 * (1 - t) * t * bend, -h * t];
        const leaf = (t, side, size, delay) => {
          const [x, y] = at(t);
          return `<g transform="translate(${x} ${y}) scale(${side} 1) rotate(-18)"><g class="gp-leaf" style="animation-delay:${delay}s"><path d="M0 0C${size * 0.25} ${-size * 0.75} ${size * 0.9} ${-size * 0.65} ${size * 1.15} ${-size * 0.15}C${size * 0.75} ${size * 0.4} ${size * 0.25} ${size * 0.35} 0 0Z" fill="${side > 0 ? '#6cc163' : '#58ad55'}"/><path d="M1 0Q${size * 0.5} ${-size * 0.22} ${size * 0.95} ${-size * 0.17}" fill="none" stroke="#d6f2c8" stroke-width=".8" stroke-linecap="round"/></g></g>`;
        };
        const size = 6 + ratio * 8;
        let art = `<path d="M0 0Q${bend} ${-h / 2} 0 ${-h}" fill="none" stroke="#4a9a4c" stroke-width="${1.6 + ratio * 1.6}" stroke-linecap="round"/>` + leaf(1, -1, size, 0) + leaf(1, 1, size, -0.6);
        if (done >= 2) art += leaf(0.55, -1, size * 0.8, -1.1);
        if (done >= 3) art += leaf(0.35, 1, size * 0.8, -1.7);
        if (done === total) {
          const petals = (turn, r, fill) => [0, 72, 144, 216, 288].map((deg) => `<ellipse cy="${-r}" rx="${r * 0.72}" ry="${r}" fill="${fill}" transform="rotate(${deg + turn})"/>`).join('');
          art += `<g transform="translate(0 ${-h - 4})"><g class="gp-bloom">${petals(36, 5, '#f9a9c0')}${petals(0, 4.2, '#f47fa3')}<circle r="3.2" fill="#ffd34d"/><circle cx="-1" cy="-1" r="1" fill="#fff3b0"/></g></g>`;
        }
        return `<g class="gp-sway" style="animation-delay:${-(i % 7) * 0.45}s">${art}</g>`;
      }
      const grown = {}; // Tasks already drawn per day: only a changed plant "grows" again
      let gardenFresh = true;
      window.addEventListener('hashchange', () => { gardenFresh = true; });
      function renderGarden(days) {
        const total = mods.habits.length;
        $('habitChart').hidden = !total;
        if (!total) return;
        const W = Math.max(14, days.length) * 48; // few days early in the month: don't enlarge the plants
        const points = days.map((d, i) => {
          const k = keyOf(d), done = mods.habits.filter((h) => h.days[k]).length;
          return { k, done, x: 24 + i * 48, y: 140 - (done / total) * 80 };
        });
        const curve = points.slice(1).map((p, i) => { const q = points[i]; return `C${q.x + 24} ${q.y} ${p.x - 24} ${p.y} ${p.x} ${p.y}`; }).join('');
        const start = `M${points[0].x} ${points[0].y}`;
        $('habitChart').innerHTML = `<b>🌱 Vườn thói quen</b><div class="hint">Làm càng nhiều thói quen trong ngày, mầm cây càng lớn.</div>
          <svg viewBox="0 0 ${W} 170" style="min-width:${days.length * 30}px">
            <path d="M0 140H${W}" stroke="var(--line)" stroke-width="1.5"/>
            <path d="${start}${curve}V140H24Z" fill="var(--accent)" opacity=".1"/>
            <path d="${start}${curve}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round"/>
            ${points.map((p, i) => `<g><title>${shortDate(p.k)}: ${p.done}/${total} thói quen</title><g transform="translate(${p.x} ${p.y})"><g class="${gardenFresh || grown[p.k] !== p.done ? 'gp-grow' : ''}" style="animation-delay:${gardenFresh ? i * 0.07 : 0}s">${sprout(p.done, total, i)}</g></g><text x="${p.x}" y="154">${shortDate(p.k)}</text><text x="${p.x}" y="167">${p.done}/${total}</text></g>`).join('')}
          </svg>`;
        points.forEach((p) => { grown[p.k] = p.done; });
        gardenFresh = false;
      }
      // Year heatmap: the darker the cell, the more habits done that day
      function renderHeat() {
        const total = mods.habits.length, box = $('habitHeat');
        box.hidden = !total;
        if (!total) return;
        const year = today.getFullYear(), first = new Date(year, 0, 1), blank = (first.getDay() + 6) % 7;
        const cells = Array.from({ length: blank }, () => '<i class="none"></i>');
        for (let d = first; d.getFullYear() === year; d = addDays(d, 1)) {
          const k = keyOf(d), done = mods.habits.filter((h) => h.days[k]).length;
          const level = done ? Math.min(4, Math.ceil((done / total) * 4)) : 0;
          cells.push(`<i data-l="${level}" class="${k === todayStr() ? 'now' : ''} ${k > todayStr() ? 'future' : ''}" title="${shortDate(k)}: ${done}/${total} thói quen"></i>`);
        }
        const months = Array.from({ length: 12 }, (_, m) => `<span style="grid-column:${Math.floor((blank + Math.round((new Date(year, m, 1) - first) / 864e5)) / 7) + 1} / span 4">T${m + 1}</span>`).join('');
        box.innerHTML = `<b>Bản đồ thói quen ${year}</b><div class="heat-scroll"><div class="heat-months">${months}</div><div class="heat-grid">${cells.join('')}</div></div>
          <div class="heat-legend"><span>Ít</span>${[0, 1, 2, 3, 4].map((l) => `<i data-l="${l}"></i>`).join('')}<span>Nhiều</span></div>`;
        const scroll = box.querySelector('.heat-scroll'), now = box.querySelector('.now');
        scroll.scrollLeft = now.offsetLeft - scroll.clientWidth + 40;
      }

      function renderHabits() {
        renderHeat();
        const count = today.getDate(); // From the 1st of the month to today
        const days = Array.from({ length: count }, (_, i) => addDays(today, i - count + 1));
        renderGarden(days);
        const doneToday = mods.habits.filter((h) => h.days[todayStr()]).length;
        $('habitInfo').textContent = mods.habits.length ? `Hôm nay: ${doneToday}/${mods.habits.length} thói quen` : '';
        $('habitList').innerHTML = mods.habits.length
          ? `<div class="hb-row hb-head" style="--n:${count}"><span></span>${days.map((d) => `<span>${d.getDate()}</span>`).join('')}<span></span></div>`
            + mods.habits.map((h) => {
              const last30 = Array.from({ length: 30 }, (_, i) => h.days[keyOf(addDays(today, -i))]).filter(Boolean).length;
              const cells = days.map((d) => { const k = keyOf(d); return `<button type="button" class="hb ${h.days[k] ? 'on' : ''} ${k === todayStr() ? 'now' : ''}" data-habit="${h.id}" data-day="${k}" aria-pressed="${Boolean(h.days[k])}" aria-label="${escapeHtml(h.name)} ngày ${shortDate(k)}"></button>`; }).join('');
              return `<div class="hb-row" style="--n:${count}"><span class="hb-name"><button type="button" class="hb-icon" data-icon="${h.id}" title="Đổi biểu tượng" aria-label="Đổi biểu tượng">${escapeHtml(h.icon)}</button> <span class="hb-title" data-name="${h.id}" tabindex="0" title="Nhấp đúp để sửa">${escapeHtml(h.name)}</span><small>🔥 ${habitStreak(h)} ngày liên tiếp · ${last30}/30 ngày qua</small></span>${cells}<button type="button" class="delete-btn" data-del="${h.id}" aria-label="Xóa thói quen">×</button></div>`;
            }).join('')
          : '<p class="empty">Chưa có thói quen nào. Hãy bắt đầu bằng một việc thật nhỏ, ví dụ “Học 10 phút”.</p>';
        // Pre-scroll to today
        [$('habitList'), $('habitChart')].forEach((box) => { box.scrollLeft = box.scrollWidth; });
      }
      $('habitForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const name = $('habitName').value.trim().normalize('NFC');
        if (!name) return;
        mods.habits.push({ id: uid(), name, icon: $('habitIcon').value, days: {} });
        $('habitName').value = ''; persistMods(); renderHabits();
      });
      // Edit a habit in place: swap the element for an input / select. Enter or blur = save, Esc = cancel
      function editHabit(target, control, id, field) {
        target.replaceWith(control);
        control.focus();
        let finished = false;
        const finish = (save) => {
          if (finished) return;
          finished = true;
          const habit = mods.habits.find((h) => h.id === id);
          const value = control.value.trim().normalize('NFC');
          if (save && habit && value) { habit[field] = value; persistMods(); }
          renderHabits();
        };
        control.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') finish(false); });
        control.addEventListener('blur', () => finish(true));
        if (control.tagName === 'SELECT') control.addEventListener('change', () => finish(true));
      }
      function renameHabit(span) {
        const input = Object.assign(document.createElement('input'), { className: 'task-input', value: span.textContent, maxLength: 40 });
        input.setAttribute('aria-label', 'Tên thói quen');
        editHabit(span, input, span.dataset.name, 'name');
        input.select();
      }
      $('habitList').addEventListener('dblclick', (event) => {
        const span = event.target.closest('.hb-title');
        if (span) renameHabit(span);
      });
      $('habitList').addEventListener('keydown', (event) => {
        if (event.key === 'Enter' && event.target.classList.contains('hb-title')) { event.preventDefault(); renameHabit(event.target); }
      });
      $('habitList').addEventListener('click', (event) => {
        const icon = event.target.closest('[data-icon]');
        if (icon) {
          const select = $('habitIcon').cloneNode(true);
          select.removeAttribute('id');
          const current = mods.habits.find((h) => h.id === icon.dataset.icon).icon;
          if (![...select.options].some((o) => o.value === current)) select.add(new Option(current, current));
          select.value = current;
          editHabit(icon, select, icon.dataset.icon, 'icon');
          try { select.showPicker(); } catch { /* old browsers: click once more to open */ }
          return;
        }
        const cell = event.target.closest('[data-habit]');
        if (cell) {
          const habit = mods.habits.find((h) => h.id === cell.dataset.habit);
          if (habit.days[cell.dataset.day]) delete habit.days[cell.dataset.day]; else habit.days[cell.dataset.day] = 1;
          persistMods(); renderHabits();
          return;
        }
        const del = event.target.closest('[data-del]');
        if (del) removeItem('habits', del.dataset.del, 'thói quen');
      });

      /* ---------- Flashcards: spaced repetition (Again / Hard / Good / Easy) ---------- */
      let fcDeck = '';
      const fcOpen = new Set();
      let fcBusy = false;
      let fcRename = null; // { deck, value } of the deck being renamed
      let fcEdit = null; // id of the card being edited
      // open the edit dialog; card = null closes it
      function fcSetEdit(card) {
        fcEdit = card ? card.id : null;
        if (!card) { $('editDlg').close(); return; }
        $('editDeck').value = card.deck; $('editFront').value = card.front; $('editBack').value = card.back;
        $('editDlg').showModal(); $('editFront').focus();
      }
      let session = null; // { queue: [card ids], flipped: bool }
      const dueCards = () => mods.cards.filter((c) => c.due <= todayStr() && (!fcDeck || c.deck === fcDeck));
      // 0 Again · 1 Hard · 2 Good · 3 Easy
      function gradeCard(card, grade) {
        if (grade === 0) { card.lapses = (card.lapses || 0) + 1; card.ivl = 0; card.ease = Math.max(1.3, card.ease - 0.2); card.due = todayStr(); return; }
        // always grows by at least 1 day (never stuck at 1), capped at 1 year
        card.ivl = card.ivl ? Math.min(365, Math.max(card.ivl + 1, Math.round(card.ivl * [0, 1.2, card.ease, card.ease * 1.3][grade]))) : [0, 1, 2, 4][grade];
        if (grade === 3) card.ease += 0.1;
        card.due = keyOf(addDays(today, card.ivl));
      }
      function renderCards() {
        if (fcEdit && !mods.cards.some((c) => c.id === fcEdit)) fcSetEdit(null);
        // drop deleted cards from the current session
        if (session) {
          const head = session.queue[0];
          session.queue = session.queue.filter((id) => mods.cards.some((c) => c.id === id));
          if (session.queue[0] !== head) session.flipped = false;
          if (!session.queue.length) session = null;
        }
        const decks = [...new Set(mods.cards.map((c) => c.deck))].sort();
        if (fcDeck && !decks.includes(fcDeck)) fcDeck = '';
        $('deckSel').innerHTML = '<option value="">Tất cả bộ thẻ</option>' + decks.map((d) => `<option value="${escapeHtml(d)}" ${d === fcDeck ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('');
        $('deckList').innerHTML = decks.map((d) => `<option value="${escapeHtml(d)}">`).join('');
        const inDeck = mods.cards.filter((c) => !fcDeck || c.deck === fcDeck);
        $('deckInfo').textContent = `${dueCards().length} thẻ cần ôn hôm nay · ${inDeck.length} thẻ`;
        $('studyBtn').textContent = session ? 'Dừng ôn' : 'Ôn tập';
        $('studyBtn').disabled = !session && !dueCards().length;
$('studyAllBtn').hidden = Boolean(session);
$('studyAllBtn').disabled = !inDeck.length;
const pdfDeck = $('fcPdfDeck').value;
$('fcPdfDeck').innerHTML = '<option value="">Tất cả bộ</option>' + decks.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
$('fcPdfDeck').value = decks.includes(pdfDeck) ? pdfDeck : '';
$('fcPdfBtn').disabled = $('fcExBtn').disabled = exBusy || !mods.cards.length;
$('fcPrintOpen').disabled = !mods.cards.length;
const q = norm($('fcSearch').value.trim());
const shown = inDeck.filter((c) => !q || norm(`${c.front} ${c.back} ${c.deck}`).includes(q));
        const card = session && mods.cards.find((c) => c.id === session.queue[0]);
        $('reviewBox').hidden = !card;
        if (card) {
          $('reviewBox').classList.toggle('flipped', session.flipped);
          $('reviewBox').innerHTML = `<div class="hint">Còn ${session.queue.length} thẻ · ${escapeHtml(card.deck)}</div>
            <div class="fc-scene ${session.anim || ''}"><div class="fc-card"><div class="fc-side"><div class="fc-face">${escapeHtml(card.front)}</div></div><div class="fc-side back"><div class="hint">${escapeHtml(card.front)}</div><div class="fc-face">${escapeHtml(card.back)}</div></div></div></div>
            <div class="fc-grades"><button type="button" class="btn" data-move="-1">← Trước</button><button type="button" class="add-btn" id="flipBtn">Lật thẻ</button><button type="button" class="btn" data-move="1">Sau →</button><button type="button" class="btn" data-say="${card.id}">🔊 Nghe</button><button type="button" class="btn" data-edit="${card.id}">✎ Sửa</button></div>
            ${exampleHtml(card)}
            <div class="fc-grades" style="margin-top:10px">${['Quên', 'Khó', 'Tốt', 'Dễ'].map((label, i) => `<button type="button" class="btn" data-grade="${i}">${i + 1} · ${label}</button>`).join('')}</div>
            <p class="hint">Dấu cách: lật · ← →: chuyển thẻ · ↑: nhớ · ↓: quên · 1–4: chấm điểm · Esc: dừng</p>`;
          session.anim = '';
        }
        const row = (c) => `<div class="card-row"><button type="button" class="btn" data-edit="${c.id}" aria-label="Sửa thẻ">✎</button><div><b>${escapeHtml(c.front)}</b><div class="hint">${escapeHtml(c.back)}</div></div><span class="chip" style="--c:${c.due <= todayStr() ? '#d6455d' : '#2e9e6b'}">${c.due <= todayStr() ? 'Cần ôn' : 'Ôn ' + shortDate(c.due)}</span><button type="button" class="btn" data-say="${c.id}" aria-label="Nghe mặt trước">🔊</button><button type="button" class="delete-btn" data-del="${c.id}" aria-label="Xóa thẻ">×</button></div>`;
        $('cardList').innerHTML = [...new Set(shown.map((c) => c.deck))].sort().map((d) => {
          const list = shown.filter((c) => c.deck === d).sort((a, b) => a.due.localeCompare(b.due));
          const total = mods.cards.filter((c) => c.deck === d).length;
          return `<details class="fc-group" data-deck="${escapeHtml(d)}" ${q || fcDeck || fcOpen.has(d) || fcRename?.deck === d ? 'open' : ''}><summary><span class="fc-name">${escapeHtml(d)}</span><span class="hint">${total} thẻ</span><button type="button" class="btn" data-study="${escapeHtml(d)}">▶ Học bộ này</button><button type="button" class="btn" data-rename="${escapeHtml(d)}">✎ Đổi tên</button><button type="button" class="btn" data-deldeck="${escapeHtml(d)}">🗑 Xóa bộ</button></summary>${fcRename?.deck === d ? `<form class="mod-form fc-rename"><input class="task-input" maxlength="30" value="${escapeHtml(fcRename.value)}" aria-label="Tên bộ mới" /><button class="add-btn" type="submit">Lưu tên</button><button class="btn" type="button" data-norename>Hủy</button></form>` : ''}${list.map(row).join('')}</details>`;
        }).join('') || `<p class="empty">${q ? 'Không tìm thấy thẻ nào.' : 'Chưa có thẻ nào. Thêm thẻ đầu tiên ở phía trên.'}</p>`;
      }
      $('deckSel').addEventListener('change', (event) => { fcDeck = event.target.value; session = null; renderCards(); });
      $('studyBtn').addEventListener('click', () => {
        session = session ? null : { queue: dueCards().map((c) => c.id), flipped: false };
        renderCards();
      });
      const fcCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
      function fcBurst(count, x, y) {
        if (fcCalm()) return;
        for (let i = 0; i < count; i++) {
          const el = document.createElement('span');
          el.className = 'fc-spark'; el.textContent = ['✨', '⭐', '🎉', '🌸'][i % 4];
          el.style.left = `${x}px`; el.style.top = `${y}px`; document.body.append(el);
          const angle = Math.random() * Math.PI * 2, r = 70 + Math.random() * 160;
          el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(angle) * r}px, ${Math.sin(angle) * r + 60}px) rotate(${r * 2}deg)`, opacity: 0 }], { duration: 800, easing: 'ease-out' }).onfinish = () => el.remove();
        }
      }
      function fcFlip() {
        session.flipped = !session.flipped;
        $('reviewBox').classList.toggle('flipped', session.flipped);
      }
      function fcMove(step) {
        const q = session.queue;
        if (step > 0) q.push(q.shift()); else q.unshift(q.pop());
        session.flipped = false; session.anim = step > 0 ? 'next' : 'prev';
        renderCards();
      }
      async function fcGrade(grade) {
        if (fcBusy || !session) return;
        if (!session.flipped) { fcFlip(); return; } // not flipped yet: grading keys flip the card first
        const current = session, scene = $('reviewBox').querySelector('.fc-scene');
        const card = mods.cards.find((c) => c.id === current.queue[0]);
        if (!card) return;
        const box = scene.getBoundingClientRect();
        if (grade >= 2) fcBurst(grade === 3 ? 18 : 9, box.left + box.width / 2, box.top + box.height / 2);
        fcBusy = true;
        if (!fcCalm()) await new Promise((done) => {
          scene.animate([{}, { transform: `translateX(${grade < 2 ? -120 : 120}px) rotate(${grade < 2 ? -10 : 10}deg)`, opacity: 0 }], { duration: 260, fill: 'forwards' });
          setTimeout(done, 260);
        });
        fcBusy = false;
        if (session !== current || current.queue[0] !== card.id) return;
        if (!current.all || grade === 0 || card.due <= todayStr()) gradeCard(card, grade); // extra review doesn't push back cards that aren't due
        current.queue.shift();
        if (grade === 0) current.queue.push(card.id); // Forgotten cards come back at the end of the session
        current.flipped = false; current.anim = 'next';
        persistMods();
        if (!current.queue.length) { session = null; showToast('🎉 Xong lượt ôn!'); fcBurst(40, innerWidth / 2, innerHeight / 3); }
        renderCards();
      }
      $('reviewBox').addEventListener('click', (event) => {
        if (!session || fcBusy) return;
        const move = event.target.closest('[data-move]'), grade = event.target.closest('[data-grade]');
        if (event.target.closest('#flipBtn, .fc-scene')) fcFlip();
        else if (move) fcMove(Number(move.dataset.move));
        else if (grade) fcGrade(Number(grade.dataset.grade));
      });
      document.addEventListener('keydown', (event) => {
        if (!session || $('page-the-ghi-nho').hidden || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.target.closest('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open]')) return;
        const actions = {
          ' ': fcFlip, ArrowLeft: () => fcMove(-1), ArrowRight: () => fcMove(1),
          ArrowUp: () => fcGrade(2), ArrowDown: () => fcGrade(0),
          1: () => fcGrade(0), 2: () => fcGrade(1), 3: () => fcGrade(2), 4: () => fcGrade(3),
          Escape: () => { session = null; renderCards(); },
        };
        // numpad (even with NumLock off) and keyboards that need Shift to type digits
        const digit = /^(?:Digit|Numpad)([1-4])$/.exec(event.code);
        const action = actions[digit ? digit[1] : event.key];
        if (!action) return;
        event.preventDefault();
        if (!event.repeat && !fcBusy) action();
      });
      $('cardForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const front = $('cardFront').value.trim().normalize('NFC'), back = $('cardBack').value.trim().normalize('NFC');
        if (!front || !back) { showToast('Cần nhập cả mặt trước và mặt sau.'); return; }
        mods.cards.push({ id: uid(), deck: $('cardDeck').value.trim().normalize('NFC') || 'Chung', front, back, due: todayStr(), ivl: 0, ease: 2.5 });
        $('cardFront').value = ''; $('cardBack').value = ''; $('cardFront').focus();
        persistMods(); renderCards();
      });
      $('cardList').addEventListener('click', (event) => {
        const del = event.target.closest('[data-del]'), study = event.target.closest('[data-study]'), drop = event.target.closest('[data-deldeck]');
        const rename = event.target.closest('[data-rename]');
        if (rename) {
          event.preventDefault();
          fcRename = { deck: rename.dataset.rename, value: rename.dataset.rename };
          renderCards(); $('cardList').querySelector('.fc-rename input').select();
        }
        if (event.target.closest('[data-norename]')) { fcRename = null; renderCards(); }
        if (del) removeItem('cards', del.dataset.del, 'thẻ');
        if (study) {
          event.preventDefault();
          session = { queue: mods.cards.filter((c) => c.deck === study.dataset.study).map((c) => c.id).sort(() => Math.random() - 0.5), flipped: false, all: true, anim: 'next' };
          renderCards(); $('reviewBox').scrollIntoView({ block: 'center' });
        }
        if (drop) {
          event.preventDefault();
          const deck = drop.dataset.deldeck, count = mods.cards.filter((c) => c.deck === deck).length;
          // second click deletes (confirm() is blocked in the preview frame)
          if (!drop.dataset.sure) {
            const label = drop.textContent;
            drop.dataset.sure = '1'; drop.textContent = `Bấm lần nữa để xóa ${count} thẻ`;
            setTimeout(() => { delete drop.dataset.sure; drop.textContent = label; }, 4000);
            return;
          }
          const before = JSON.stringify(mods.cards);
          mods.cards = mods.cards.filter((c) => c.deck !== deck);
          session = null; fcOpen.delete(deck); persistMods(); route();
          showToast(`Đã xóa bộ ${deck}`, () => { mods.cards = JSON.parse(before); persistMods(); route(); });
        }
      });
      // keep the typed text if the list is redrawn
      $('cardList').addEventListener('input', (event) => { if (fcRename && event.target.closest('.fc-rename')) fcRename.value = event.target.value; });
      $('cardList').addEventListener('keydown', (event) => { if (event.key === 'Escape' && fcRename) { fcRename = null; renderCards(); } });
      $('cardList').addEventListener('submit', (event) => {
        event.preventDefault();
        if (!fcRename) return;
        const from = fcRename.deck, to = fcRename.value.trim().normalize('NFC');
        if (!to) { showToast('Tên bộ không được để trống.'); return; }
        fcRename = null;
        if (to === from) { renderCards(); return; }
        const merged = mods.cards.some((c) => c.deck === to);
        const moved = mods.cards.filter((c) => c.deck === from).map((c) => c.id);
        const setDeck = (name) => { mods.cards.forEach((c) => { if (moved.includes(c.id)) c.deck = name; }); persistMods(); route(); };
        if (fcDeck === from) fcDeck = to;
        if (fcOpen.delete(from)) fcOpen.add(to);
        if ($('cardDeck').value === from) $('cardDeck').value = to;
        setDeck(to);
        showToast(merged ? `Đã gộp vào bộ ${to}` : `Đã đổi tên bộ thành ${to}`, () => { if (fcDeck === to) fcDeck = from; setDeck(from); });
      });
      $('cardList').addEventListener('toggle', (event) => {
        const d = event.target.dataset.deck;
        if ($('fcSearch').value.trim() || fcDeck) return;
        if (event.target.open) fcOpen.add(d); else fcOpen.delete(d);
      }, true);

      $('editCancel').addEventListener('click', () => fcSetEdit(null));
      $('editDlg').addEventListener('close', () => { fcEdit = null; }); // closed with Esc
      $('editForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const card = mods.cards.find((c) => c.id === fcEdit);
        const front = $('editFront').value.trim().normalize('NFC'), back = $('editBack').value.trim().normalize('NFC');
        if (!front || !back) { showToast('Cần nhập cả mặt trước và mặt sau.'); return; }
        // editing: keep the review schedule
        if (card) {
          if (card.front !== front) { delete card.example; exState.delete(card.id); exList.delete(card.id); }
          Object.assign(card, { deck: $('editDeck').value.trim().normalize('NFC') || 'Chung', front, back });
        }
        fcSetEdit(null); persistMods(); renderCards(); showToast('Đã lưu thẻ.');
      });
      $('page-the-ghi-nho').addEventListener('click', (event) => {
        const b = event.target.closest('[data-edit]');
        const c = b && mods.cards.find((x) => x.id === b.dataset.edit);
        if (c) fcSetEdit(c);
      });

      /* ---------- Cards: search, study whole deck, voice, file import, PDF ---------- */
$('fcSearch').addEventListener('input', () => renderCards());
$('studyAllBtn').addEventListener('click', () => {
const queue = mods.cards.filter((c) => !fcDeck || c.deck === fcDeck).map((c) => c.id);
for (let i = queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [queue[i], queue[j]] = [queue[j], queue[i]]; }
session = { queue, flipped: false, all: true };
renderCards();
});
// Example sentences from Tatoeba (needs network), saved with the card for reuse
const exList = new Map(), exState = new Map();
const hasJa = (t) => /[\u3040-\u30ff\u3400-\u9fff]/.test(t);
// Take only the main word: drop bracketed parts, then take the first Japanese run
const BRACKETS = /[（(\[［【「『〔｛{<＜《][^）)\]］】」』〕｝}>＞》]*[）)\]］】」』〕｝}>＞》]?/g;
const jaWord = (text) => (text.replace(/[〜～~]/g, '').match(/[\u3040-\u30ff\u3400-\u9fff々]+/) || [''])[0];
const wordOf = (card) => jaWord(card.front.replace(BRACKETS, ' ')) || jaWord(card.front);
const readingOf = (card) => jaWord((card.front.match(BRACKETS) || []).join(' '));
function exampleHtml(card) {
if (!hasJa(card.front)) return '';
if (!card.example && !exState.has(card.id)) loadExample(card);
const ex = card.example, state = exState.get(card.id);
const body = ex ? `<p lang="ja">${escapeHtml(ex.jp)}</p>${ex.tr ? `<p class="hint fc-tr">${escapeHtml(ex.tr)}</p>` : ''}` : `<p class="hint">${state === 'error' ? 'Không lấy được câu ví dụ (kiểm tra mạng).' : state === 'none' ? `Chưa tìm thấy câu ví dụ cho “${escapeHtml(wordOf(card))}”.` : 'Đang tìm câu ví dụ…'}</p>`;
return `<div class="fc-ex"><small>Ví dụ${ex && !ex.own ? ' · Tatoeba' : ''}</small>${body}<div>${ex ? '<button type="button" class="btn" data-ex="say">🔊 Nghe câu</button> ' : ''}<button type="button" class="btn" data-ex="next">🔄 Câu khác</button> <button type="button" class="btn" data-ex="own">✎ Tự viết</button></div></div>`;
}
function setExample(card, ex) {
if (!mods.cards.includes(card)) return;
card.example = ex; exState.delete(card.id); persistMods(); renderCards();
}
async function loadExample(card) {
exState.set(card.id, 'loading');
try {
const search = async (word) => {
const res = await fetch(`https://api.tatoeba.org/v1/sentences?lang=jpn&q=${encodeURIComponent(word)}&sort=relevance&limit=30`);
if (!res.ok) throw new Error(res.status);
return (await res.json()).data || [];
};
let found = await search(wordOf(card));
if (!found.length && readingOf(card)) found = await search(readingOf(card)); // nothing found by kanji, so search by reading
const list = found.map((item) => {
const all = (item.translations || []).flat();
const tr = all.find((t) => t.lang === 'vie') || all.find((t) => t.lang === 'eng');
return { jp: String(item.text || ''), tr: tr ? String(tr.text) : '', rank: tr ? (tr.lang === 'vie' ? 0 : 1) : 2 };
}).filter((x) => x.jp && x.jp.length <= 60).sort((a, b) => a.rank - b.rank).map(({ jp, tr }) => ({ jp, tr }));
exList.set(card.id, list);
if (list.length) setExample(card, list[0]); else { exState.set(card.id, 'none'); renderCards(); }
} catch { exState.set(card.id, 'error'); renderCards(); }
}
$('reviewBox').addEventListener('click', (event) => {
const action = event.target.closest('[data-ex]')?.dataset.ex;
const card = action && session && mods.cards.find((c) => c.id === session.queue[0]);
if (!card) return;
if (action === 'say') speak(card.example.jp);
else if (action === 'own') {
const jp = prompt('Câu ví dụ tiếng Nhật:', card.example?.jp || '')?.trim();
if (jp) setExample(card, { jp: jp.slice(0, 200), tr: (prompt('Nghĩa của câu (có thể bỏ trống):', '') || '').trim().slice(0, 200), own: true });
} else {
const list = exList.get(card.id);
if (!list?.length) { loadExample(card); renderCards(); return; }
setExample(card, list[(list.findIndex((x) => x.jp === card.example?.jp) + 1) % list.length]);
}
});
function speak(text) {
if (!window.speechSynthesis) { showToast('Trình duyệt này không hỗ trợ giọng đọc.'); return; }
const voices = speechSynthesis.getVoices(), voice = voices.find((v) => /^ja/i.test(v.lang));
if (voices.length && !voice) { showToast('Máy chưa có giọng tiếng Nhật. Hãy cài thêm trong phần cài đặt giọng nói của máy.'); return; }
const clean = text.replace(/[（(][^（()）]*[)）]/g, '').trim(); // drop the bracketed reading so it isn't read twice
const u = new SpeechSynthesisUtterance(clean || text);
u.lang = 'ja-JP'; u.rate = 0.9; if (voice) u.voice = voice;
speechSynthesis.cancel(); speechSynthesis.speak(u);
}
window.speechSynthesis?.getVoices(); // preload the voice list
$('page-the-ghi-nho').addEventListener('click', (event) => {
const b = event.target.closest('[data-say]');
const c = b && mods.cards.find((x) => x.id === b.dataset.say);
if (c) speak(c.front);
});
function parseRows(text) {
const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/).filter((l) => l.trim() && !l.startsWith('#'));
if (!lines.length) return [];
const sep = ['\t', ';', ','].find((x) => lines[0].includes(x)) || ',';
return lines.map((line) => {
const cells = ['']; let quoted = false;
for (let i = 0; i < line.length; i++) {
const ch = line[i];
if (quoted) { if (ch !== '"') cells[cells.length - 1] += ch; else if (line[i + 1] === '"') { cells[cells.length - 1] += '"'; i++; } else quoted = false; }
else if (ch === '"' && !cells[cells.length - 1]) quoted = true;
else if (ch === sep) cells.push('');
else cells[cells.length - 1] += ch;
}
return cells.map((x) => x.trim().normalize('NFC'));
});
}
// UTF-8, UTF-16 (Excel) or Shift_JIS
function decodeFile(buf) {
const b = new Uint8Array(buf);
if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('shift_jis').decode(buf); }
}
$('fcImportBtn').addEventListener('click', () => $('fcFile').click());
$('fcFile').addEventListener('change', async (event) => {
const file = event.target.files[0]; event.target.value = '';
if (!file) return;
const fallback = $('cardDeck').value.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 30);
const before = JSON.stringify(mods.cards);
let added = 0, skipped = 0;
parseRows(decodeFile(await file.arrayBuffer())).forEach(([front, back, deck], i) => {
if (i === 0 && /^(mặt trước|front)$/i.test(front)) return;
const name = (deck || fallback).normalize('NFC').slice(0, 30);
if (!front || !back || mods.cards.some((c) => c.deck === name && c.front === front && c.back === back)) { skipped++; return; }
mods.cards.push({ id: uid() + added, deck: name, front: front.slice(0, 200), back: back.slice(0, 300), due: todayStr(), ivl: 0, ease: 2.5 });
added++;
});
persistMods(); session = null; renderCards();
showToast(`Đã nhập ${added} thẻ${skipped ? `, bỏ qua ${skipped} dòng trùng hoặc thiếu` : ''}.`, added ? () => { mods.cards = JSON.parse(before); persistMods(); renderCards(); } : null);
});
// Fetch missing examples, 4 cards at a time
let exBusy = false;
async function fetchExamples(cards, button) {
const missing = cards.filter((c) => !c.example && hasJa(c.front));
const label = button.textContent;
exBusy = true; $('fcPdfBtn').disabled = $('fcExBtn').disabled = true;
for (let i = 0; i < missing.length; i += 4) {
button.textContent = `Đang lấy ví dụ ${i}/${missing.length}…`;
const batch = missing.slice(i, i + 4);
await Promise.all(batch.map(loadExample));
if (batch.every((c) => exState.get(c.id) === 'error')) { showToast('Không tải được ví dụ, hãy kiểm tra mạng.'); break; }
}
button.textContent = label;
exBusy = false; $('fcPdfBtn').disabled = $('fcExBtn').disabled = !mods.cards.length;
return { total: missing.length, got: missing.filter((c) => c.example).length };
}
$('fcExBtn').addEventListener('click', async () => {
const deck = $('fcPdfDeck').value;
const { total, got } = await fetchExamples(mods.cards.filter((c) => !deck || c.deck === deck), $('fcExBtn'));
if (!total) showToast('Không có thẻ tiếng Nhật nào còn thiếu ví dụ.');
else if (got) showToast(`Đã lấy ví dụ cho ${got}/${total} thẻ.`);
else showToast('Chưa lấy được ví dụ nào.');
});
$('fcPrintOpen').addEventListener('click', () => $('printDlg').showModal());
$('fcPrintCancel').addEventListener('click', () => $('printDlg').close());
// Before printing: fetch missing examples; offline still prints what exists
$('fcPdfBtn').addEventListener('click', async () => {
const deck = $('fcPdfDeck').value;
if (!printCards(deck).length) { showToast('Không có thẻ hay quên nào để in.'); return; }
if ($('fcPdfMode').value !== 'ex') await fetchExamples(printCards(deck), $('fcPdfBtn'));
if (!$('printDlg').open) return; // Cancel was pressed while loading
$('printDlg').close();
cardPrint = deck; buildCardSheet(); window.print();
});

/* ---------- Notebook: folders, password lock, auto-save ----------
   Folders live in mods.notes too ({ type: 'folder' }), so sync and backup need no changes.
   lock = { salt, check }, enc = { iv, data, lock }. Passwords, keys and plain text stay in memory only. */
      let nbId = null, nbTimer = null, nbLoaded = null, nbQueue = Promise.resolve();
      const nbKeys = new Map(), nbPlain = new Map(), nbOpen = new Set();
      const findNote = (id) => mods.notes.find((n) => n.id === id);
      const isFolder = (n) => n?.type === 'folder';
      const folderOf = (n) => { const f = n?.parent && findNote(n.parent); return isFolder(f) ? f : null; };
      // Whose password protects this item: its own, otherwise its folder's
      function ownerOf(n) {
        if (!n) return null;
        if (n.lock) return n;
        if (folderOf(n)?.lock) return folderOf(n);
        if (n.enc) { n.lock = n.enc.lock; return n; } // folder was lost or unlocked on another device
        return null;
      }
      const keyFor = (o) => { const k = nbKeys.get(o.id); return k && k.salt === o.lock.salt ? k.key : null; };
      const toB64 = (buf) => { let t = ''; new Uint8Array(buf).forEach((c) => { t += String.fromCharCode(c); }); return btoa(t); };
      const fromB64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
      async function deriveKey(password, salt) {
        const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: fromB64(salt), iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      }
      async function seal(key, text) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
        return { iv: toB64(iv), data: toB64(data) };
      }
      const unseal = async (key, box) => new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(box.iv) }, key, fromB64(box.data)));
      const bodyHtml = (n) => (n.format === 'html' ? sanitizeNoteHtml(n.body) : escapeHtml(n.body || '').replace(/\r?\n/g, '<br>'));
      async function protect(n, owner, html) {
        const box = await seal(keyFor(owner), html);
        n.enc = { ...box, lock: owner.lock }; n.body = ''; n.format = 'html';
        nbPlain.set(n.id, html);
      }

      // Password dialog
      const passDlg = document.createElement('dialog');
      passDlg.className = 'help';
      passDlg.innerHTML = '<h2></h2><form class="nb-pass" method="dialog"><input class="task-input" type="password" placeholder="Mật khẩu" aria-label="Mật khẩu" /><input class="task-input" type="password" placeholder="Nhập lại mật khẩu" aria-label="Nhập lại mật khẩu" /><p class="hint">Quên mật khẩu thì không thể khôi phục nội dung.</p><p class="acc-error" role="alert"></p><div><button class="btn" type="button">Hủy</button> <button class="add-btn" type="submit">Xác nhận</button></div></form>';
      document.body.append(passDlg);
      function askPass(title, isNew) {
        const [pw, pw2] = passDlg.querySelectorAll('input'), form = passDlg.querySelector('form'), error = passDlg.querySelector('.acc-error');
        passDlg.querySelector('h2').textContent = title;
        form.reset(); error.textContent = '';
        pw2.hidden = passDlg.querySelector('.hint').hidden = !isNew;
        passDlg.showModal(); pw.focus();
        return new Promise((resolve) => {
          let value = null;
          form.onsubmit = (e) => {
            e.preventDefault();
            if (isNew && pw.value.length < 6) { error.textContent = 'Mật khẩu cần ít nhất 6 ký tự.'; return; }
            if (isNew && pw.value !== pw2.value) { error.textContent = 'Hai mật khẩu không khớp.'; return; }
            value = pw.value; passDlg.close();
          };
          form.querySelector('.btn').onclick = () => passDlg.close();
          passDlg.onclose = () => { form.reset(); resolve(value); };
        });
      }
      async function unlock(owner) {
        if (keyFor(owner)) return true;
        if (!window.crypto?.subtle) { showToast('Trình duyệt cần HTTPS để mã hóa.'); return false; }
        const password = await askPass('🔒 Mở khóa', false);
        if (!password) return false;
        try {
          const key = await deriveKey(password, owner.lock.salt);
          await unseal(key, owner.lock.check);
          nbKeys.set(owner.id, { key, salt: owner.lock.salt });
          return true;
        } catch { showToast('Sai mật khẩu.'); return false; }
      }
      // Decrypt the selected item (asks for the password when needed), then draw it
      async function openItem(id) {
        nbId = id;
        const n = findNote(id);
        renderNotes();
        if (!n) return;
        const parent = folderOf(n);
        if (parent?.lock && !(await unlock(parent))) return;
        const owner = ownerOf(n);
        if (owner && !(await unlock(owner))) return;
        if (isFolder(n) && n.lock) { // encrypt notes that arrived unprotected from another device
          for (const child of mods.notes.filter((c) => c.parent === n.id && !c.lock && !c.enc)) await protect(child, n, bodyHtml(child));
          persistMods();
        } else if (n.enc && !nbPlain.has(n.id)) {
          try { nbPlain.set(n.id, await unseal(keyFor(owner), n.enc)); }
          catch { nbKeys.delete(owner.id); showToast('Không giải mã được ghi chép này.'); return; }
        } else if (owner && !isFolder(n) && !n.enc) { await protect(n, owner, bodyHtml(n)); persistMods(); }
        if (nbId === id) renderNotes();
      }
      // True when the content may be shown and edited
      function isReady(n) {
        const parent = folderOf(n);
        if (parent?.lock && !keyFor(parent)) return false;
        const owner = ownerOf(n);
        return !owner || (Boolean(keyFor(owner)) && (isFolder(n) || nbPlain.has(n.id)));
      }

      const nbSec = document.createElement('div');
      nbSec.className = 'nb-bar';
      nbSec.innerHTML = '<select class="sel" id="nbMove" aria-label="Chuyển vào tệp"></select><button class="btn" type="button" id="nbSetLock">🔒 Đặt mã khóa</button><button class="btn" type="button" id="nbUnset">🔓 Bỏ mã khóa</button><button class="btn" type="button" id="nbLockNow">🔐 Khóa lại</button><button class="btn" type="button" id="nbUnlock">🔑 Mở khóa</button>';
      $('nbTitle').after(nbSec);
      $('nbNew').insertAdjacentHTML('afterend', '<button class="btn" id="nbFolder" type="button" title="Tệp mới" aria-label="Tệp mới">📁＋</button>');

      function renderNotes(listOnly) {
        const q = norm($('nbSearch').value.trim());
        const order = (a, b) => (Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))) || b.updated - a.updated;
        const match = (n) => !q || norm(`${n.title} ${isFolder(n) || !isReady(n) ? '' : nbText(n)}`).includes(q);
        const item = (n, child) => {
          const folder = isFolder(n), locked = Boolean(n.lock || n.enc);
          const icon = folder ? (nbOpen.has(n.id) || q ? '📂 ' : '📁 ') : n.pinned ? '📌 ' : '';
          const text = folder ? '' : !isReady(n) ? '••••••' : nbText(n).replace(/\s+/g, ' ').slice(0, 60);
          return `<button type="button" class="nb-item ${child ? 'child' : ''} ${n.id === nbId ? 'on' : ''}" data-note="${n.id}" style="--c:${isHex(n.color) ? n.color : 'var(--line)'}"><b>${icon}${locked ? '🔒 ' : ''}</b><b class="nb-name">${escapeHtml(n.title || I18N.t('Chưa đặt tiêu đề'))}</b><small>${escapeHtml(text)}</small></button>`;
        };
        const folders = mods.notes.filter(isFolder).sort(order).map((f) => {
          const opened = !f.lock || keyFor(f);
          const all = opened ? mods.notes.filter((n) => n.parent === f.id).sort(order) : [];
          const kids = match(f) ? all : all.filter(match);
          if (!match(f) && !kids.length) return '';
          return item(f) + (opened && (nbOpen.has(f.id) || q) ? kids.map((n) => item(n, true)).join('') : '');
        }).join('');
        const roots = mods.notes.filter((n) => !isFolder(n) && !folderOf(n) && match(n)).sort(order).map((n) => item(n)).join('');
        $('nbList').innerHTML = folders + roots || '<p class="empty">Chưa có ghi chép nào.</p>';
        const n = findNote(nbId);
        if (listOnly) { if (nbLoaded === nbId) drawNoteTools(n); return; }
        const ready = Boolean(n) && isReady(n), note = ready && !isFolder(n) ? n : null;
        nbLoaded = note ? note.id : null;
        $('nbTitle').value = n ? n.title : '';
        $('nbTitle').disabled = !ready;
        $('nbDel').disabled = !n;
        $('nbDel').textContent = isFolder(n) ? 'Xóa tệp' : 'Xóa ghi chép';
        $('nbBody').innerHTML = !note ? '' : note.enc ? sanitizeNoteHtml(nbPlain.get(note.id)) : bodyHtml(note);
        $('nbBody').contentEditable = String(Boolean(note));
        $('nbBox').hidden = !note;
        nbRange = null;
        drawNoteTools(note);
        nbSec.hidden = !n;
        const own = Boolean(n?.lock), owner = ownerOf(n);
        $('nbMove').hidden = !note;
        if (note) $('nbMove').innerHTML = '<option value="">Ngoài tệp</option>' + mods.notes.filter(isFolder).map((f) => `<option value="${f.id}" ${f.id === note.parent ? 'selected' : ''}>${f.lock ? '🔒' : '📁'} ${escapeHtml(f.title || '—')}</option>`).join('');
        $('nbSetLock').hidden = !ready || own;
        $('nbUnset').hidden = !ready || !own;
        $('nbLockNow').hidden = !ready || !owner;
        $('nbUnlock').hidden = !n || ready;
        $('nbStatus').textContent = !n ? 'Chọn một ghi chép hoặc bấm ＋ để tạo mới.' : !ready ? 'Đã khóa' : `Sửa lần cuối ${new Date(n.updated).toLocaleString(I18N.locale())}`;
      }
      function lockAll() {
        if (nbTimer) saveNotebook();
        nbKeys.clear(); nbLoaded = null; $('nbBody').innerHTML = '';
        nbQueue = nbQueue.then(() => { if (!nbKeys.size) nbPlain.clear(); renderNotes(); });
      }
      window.addEventListener('hashchange', () => { if (location.hash !== '#so-ghi-chep' && nbKeys.size) lockAll(); });
      $('nbLockNow').addEventListener('click', lockAll);
      $('nbUnlock').addEventListener('click', () => openItem(nbId));
      $('nbSetLock').addEventListener('click', async () => {
        if (nbTimer) saveNotebook();
        await nbQueue;
        const n = findNote(nbId);
        if (!n || !isReady(n)) return;
        if (!window.crypto?.subtle) { showToast('Trình duyệt cần HTTPS để mã hóa.'); return; }
        const html = isFolder(n) ? '' : n.enc ? nbPlain.get(n.id) : bodyHtml(n);
        const password = await askPass('🔒 Đặt mã khóa', true);
        if (!password) return;
        const salt = toB64(crypto.getRandomValues(new Uint8Array(16))), key = await deriveKey(password, salt);
        n.lock = { salt, check: await seal(key, 'ok') };
        nbKeys.set(n.id, { key, salt });
        if (isFolder(n)) { for (const c of mods.notes.filter((x) => x.parent === n.id && !x.lock && !x.enc)) await protect(c, n, bodyHtml(c)); }
        else await protect(n, n, html);
        n.updated = Date.now(); persistMods(); renderNotes();
      });
      $('nbUnset').addEventListener('click', async () => {
        if (nbTimer) saveNotebook();
        await nbQueue;
        const n = findNote(nbId);
        if (!n?.lock || !isReady(n) || !confirm(I18N.t('Bỏ mã khóa? Nội dung sẽ được lưu không mã hóa.'))) return;
        if (isFolder(n)) {
          const kids = mods.notes.filter((c) => c.parent === n.id && !c.lock && c.enc);
          let texts;
          try { texts = await Promise.all(kids.map((c) => unseal(keyFor(n), c.enc))); }
          catch { showToast('Không giải mã được ghi chép này.'); return; }
          kids.forEach((c, i) => { c.body = texts[i]; delete c.enc; nbPlain.delete(c.id); });
          delete n.lock;
        } else {
          const html = nbPlain.get(n.id), parent = folderOf(n);
          delete n.lock;
          if (parent?.lock) await protect(n, parent, html); // still inside a locked folder
          else { n.body = html; delete n.enc; nbPlain.delete(n.id); }
        }
        n.updated = Date.now(); persistMods(); renderNotes();
      });
      $('nbMove').addEventListener('change', async (event) => {
        if (nbTimer) saveNotebook();
        await nbQueue;
        const n = findNote(nbLoaded), target = findNote(event.target.value);
        if (!n) return;
        if (target?.lock && !(await unlock(target))) { renderNotes(); return; }
        const html = n.enc ? nbPlain.get(n.id) : bodyHtml(n);
        if (target) { n.parent = target.id; nbOpen.add(target.id); } else delete n.parent;
        if (!n.lock) {
          if (target?.lock) await protect(n, target, html);
          else { n.body = html; n.format = 'html'; delete n.enc; nbPlain.delete(n.id); }
        }
        n.updated = Date.now(); persistMods(); renderNotes();
      });
      const NB_COLORS = ['', '#f08aa0', '#e9b949', '#5fbf9f', '#5aa9e6', '#a88be0'];
      function drawNoteTools(note) {
        $('nbBar').hidden = !note;
$('tblBar').hidden = !note;

        nbTools.hidden = !note;
        const text = note ? noteToText($('nbBody').innerHTML) : '';
        $('nbCount').textContent = note ? `${text ? text.split(/\s+/).length : 0} từ · ${text.length} ký tự` : '';
        if (!note) return;
        $('nbPin').textContent = note.pinned ? '📌 Bỏ ghim' : '📌 Ghim';
        $('nbPin').classList.toggle('on', Boolean(note.pinned));
      }
      const nbText = (n) => (n.enc ? noteToText(sanitizeNoteHtml(nbPlain.get(n.id) || '')) : n.format === 'html' ? noteToText(sanitizeNoteHtml(n.body)) : n.body);
      // Formatting toolbar: cloned from the calendar note
      let nbRange = null;
      const nbTools = document.querySelector('.note-toolbar').cloneNode(true);
      nbTools.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
      nbTools.querySelectorAll('[data-command]').forEach((el) => { el.dataset.nbcmd = el.dataset.command; el.removeAttribute('data-command'); el.classList.remove('active'); });
      $('nbBox').prepend(nbTools);
      const nbPops = [...nbTools.querySelectorAll('.pop')];
      const closeNbPops = () => nbPops.forEach((p) => { p.hidden = true; });
      document.addEventListener('selectionchange', () => {
        const sel = window.getSelection();
        if (sel.rangeCount && $('nbBody').contains(sel.anchorNode)) nbRange = sel.getRangeAt(0).cloneRange();
      });
      function nbFocus() {
        const area = $('nbBody'), range = nbRange;
        area.focus();
        if (range && area.contains(range.commonAncestorContainer)) { const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range); }
      }
      function nbExec(command, value) {
        nbFocus();
        if (!document.execCommand(command, false, value ?? null) && command === 'hiliteColor') document.execCommand('backColor', false, value);
        saveNotebook();
      }
      nbTools.addEventListener('mousedown', (event) => { if (!event.target.closest('input')) event.preventDefault(); }); // Keep the selection
      nbTools.addEventListener('click', (event) => {
        const tile = event.target.closest('[data-c]');
        const button = event.target.closest('button');
        if (tile) { nbExec(nbPops.indexOf(tile.closest('.pop')) ? 'hiliteColor' : 'foreColor', tile.dataset.c); closeNbPops(); }
        else if (button?.dataset.nbcmd) nbExec(button.dataset.nbcmd);
        else if (button?.hasAttribute('aria-haspopup')) { const pop = button.nextElementSibling, open = pop.hidden; closeNbPops(); pop.hidden = !open; }
      });
      nbTools.addEventListener('input', (event) => nbExec(nbPops.indexOf(event.target.closest('.pop')) ? 'hiliteColor' : 'foreColor', event.target.value));
      document.addEventListener('mousedown', (event) => { if (!nbTools.contains(event.target)) closeNbPops(); });
      $('nbBody').addEventListener('paste', (event) => {
        event.preventDefault();
        document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
      });
      $('nbBar').addEventListener('click', (event) => {
        const button = event.target.closest('button');
        const note = mods.notes.find((n) => n.id === nbId);
        if (!button || !note) return;
        const action = button.dataset.nb;
        if (button.dataset.colorNote !== undefined) note.color = button.dataset.colorNote;
        else if (action === 'pin') note.pinned = !note.pinned;
        else if (action === 'txt') {
          const url = URL.createObjectURL(new Blob([`${$('nbTitle').value}\n\n${noteToText($('nbBody').innerHTML)}`], { type: 'text/plain' }));
          Object.assign(document.createElement('a'), { href: url, download: `${$('nbTitle').value.replace(/[\\/:*?"<>|]/g, '') || 'note'}.txt` }).click();
          URL.revokeObjectURL(url);
          return;
        } else {
          nbFocus();
          const sel = window.getSelection();
          if (action === 'time') document.execCommand('insertText', false, new Date().toLocaleString(I18N.locale()));
          else {
            sel.modify?.('move', 'backward', 'lineboundary');
            if (action === 'check') {
              sel.modify?.('extend', 'forward', 'character');
              const mark = sel.toString();
              if (mark === '☐' || mark === '☑') document.execCommand('insertText', false, mark === '☐' ? '☑' : '☐'); else sel.collapseToStart();
            } else document.execCommand('insertText', false, action);
          }
          saveNotebook();
          return;
        }
        persistMods(); renderNotes(true);
      });
      function saveNotebook() {
        clearTimeout(nbTimer); nbTimer = null;
        const note = findNote(nbId);
        if (!note || !isReady(note)) return; // never overwrite content that is not loaded
        note.title = $('nbTitle').value.normalize('NFC'); note.updated = Date.now();
        let pending = null;
        if (!isFolder(note) && nbLoaded === note.id) {
          let html = sanitizeNoteHtml($('nbBody').innerHTML).normalize('NFC');
          if (!noteHasText(html)) html = '';
          const owner = ownerOf(note);
          if (owner) {
            const key = keyFor(owner), lock = owner.lock, id = note.id;
            nbPlain.set(id, html);
            pending = nbQueue = nbQueue.then(async () => {
              const box = await seal(key, html), now = findNote(id);
              if (now) { now.enc = { ...box, lock }; now.body = ''; now.format = 'html'; persistMods(); }
            }).catch(() => showToast('Không thể lưu dữ liệu (bộ nhớ trình duyệt bị chặn hoặc đã đầy).'));
          } else { note.body = html; note.format = 'html'; }
        }
        persistMods(); renderNotes(true);
        if (pending) pending.then(() => { $('nbStatus').textContent = 'Đã lưu'; });
        else $('nbStatus').textContent = 'Đã lưu';
      }
      ['nbTitle', 'nbBody'].forEach((id) => $(id).addEventListener('input', () => { $('nbStatus').textContent = 'Đang lưu…'; clearTimeout(nbTimer); nbTimer = setTimeout(saveNotebook, 400); }));
      window.addEventListener('pagehide', () => { if (nbTimer) saveNotebook(); });
      $('nbSearch').addEventListener('input', () => renderNotes(true));
      async function addItem(type) {
        if (nbTimer) saveNotebook();
        const current = findNote(nbId);
        const folder = type ? null : isFolder(current) ? current : folderOf(current);
        if (folder?.lock && !(await unlock(folder))) return;
        const item = { id: uid(), title: '', body: '', updated: Date.now() };
        if (type) item.type = type;
        if (folder) { item.parent = folder.id; nbOpen.add(folder.id); if (folder.lock) await protect(item, folder, ''); }
        mods.notes.push(item); $('nbSearch').value = ''; nbId = item.id; persistMods(); renderNotes(); $('nbTitle').focus();
      }
      $('nbNew').addEventListener('click', () => addItem());
      $('nbFolder').addEventListener('click', () => addItem('folder'));
      $('nbList').addEventListener('click', (event) => {
        const button = event.target.closest('[data-note]');
        if (!button) return;
        if (nbTimer) saveNotebook();
        const n = findNote(button.dataset.note);
        if (isFolder(n)) {
          // Clicking the selected, open folder closes it and deselects (so ＋ creates a note outside)
          if (nbId === n.id && nbOpen.has(n.id) && isReady(n)) { nbOpen.delete(n.id); nbId = null; renderNotes(); return; }
          nbOpen.add(n.id);
        }
        openItem(n.id);
      });
      $('nbDel').addEventListener('click', () => {
        if (nbTimer) saveNotebook();
        const n = findNote(nbId);
        if (!n) return;
        const ids = new Set([n.id, ...mods.notes.filter((c) => c.parent === n.id).map((c) => c.id)]);
        if ((ids.size > 1 || n.lock || n.enc) && !confirm(I18N.t(isFolder(n) ? 'Xóa tệp và toàn bộ ghi chép bên trong?' : 'Xóa ghi chép đã khóa?'))) return;
        nbQueue.then(() => {
          const removed = mods.notes.filter((x) => ids.has(x.id));
          mods.notes = mods.notes.filter((x) => !ids.has(x.id));
          nbId = null; persistMods(); route();
          showToast(isFolder(n) ? 'Đã xóa tệp' : 'Đã xóa ghi chép', () => { mods.notes.push(...removed); persistMods(); route(); });
        });
      });

      /* ---------- Tables in the Notebook ---------- */
let tblCell = null; // cell holding the cursor
document.addEventListener('selectionchange', () => {
const node = window.getSelection().anchorNode;
if (!node || !$('nbBody').contains(node)) return;
tblCell = (node.nodeType === 1 ? node : node.parentElement).closest('td, th');
if (tblCell && !$('nbBody').contains(tblCell)) tblCell = null;
drawTbl();
});
$('tblBar').addEventListener('mousedown', (event) => { if (event.target.closest('button')) event.preventDefault(); }); // keep the cursor
// opening: inside a cell show edit buttons, otherwise show the create-table inputs
function drawTbl() {
const open = $('tblOpen').getAttribute('aria-expanded') === 'true', inCell = Boolean(tblCell?.isConnected);
$('tblNew').hidden = !open || inCell;
$('tblEdit').hidden = !open || !inCell;
}
const setTbl = (open) => { $('tblOpen').setAttribute('aria-expanded', String(open)); drawTbl(); };
$('tblOpen').addEventListener('click', () => setTbl($('tblOpen').getAttribute('aria-expanded') !== 'true'));
['nbList', 'nbNew'].forEach((id) => $(id).addEventListener('click', () => setTbl(false)));
$('tblInsert').addEventListener('click', () => {
const size = (id, max) => Math.min(max, Math.max(1, Math.floor(Number($(id).value)) || 1));
const row = '<tr>' + '<td><br></td>'.repeat(size('tblCols', 10)) + '</tr>';
beginInsert(true);
const table = tblCell?.isConnected && tblCell.closest('table');
if (table) { const after = document.createRange(); after.setStartAfter(table); after.collapse(true); insertAt.range = after; } // no nested tables
insertHtml(`<table><tbody>${row.repeat(size('tblRows', 30))}</tbody></table><div><br></div>`);
setTbl(false);
});
$('tblEdit').addEventListener('click', (event) => {
const action = event.target.closest('[data-tbl]')?.dataset.tbl;
if (!action || !tblCell?.isConnected) return;
const tr = tblCell.parentElement, table = tr.closest('table'), col = tblCell.cellIndex, before = $('nbBody').innerHTML, id = nbId;
const rows = [...table.rows];
if (action === 'row') { const copy = tr.cloneNode(true); [...copy.cells].forEach((c) => { c.innerHTML = '<br>'; }); tr.after(copy); }
else if (action === 'col') rows.forEach((r) => { const at = r.cells[col]; if (at) { const c = document.createElement(at.tagName); c.innerHTML = '<br>'; at.after(c); } });
else if (action === 'delrow' && rows.length > 1) tr.remove();
else if (action === 'delcol' && tr.cells.length > 1) rows.forEach((r) => r.cells[col]?.remove());
else table.remove(); // delete the table, or deleting the last row / column
if (!tblCell.isConnected) { tblCell = null; drawTbl(); }
saveNotebook();
if (action.startsWith('del')) showToast('Đã xóa', () => { if (nbId !== id) return; $('nbBody').innerHTML = before; saveNotebook(); });
});
// Tab moves between cells
$('nbBody').addEventListener('keydown', (event) => {
if (event.key !== 'Tab' || !tblCell?.isConnected) return;
const cells = [...tblCell.closest('table').querySelectorAll('td, th')];
const next = cells[cells.indexOf(tblCell) + (event.shiftKey ? -1 : 1)];
if (!next) return;
event.preventDefault();
const range = document.createRange(); range.selectNodeContents(next); range.collapse(false);
const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
});

/* ---------- Official logos (needs network); keep the old icon if loading fails ---------- */
document.querySelectorAll('#page-cong-cu .tool').forEach((link) => {
const url = new URL(link.href);
const product = url.hostname === 'docs.google.com' && { document: 'docs', spreadsheets: 'sheets', presentation: 'slides', forms: 'forms' }[url.pathname.split('/')[1]];
const img = new Image(32, 32);
img.alt = '';
img.onload = () => link.querySelector('span').replaceChildren(img);
img.src = product ? `https://www.gstatic.com/images/branding/product/2x/${product}_2020q4_48dp.png`
: `https://www.google.com/s2/favicons?domain=${url.hostname}&sz=64`;
});

/* ---------- Tools: search Google, YouTube, GitHub (Enter = Google) ---------- */
$('webSearch').addEventListener('submit', (event) => {
event.preventDefault();
const q = $('webQuery').value.trim();
if (!q) { $('webQuery').focus(); return; }
const engine = (event.submitter || $('webSearch').querySelector('[data-engine]')).dataset.engine;
window.open(engine + encodeURIComponent(q), '_blank', 'noopener');
});

/* ---------- Insert link and image (calendar note + Notebook) ---------- */
      let insertAt = null; // Insert target: { area, range, id, inNotebook }
      function beginInsert(inNotebook, extra) {
        const area = extra ? extra.area : inNotebook ? $('nbBody') : noteEditor;
        const range = extra ? extra.range : inNotebook ? nbRange : savedNoteRange;
        insertAt = { area, inNotebook, extra, id: extra ? null : inNotebook ? nbId : selKey(), range: range && area.contains(range.commonAncestorContainer) ? range.cloneRange() : null };
      }
      function insertHtml(html) {
        const target = insertAt;
        // Skip if the day / note changed while waiting, to avoid inserting in the wrong place
        if (!target || (!target.extra && target.id !== (target.inNotebook ? nbId : selKey()))) return;
        target.area.focus();
        const selection = window.getSelection();
        let range = target.range;
        if (!range || !target.area.contains(range.commonAncestorContainer)) { range = document.createRange(); range.selectNodeContents(target.area); range.collapse(false); }
        selection.removeAllRanges(); selection.addRange(range);
        document.execCommand('insertHTML', false, html);
        if (selection.rangeCount) target.range = selection.getRangeAt(0).cloneRange();
        if (target.extra) return;
        if (target.inNotebook) saveNotebook(); else saveNote();
      }
      function cleanUrl(value) {
        let text = value.trim();
        if (!text) return '';
        if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = 'https://' + text;
        try {
          const url = new URL(text);
          if (url.protocol === 'mailto:') return url.href;
          return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : '';
        } catch { return ''; }
      }
      function openLinkDialog() {
        $('linkUrl').value = '';
        $('linkText').value = insertAt.range ? insertAt.range.toString().trim() : '';
        $('linkError').hidden = true;
        $('linkDlg').showModal();
        $('linkUrl').focus();
      }
      $('linkForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const url = cleanUrl($('linkUrl').value);
        if (!url) { $('linkError').hidden = false; return; }
        const text = $('linkText').value.trim() || $('linkUrl').value.trim();
        $('linkDlg').close();
        insertHtml(`<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>&nbsp;`);
      });
      $('linkCancel').addEventListener('click', () => $('linkDlg').close());

      // Shrink images (max 900px, JPEG) to save browser storage
      function shrinkImage(file) {
        return new Promise((resolve, reject) => {
          const url = URL.createObjectURL(file), image = new Image();
          image.onload = () => {
            const ratio = Math.min(1, 900 / Math.max(image.width, image.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(image.width * ratio));
            canvas.height = Math.max(1, Math.round(image.height * ratio));
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL('image/jpeg', 0.8));
          };
          image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
          image.src = url;
        });
      }
      async function addImage(file) {
        const target = insertAt;
        try {
          const src = await shrinkImage(file);
          insertAt = target;
          insertHtml(`<img src="${src}" alt="${escapeHtml(file.name || 'image')}"><br>`);
        } catch { showToast('Không đọc được ảnh này.'); }
      }
      $('imageInput').addEventListener('change', (event) => {
        const file = event.target.files[0];
        event.target.value = '';
        if (file) addImage(file);
      });
      [[document.querySelector('.editor .note-toolbar'), false], [nbTools, true]].forEach(([toolbar, inNotebook]) => {
        toolbar.addEventListener('mousedown', (event) => { if (event.target.closest('[data-insert]')) event.preventDefault(); });
        toolbar.addEventListener('click', (event) => {
          const button = event.target.closest('[data-insert]');
          if (!button) return;
          beginInsert(inNotebook);
          if (button.dataset.insert === 'link') openLinkDialog(); else $('imageInput').click();
        });
      });
      // Shared editor for other places (announcement board): same toolbar as notes
      window.RICH_EDITOR = {
        clean: sanitizeNoteHtml,
        attach(box, area) {
          const tools = document.querySelector('.editor .note-toolbar').cloneNode(true);
          tools.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
          tools.querySelectorAll('[data-command]').forEach((el) => { el.dataset.cmd = el.dataset.command; el.removeAttribute('data-command'); el.classList.remove('active'); });
          box.prepend(tools);
          const pops = [...tools.querySelectorAll('.pop')], extra = { area, range: null };
          const close = () => pops.forEach((p) => { p.hidden = true; });
          close();
          document.addEventListener('selectionchange', () => {
            const sel = window.getSelection();
            if (sel.rangeCount && area.contains(sel.anchorNode)) extra.range = sel.getRangeAt(0).cloneRange();
          });
          const run = (command, value) => {
            area.focus();
            if (extra.range && area.contains(extra.range.commonAncestorContainer)) { const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(extra.range); }
            if (!document.execCommand(command, false, value ?? null) && command === 'hiliteColor') document.execCommand('backColor', false, value);
          };
          const colorOf = (el) => (pops.indexOf(el.closest('.pop')) ? 'hiliteColor' : 'foreColor');
          tools.addEventListener('mousedown', (event) => { if (!event.target.closest('input')) event.preventDefault(); });
          tools.addEventListener('click', (event) => {
            const tile = event.target.closest('[data-c]'), button = event.target.closest('button');
            if (tile) { run(colorOf(tile), tile.dataset.c); close(); }
            else if (button?.dataset.cmd) run(button.dataset.cmd);
            else if (button?.dataset.insert) { beginInsert(false, extra); if (button.dataset.insert === 'link') openLinkDialog(); else $('imageInput').click(); }
            else if (button?.hasAttribute('aria-haspopup')) { const pop = button.nextElementSibling, open = pop.hidden; close(); pop.hidden = !open; }
          });
          tools.addEventListener('input', (event) => run(colorOf(event.target), event.target.value));
          document.addEventListener('mousedown', (event) => { if (!tools.contains(event.target)) close(); });
          const take = (event) => {
            const data = event.clipboardData || event.dataTransfer;
            const file = [...(data?.files || [])].find((f) => f.type.startsWith('image/'));
            if (file) { event.preventDefault(); beginInsert(false, extra); addImage(file); return; }
            event.preventDefault(); // paste/drop plain text only
            document.execCommand('insertText', false, data.getData('text/plain'));
          };
          area.addEventListener('paste', take);
          area.addEventListener('drop', take);
        },
      };

      // Paste or drag-and-drop images straight into the note box
      [[noteEditor, false], [$('nbBody'), true]].forEach(([area, inNotebook]) => {
        const take = (event, data) => {
          const file = [...(data?.files || [])].find((f) => f.type.startsWith('image/'));
          if (!file) return;
          event.preventDefault(); event.stopImmediatePropagation();
          beginInsert(inNotebook);
          if (event.type === 'drop') insertAt.range = document.caretRangeFromPoint?.(event.clientX, event.clientY) || insertAt.range;
          addImage(file);
        };
        area.addEventListener('paste', (event) => take(event, event.clipboardData), true);
        area.addEventListener('drop', (event) => take(event, event.dataTransfer), true);
        area.addEventListener('click', (event) => {
          const item = event.target.closest('a[href], img');
          if (item && area.contains(item)) { event.preventDefault(); showItemBar(item, inNotebook); } else hideItemBar();
        });
        area.addEventListener('input', hideItemBar);
      });

      // Small bar when a link or image is clicked: open / unlink / delete
      const itemBar = document.createElement('div');
      itemBar.className = 'item-bar'; itemBar.hidden = true;
      document.documentElement.appendChild(itemBar); // outside body so it isn't scaled with the font size
      function hideItemBar() { itemBar.hidden = true; }
      function showItemBar(item, inNotebook) {
        const isLink = item.tagName === 'A';
        itemBar.replaceChildren();
        const add = (tag, text, action) => {
          const el = document.createElement(tag);
          el.textContent = I18N.t(text);
          if (tag === 'button') { el.type = 'button'; el.addEventListener('click', action); }
          itemBar.append(el);
          return el;
        };
        const save = () => { hideItemBar(); if (inNotebook) saveNotebook(); else saveNote(); };
        if (isLink) {
          Object.assign(add('a', '↗ Mở link'), { href: item.href, target: '_blank', rel: 'noopener noreferrer' });
          add('button', 'Gỡ link', () => { item.replaceWith(...item.childNodes); save(); });
        } else add('button', 'Xóa ảnh', () => { item.remove(); save(); });
        itemBar.hidden = false;
        const box = item.getBoundingClientRect();
        itemBar.style.left = `${Math.max(8, Math.min(box.left, innerWidth - itemBar.offsetWidth - 8))}px`;
        itemBar.style.top = `${Math.max(8, Math.min(box.bottom + 6, innerHeight - itemBar.offsetHeight - 8))}px`;
      }
      document.addEventListener('mousedown', (event) => { if (!itemBar.contains(event.target)) hideItemBar(); });
      document.addEventListener('keydown', (event) => { if (event.key === 'Escape') hideItemBar(); });
      window.addEventListener('scroll', hideItemBar, true);
      window.addEventListener('hashchange', hideItemBar);

      /* ---------- Money: monthly income/expenses, totals by category ---------- */
      let mvYear = today.getFullYear(), mvMonth = today.getMonth();
      const CATS = ['🍜 Ăn uống', '🚌 Đi lại', '📚 Học tập', '🛍 Mua sắm', '🎮 Giải trí', '💊 Sức khỏe', '📦 Khác'];
      $('mvCat').innerHTML = CATS.map((c) => `<option value="${c}">${c}</option>`).join('');
      $('mvDate').value = todayStr();
      // 50k · 1,5tr · 150000 · 1.500.000
      function parseMoney(text) {
        const t = text.toLowerCase().replace(/[\s₫đ]/g, '');
        let m = t.match(/^(\d+(?:[.,]\d+)?)(k|tr|m)$/);
        if (m) return Math.round(Number(m[1].replace(',', '.')) * { k: 1e3, tr: 1e6, m: 1e6 }[m[2]]);
        m = t.match(/^\d{1,3}(?:[.,]\d{3})+$|^\d+$/);
        return m ? Number(t.replace(/[.,]/g, '')) : 0;
      }
      function renderMoney() {
        $('mvTitle').textContent = `Tháng ${mvMonth + 1}/${mvYear}`;
        const prefix = `${mvYear}-${pad(mvMonth + 1)}`;
        const rows = mods.money.filter((m) => m.date.startsWith(prefix)).sort((a, b) => b.date.localeCompare(a.date));
        const total = (type) => rows.filter((m) => m.type === type).reduce((sum, m) => sum + m.amount, 0);
        const out = total('out'), income = total('in');
        $('mvSum').innerHTML = `<div class="sum out"><small>Chi</small><b>${moneyFmt.format(out)} ₫</b></div><div class="sum in"><small>Thu</small><b>${moneyFmt.format(income)} ₫</b></div><div class="sum"><small>Còn lại</small><b>${moneyFmt.format(income - out)} ₫</b></div>`;
        const byCat = new Map();
        rows.filter((m) => m.type === 'out').forEach((m) => byCat.set(m.cat, (byCat.get(m.cat) || 0) + m.amount));
        $('mvBreak').innerHTML = [...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([cat, v]) => `<div class="lrow"><span class="lname">${escapeHtml(cat)}</span><span class="bar"><i style="width:${Math.round((v / out) * 100)}%"></i></span><b>${moneyFmt.format(v)} ₫</b></div>`).join('');
        $('mvList').innerHTML = rows.length ? rows.map((m) => `<div class="mv-row"><span class="hint">${shortDate(m.date)}</span><span class="mv-note">${escapeHtml(m.cat)}${m.note ? ' · ' + escapeHtml(m.note) : ''}</span><b class="${m.type}">${m.type === 'out' ? '−' : '+'}${moneyFmt.format(m.amount)} ₫</b><button type="button" class="delete-btn" data-del="${m.id}" aria-label="Xóa giao dịch">×</button></div>`).join('') : '<p class="empty">Chưa có giao dịch trong tháng này.</p>';
      }
      const stepMoney = (n) => { const d = new Date(mvYear, mvMonth + n, 1); mvYear = d.getFullYear(); mvMonth = d.getMonth(); renderMoney(); };
      $('mvPrev').addEventListener('click', () => stepMoney(-1));
      $('mvNext').addEventListener('click', () => stepMoney(1));
      $('mvForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const amount = parseMoney($('mvAmount').value);
        if (!amount) { showToast('Số tiền chưa hợp lệ, ví dụ: 50k, 1,5tr hoặc 150000.'); return; }
        const type = $('mvType').value, date = $('mvDate').value || todayStr();
        mods.money.push({ id: uid(), date, amount, type, cat: type === 'in' ? '💰 Thu nhập' : $('mvCat').value, note: $('mvNote').value.trim().normalize('NFC') });
        mvYear = Number(date.slice(0, 4)); mvMonth = Number(date.slice(5, 7)) - 1; // Jump to the month of the transaction just added
        $('mvAmount').value = ''; $('mvNote').value = ''; $('mvAmount').focus();
        persistMods(); renderMoney();
      });
      $('mvList').addEventListener('click', (event) => { const del = event.target.closest('[data-del]'); if (del) removeItem('money', del.dataset.del, 'giao dịch'); });

      /* ---------- Study: subjects, exam countdown, weekly study hours, homework ---------- */
      const fmtMinutes = (m) => (m >= 60 ? `${Math.floor(m / 60)} giờ ${m % 60 ? m % 60 + ' phút' : ''}`.trim() : `${m} phút`);
      function weekMinutes(subject) {
        const monday = addDays(today, -((today.getDay() + 6) % 7));
        let total = 0;
        for (let i = 0; i < 7; i++) total += subject.logs[keyOf(addDays(monday, i))] || 0;
        return total;
      }
      function renderStudy() {
        $('subjList').innerHTML = mods.study.map((s) => {
          const week = weekMinutes(s), goal = (s.goal || 0) * 60;
          const total = Object.values(s.logs).reduce((a, b) => a + b, 0);
          const left = s.exam ? Math.round((parseKey(s.exam) - today) / 864e5) : null;
          const exam = left === null ? '' : left < 0 ? '<span class="chip" style="--c:#98a1ae">Đã qua hạn</span>' : `<span class="chip" style="--c:${left <= 7 ? '#d6455d' : '#3768c8'}">${left === 0 ? 'Hôm nay!' : `Còn ${left} ngày`}</span>`;
          const todos = s.todos.map((t) => `<label class="sub ${t.done ? 'done' : ''}"><input type="checkbox" data-todo="${t.id}" data-subj="${s.id}" ${t.done ? 'checked' : ''} /><span class="sub-text">${escapeHtml(t.text)}</span>${t.due ? `<small class="hint">${shortDate(t.due)}</small>` : ''}<button type="button" class="delete-btn" data-del-todo="${t.id}" data-subj="${s.id}" aria-label="Xóa bài tập">×</button></label>`).join('');
          return `<article class="subj"><div class="subj-head"><b>${escapeHtml(s.name)}</b>${exam}<button type="button" class="delete-btn" data-del="${s.id}" aria-label="Xóa môn">×</button></div>
            <div class="hint">Tuần này: ${fmtMinutes(week)}${goal ? ` / ${s.goal} giờ` : ''} · Tổng: ${fmtMinutes(total)}</div>
            ${goal ? `<span class="bar"><i style="width:${Math.min(100, Math.round((week / goal) * 100))}%"></i></span>` : ''}
            <div class="subj-log">${[15, 30, 60].map((m) => `<button type="button" class="btn" data-log="${m}" data-subj="${s.id}">+${m}′</button>`).join('')}<button type="button" class="btn ghost" data-log="-15" data-subj="${s.id}" title="Bớt 15 phút hôm nay">−15′</button></div>
            <div class="subj-todos">${todos}</div>
            <form class="subj-form" data-subj="${s.id}"><input class="task-input" maxlength="80" placeholder="Bài tập / việc cần học…" aria-label="Bài tập" /><input class="sel" type="date" aria-label="Hạn" /><button class="add-btn" type="submit">＋</button></form></article>`;
        }).join('') || '<p class="empty">Chưa có môn học nào. Thêm môn đầu tiên ở phía trên, rồi ghi giờ học mỗi ngày.</p>';
      }
      $('subjForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const name = $('subjName').value.trim().normalize('NFC');
        if (!name) return;
        mods.study.push({ id: uid(), name, exam: $('subjExam').value, goal: Number($('subjGoal').value) || 0, logs: {}, todos: [] });
        $('subjName').value = ''; $('subjExam').value = ''; $('subjGoal').value = '';
        persistMods(); renderStudy();
      });
      $('subjList').addEventListener('click', (event) => {
        const log = event.target.closest('[data-log]');
        if (log) {
          const subject = mods.study.find((s) => s.id === log.dataset.subj);
          const next = Math.max(0, (subject.logs[todayStr()] || 0) + Number(log.dataset.log));
          if (next) subject.logs[todayStr()] = next; else delete subject.logs[todayStr()];
          persistMods(); renderStudy();
          return;
        }
        const delTodo = event.target.closest('[data-del-todo]');
        if (delTodo) {
          const subject = mods.study.find((s) => s.id === delTodo.dataset.subj);
          const before = JSON.stringify(mods.study);
          subject.todos = subject.todos.filter((t) => t.id !== delTodo.dataset.delTodo);
          persistMods(); renderStudy();
          showToast('Đã xóa bài tập', () => { mods.study = JSON.parse(before); persistMods(); renderStudy(); });
          return;
        }
        const del = event.target.closest('[data-del]');
        if (del) removeItem('study', del.dataset.del, 'môn học');
      });
      $('subjList').addEventListener('change', (event) => {
        if (event.target.dataset.todo === undefined) return;
        const subject = mods.study.find((s) => s.id === event.target.dataset.subj);
        subject.todos.find((t) => t.id === event.target.dataset.todo).done = event.target.checked;
        persistMods(); renderStudy();
      });
      $('subjList').addEventListener('submit', (event) => {
        event.preventDefault();
        const form = event.target.closest('.subj-form');
        const text = form.querySelector('.task-input').value.trim().normalize('NFC');
        if (!text) return;
        mods.study.find((s) => s.id === form.dataset.subj).todos.push({ id: uid(), text, due: form.querySelector('.sel').value, done: false });
        persistMods(); renderStudy();
      });

      /* ---------- Dashboard: read-only summary ---------- */
      function renderDashboard() {
        const pct = (n, d) => (d ? Math.min(100, Math.round((n / d) * 100)) : 0);
        const bar = (n, d) => `<span class="bar"><i style="width:${pct(n, d)}%"></i></span>`;
        const num = (v) => `<span class="db-num">${v}</span>`;
        const hint = (v) => `<span class="hint">${v}</span>`;
        const line = (text, mark = '•') => `<span class="db-line">${mark} <span class="task-text">${escapeHtml(text)}</span></span>`;
        const card = (page, title, body, wide) => `<a class="db ${wide ? 'wide' : ''}" href="#${page}"><h3>${title}</h3>${body}</a>`;
        const chart = (values, labels) => {
          const max = Math.max(1, ...values);
          return `<div class="db-week">${values.map((v, i) => `<div><div class="db-col"><i style="height:${pct(v, max)}%"></i></div>${labels[i]}</div>`).join('')}</div>`;
        };

        const dayItems = (d) => itemsFor(keyOf(d), d).concat(mods.habits.map((h) => ({ src: 'habit', ref: h.id, text: `${h.icon || '🔁'} ${h.name}`, done: Boolean(h.days[keyOf(d)]) })));
        const items = dayItems(today), done = items.filter((x) => x.done).length;
        const past = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
        const rates = past.map((d) => { const list = dayItems(d); return pct(list.filter((x) => x.done).length, list.length); });
        const pastLabels = past.map((d) => shortDate(keyOf(d)));

        const coming = [];
        for (let i = 1; i <= 7; i++) {
          const d = addDays(today, i), k = keyOf(d);
          itemsFor(k, d).filter((x) => !x.done).forEach((x) => coming.push([k, x.time ? `${x.time} ${x.text}` : x.text]));
          mods.study.forEach((sub) => {
            if (sub.exam === k) coming.push([k, `🎓 ${sub.name}`]);
            sub.todos.filter((t) => !t.done && t.due === k).forEach((t) => coming.push([k, `📝 ${t.text}`]));
          });
        }

        const due = mods.cards.filter((c) => c.due <= todayStr()).length;

        const studied = past.map((d) => mods.study.reduce((a, sub) => a + (sub.logs[keyOf(d)] || 0), 0));
        const minutes = mods.study.reduce((a, sub) => a + weekMinutes(sub), 0);

        const month = todayStr().slice(0, 7);
        const rows = mods.money.filter((m) => m.date.startsWith(month));
        const sum = (type) => rows.filter((m) => m.type === type).reduce((a, m) => a + m.amount, 0);
        const out = sum('out'), income = sum('in');
        const money = (v) => `${moneyFmt.format(v)} ₫`;

        const goals = mods.study.filter((sub) => sub.goal).map((sub) => line(`${sub.name}: ${Math.round(weekMinutes(sub) / 6) / 10}/${sub.goal}h`) + bar(weekMinutes(sub), sub.goal * 60)).join('');
        const recent = mods.notes.filter((n) => n.type !== 'folder').sort((a, b) => b.updated - a.updated).slice(0, 3).map((n) => line(n.title || '—', '📓'))
          .concat([...mods.money].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3).map((m) => line(`${shortDate(m.date)} ${m.cat}: ${money(m.amount)}`, '💰'))).join('');

        const hour = new Date().getHours();
        $('dbHello').textContent = hour < 11 ? 'Chào buổi sáng!' : hour < 18 ? 'Chào buổi chiều!' : 'Chào buổi tối!';
        $('dbDate').textContent = cap(fullDate.format(today));

        const group = (icon, title, list, empty) => `<div class="db-group"><div class="db-sub"><span>${icon}</span><b>${title}</b><span>${list.filter((x) => x.done).length}/${list.length}</span></div>`
          + (list.map((x) => `<label class="db-check ${x.done ? 'done' : ''}"><input type="checkbox" data-src="${x.src}" data-ref="${x.ref}" ${x.done ? 'checked' : ''} /><span class="task-text">${escapeHtml(x.text)}</span></label>`).join('') || hint(empty)) + '</div>';

        const hero = document.querySelector('#page-dashboard .db-hero'); // hold on to it before redrawing the grid
$('dbGrid').innerHTML =
          `<div class="db today"><h3><a href="#lich">Công việc hôm nay</a></h3>${num(items.length - done)}${hint('việc chưa xong')}`
          + group('📋', 'Nhiệm vụ', items.filter((x) => x.src !== 'habit'), 'Chưa có việc nào.')
          + group('🔁', 'Thói quen', items.filter((x) => x.src === 'habit'), 'Chưa có thói quen nào.') + '</div>'
          + card('lich', 'Tiến độ nhiệm vụ', num(`${pct(done, items.length)}%`) + hint(`Đã xong: ${done}/${items.length}`) + bar(done, items.length) + chart(rates, pastLabels))
          + card('lich', 'Lịch trình sắp tới', coming.slice(0, 6).map(([k, text]) => line(text, shortDate(k))).join('') || hint('Không có lịch trong 7 ngày tới.'))
          + card('hoc-tap', 'Thời gian học tập', num(fmtMinutes(minutes)) + hint('Tuần này') + chart(studied, pastLabels) + hint(`Thẻ cần ôn: ${due}`))
          + card('chi-tieu', 'Thu chi tháng này', `<span class="hint">Chi</span>${num(money(out))}` + hint(`Thu: ${money(income)}`) + hint(`Còn lại: ${money(income - out)}`) + (income ? bar(out, income) : ''))
          + card('hoc-tap', 'Mục tiêu học trong tuần', goals || hint('Đặt số giờ mỗi tuần cho môn học để theo dõi.'))
          + card('so-ghi-chep', 'Hoạt động gần đây', recent || hint('Chưa có hoạt động nào.'));
        const left = document.createElement('div'); // left column: greeting + today's tasks
left.className = 'db-left';
left.append(hero, $('dbGrid').querySelector('.db.today'));
$('dbGrid').prepend(left);
decorateDashboard(done, items.length);
      }

      // Mascot accessories, cheering message and reward stars
      const themeIcon = (step) => (BUDDY_COPY[meta.style] ? BUDDY_COPY[meta.style][step][0] : '');
      // Kawai: chick; other themes: same icon as the Calendar page; Plain: hidden
      const pet = (prop, mood = 'going', step = ['rest', 'start', 'going', 'done'].indexOf(mood)) => {
        if (meta.style === 'tet') return `${goatSvg(mood)}<i aria-hidden="true">${prop}</i>`;
if (meta.style === 'ocean') return `${whaleSvg(mood)}<i aria-hidden="true">${prop}</i>`;
if (meta.style === 'iras' || meta.style === 'game') return `${buddySvg(mood)}<i aria-hidden="true">${prop}</i>`;
        return `<span class="pet-emoji" aria-hidden="true">${themeIcon(step)}</span>`;
      };
      function decorateDashboard(done, total) {
        const all = total > 0 && done === total;
        $('dbPet').hidden = meta.style === 'plain';
        $('dbPet').innerHTML = pet(all ? '👑' : '🎀', all ? 'done' : done ? 'going' : 'start', !total ? 0 : !done ? 1 : all ? 3 : 2);
        $('dbCheer').textContent = all ? 'Tuyệt vời! Hôm nay bạn đã hoàn thành hết.' : done ? 'Giỏi lắm, tiếp tục nhé!' : 'Mình cùng bắt đầu nào!';
        $('dbStars').textContent = '⭐'.repeat(Math.min(done, 15)) + '☆'.repeat(Math.max(0, Math.min(total, 15) - done));
      }
      function burst(el) {
        if (isLite() || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const box = el.getBoundingClientRect();
        ['⭐', '💛', '✨', themeIcon(3) || '🐣', themeIcon(2) || '🌸', '⭐'].forEach((icon, i) => {
          const p = document.createElement('i');
          p.className = 'pop-star';
          p.textContent = icon;
          const zoom = Number(document.body.style.zoom) || 1;
          p.style.cssText = `left:${box.left / zoom}px;top:${box.top / zoom}px;--x:${Math.cos(i) * 60}px;--y:${Math.sin(i) * 60 - 30}px`;
          p.addEventListener('animationend', () => p.remove());
          document.body.append(p);
        });
      }
      $('dbPet').addEventListener('click', () => { if (isLite()) return; burst($('dbPet')); $('dbPet').animate([{ translate: '0 0' }, { translate: '0 -16px' }, { translate: '0 0' }], 400); });
      const STRIPS = [['thoi-quen', '🌱', 'Chăm mầm cây mỗi ngày nhé!'], ['the-ghi-nho', '🃏', 'Lật thẻ cùng mình nào!'], ['so-ghi-chep', '✏️', 'Ghi lại điều hay ho nhé!'], ['chi-tieu', '🐷', 'Heo đất đang chờ bạn đó!'], ['hoc-tap', '🎓', 'Học một chút, giỏi thêm một chút!'], ['bao-cao', '🏆', 'Cùng xem tháng này bạn đã làm được gì nhé!']];
      STRIPS.forEach(([page, , text]) => $('page-' + page).insertAdjacentHTML('afterbegin', `<div class="pet-strip"><span class="pet"></span><span class="pet-bubble">${text}</span></div>`));
      function paintPets() {
        STRIPS.forEach(([page, prop], i) => {
          const box = $('page-' + page).querySelector('.pet-strip .pet');
          box.hidden = meta.style === 'plain';
          box.innerHTML = pet(prop, 'going', i % 4);
        });
      }
      paintPets();
      $('styleSel').addEventListener('change', () => setTimeout(() => { paintPets(); route(); }));
      window.addEventListener('hashchange', paintPets);

      // Quick check: writes to the same data as the Calendar and Habits pages
      $('dbGrid').addEventListener('change', (event) => {
        const { src, ref } = event.target.dataset;
        if (!src) return;
        if (event.target.checked) burst(event.target);
        const key = todayStr(), checked = event.target.checked;
        if (src === 'habit') {
          const habit = mods.habits.find((h) => h.id === ref);
          if (checked) habit.days[key] = 1; else delete habit.days[key];
          persistMods();
        } else if (src === 'rule') {
          const rule = meta.rules.find((r) => r.id === ref);
          rule.done = rule.done || {};
          if (checked) rule.done[key] = true; else delete rule.done[key];
          persistMeta();
        } else mutate(key, (data) => { data.tasks[Number(ref)].done = checked; });
        refresh();
        $('dbGrid').classList.add('still'); // don't replay the page-open animation
        renderDashboard();
        $('dbGrid').querySelector(`[data-src="${src}"][data-ref="${ref}"]`)?.focus();
      });
      window.addEventListener('hashchange', () => $('dbGrid').classList.remove('still'));

      /* ---------- Monthly report: read-only ---------- */
      let rpOffset = 0; // 0 = this month, -1 = last month
      function renderReport() {
        const first = new Date(today.getFullYear(), today.getMonth() + rpOffset, 1);
        const length = rpOffset === 0 ? today.getDate() : new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        const days = Array.from({ length }, (_, i) => addDays(first, i)), keys = days.map(keyOf);
        const prefix = keys[0].slice(0, 7);
        const pct = (n, d) => (d ? Math.min(100, Math.round((n / d) * 100)) : 0);
        const row = (name, n, d, text) => `<div class="lrow"><span class="lname task-text">${escapeHtml(name)}</span><span class="bar"><i style="width:${pct(n, d)}%"></i></span><b>${text}</b></div>`;
        const box = (title, body) => `<div class="rp-box"><h3>${title}</h3>${body}</div>`;
        const sum = (label, value) => `<div class="sum"><small>${label}</small><b>${value}</b></div>`;
        const empty = '<p class="hint">Chưa có dữ liệu.</p>';

        const perDay = days.map((d) => { const list = itemsFor(keyOf(d), d); return { d, total: list.length, done: list.filter((x) => x.done).length }; });
        const total = perDay.reduce((a, x) => a + x.total, 0), done = perDay.reduce((a, x) => a + x.done, 0);
        const habits = mods.habits.map((h) => ({ name: `${h.icon || ''} ${h.name}`, n: keys.filter((k) => h.days[k]).length }));
        const habitDone = habits.reduce((a, h) => a + h.n, 0);
        const subjects = mods.study.map((sub) => ({ name: sub.name, m: keys.reduce((a, k) => a + (sub.logs[k] || 0), 0) }));
        const minutes = subjects.reduce((a, x) => a + x.m, 0);
        const rows = mods.money.filter((m) => m.date.startsWith(prefix));
        const money = (type) => rows.filter((m) => m.type === type).reduce((a, m) => a + m.amount, 0);
        const out = money('out'), income = money('in');
        const cats = new Map();
        rows.filter((m) => m.type === 'out').forEach((m) => cats.set(m.cat, (cats.get(m.cat) || 0) + m.amount));
        const best = perDay.reduce((a, x) => (x.done > a.done ? x : a), { done: 0 });

        $('rpTitle').textContent = `Tháng ${first.getMonth() + 1}/${first.getFullYear()}`;
        $('rpNext').disabled = rpOffset === 0;
        $('rpBody').innerHTML = `<div class="rp-sum">${sum('Nhiệm vụ đã xong', `${done}/${total}`)}${sum('Tỷ lệ thói quen', `${pct(habitDone, habits.length * length)}%`)}${sum('Giờ học', fmtMinutes(minutes))}${sum('Còn lại', `${moneyFmt.format(income - out)} ₫`)}</div>`
          + '<div class="rp-grid">'
          + box('Nhiệm vụ theo ngày', `<div class="rp-days">${perDay.map((x) => `<span title="${shortDate(keyOf(x.d))}: ${x.done}/${x.total}"><i style="height:${pct(x.done, x.total)}%"></i></span>`).join('')}</div>` + (best.done ? `<p class="hint">Ngày năng suất nhất: ${shortDate(keyOf(best.d))}</p>` : ''))
          + box('Thói quen', habits.map((h) => row(h.name, h.n, length, `${h.n}/${length}`)).join('') || empty)
          + box('Học tập', subjects.filter((x) => x.m).map((x) => row(x.name, x.m, minutes, fmtMinutes(x.m))).join('') || empty)
          + box('Thu chi', `<p class="hint">Thu: ${moneyFmt.format(income)} ₫</p><p class="hint">Chi: ${moneyFmt.format(out)} ₫</p>` + [...cats].sort((a, b) => b[1] - a[1]).map(([c, v]) => row(c, v, out, `${moneyFmt.format(v)} ₫`)).join(''))
          + '</div>';
      }
      $('rpPrev').addEventListener('click', () => { rpOffset--; renderReport(); });
      $('rpNext').addEventListener('click', () => { rpOffset++; renderReport(); });

      /* ---------- Router: one page per module (#thoi-quen, #the-ghi-nho, …) ---------- */
      const PAGES = ['bao-cao', 'dashboard', 'lich', 'thoi-quen', 'the-ghi-nho', 'so-ghi-chep', 'chi-tieu', 'hoc-tap', 'cong-cu', 'bao-loi', 'chat'];
      const PAGE_RENDER = { 'bao-cao': renderReport, dashboard: renderDashboard, 'thoi-quen': renderHabits, 'the-ghi-nho': renderCards, 'so-ghi-chep': () => renderNotes(), 'chi-tieu': renderMoney, 'hoc-tap': renderStudy };
      let currentPage = 'lich';
      function route() {
        if (nbTimer) saveNotebook();
        const wanted = location.hash.slice(1);
        currentPage = PAGES.includes(wanted) ? wanted : 'lich';
        PAGES.forEach((page) => { $('page-' + page).hidden = page !== currentPage; });
        document.querySelectorAll('.tab').forEach((tab) => tab.classList.toggle('on', tab.getAttribute('href') === '#' + currentPage));
        // Phones: scroll the tab bar so the open tab stays in view
        const nav = document.querySelector('.tabs'), on = nav.querySelector('.tab.on');
        if (on) { const a = on.getBoundingClientRect(), b = nav.getBoundingClientRect(); nav.scrollLeft += (a.left + a.width / 2) - (b.left + b.width / 2); }
        if (PAGE_RENDER[currentPage]) PAGE_RENDER[currentPage]();
        window.scrollTo({ top: 0 });
      }
      window.addEventListener('hashchange', route);

      /* ---------- Tab button effects (mouse and touch) ---------- */
      const calm = matchMedia('(prefers-reduced-motion: reduce)');
      document.querySelectorAll('.tab').forEach((tab) => {
        const label = document.createElement('span');
        label.className = 'tab-label';
        label.append(...tab.childNodes);
        tab.append(label);

        function tilt(event) {
          if ((calm.matches || isLite())) return;
          const box = tab.getBoundingClientRect();
          const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
          const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
          const vars = { '--rx': `${(0.5 - y) * 28}deg`, '--ry': `${(x - 0.5) * 28}deg`, '--px': `${(x - 0.5) * 7}px`, '--py': `${(y - 0.5) * 4}px`, '--gx': `${x * 100}%`, '--gy': `${y * 100}%` };
          Object.entries(vars).forEach(([name, value]) => tab.style.setProperty(name, value));
        }
        function reset() {
          tab.classList.remove('hover', 'press');
          ['--rx', '--ry', '--px', '--py', '--gx', '--gy'].forEach((name) => tab.style.removeProperty(name));
        }

        tab.addEventListener('pointerenter', (event) => { tab.classList.add('hover'); tilt(event); });
        tab.addEventListener('pointermove', tilt);
        tab.addEventListener('pointerleave', reset);
        tab.addEventListener('pointercancel', reset);
        tab.addEventListener('pointerdown', (event) => {
          tab.classList.add('hover', 'press');
          tilt(event);
          if ((calm.matches || isLite())) return;
          const box = tab.getBoundingClientRect();
          const size = Math.max(box.width, box.height) * 2.2;
          const zoom = box.width / tab.offsetWidth || 1; // compensate for font size (zoom)
          const ripple = document.createElement('i');
          ripple.className = 'tab-ripple';
          ripple.setAttribute('aria-hidden', 'true');
          Object.assign(ripple.style, { width: `${size / zoom}px`, height: `${size / zoom}px`, left: `${(event.clientX - box.left - size / 2) / zoom}px`, top: `${(event.clientY - box.top - size / 2) / zoom}px` });
          ripple.addEventListener('animationend', () => ripple.remove());
          tab.append(ripple);
        });
        tab.addEventListener('pointerup', (event) => {
          tab.classList.remove('press');
          if (event.pointerType !== 'mouse') setTimeout(reset, 180); // touch: bounce, then return
        });
      });
      window.addEventListener('hashchange', () => {
        const page = $('page-' + currentPage);
        page.classList.remove('page-enter');
        void page.offsetWidth; // restart the animation
        page.classList.add('page-enter');
        page.addEventListener('animationend', (event) => { if (event.target === page) page.classList.remove('page-enter'); }, { once: true });
      });

      // Calendar cells are redrawn after a click, so the bounce goes on the newly selected cell
      grid.addEventListener('click', () => {
        const cell = grid.querySelector('.day.selected');
        if (!cell) return;
        cell.classList.add('day-bounce');
        cell.addEventListener('animationend', () => cell.classList.remove('day-bounce'), { once: true });
      });

      /* ---------- View switch and month change effects ---------- */
      const seg = document.querySelector('.seg');
      const pill = document.createElement('span');
      pill.className = 'seg-pill';
      pill.setAttribute('aria-hidden', 'true');
      seg.prepend(pill);
      function movePill() {
        const on = seg.querySelector('button.on');
        if (!on || !on.offsetWidth) return;
        pill.style.left = `${on.offsetLeft}px`;
        pill.style.width = `${on.offsetWidth}px`;
      }
      // Watch the selected button and sizes (language, font size, theme changes)
      const segWatch = new MutationObserver(movePill), segSize = new ResizeObserver(movePill);
      seg.querySelectorAll('button').forEach((b) => { segWatch.observe(b, { attributes: true, attributeFilter: ['class'] }); segSize.observe(b); });

      const smooth = 'cubic-bezier(.22, 1, .36, 1)';
      // Calendar cells appear one after another
      seg.addEventListener('click', (event) => {
        if (!event.target.closest('[data-view]') || (calm.matches || isLite())) return;
        grid.querySelectorAll('.day').forEach((cell, i) => cell.animate([{ opacity: 0, scale: '.8', translate: '0 12px', offset: 0 }], { duration: 380, delay: i * 12, easing: smooth, fill: 'backwards' }));
      });
      // Calendar slides in the clicked direction
      [['prevMonth', -1], ['nextMonth', 1]].forEach(([id, dir]) => $(id).addEventListener('click', () => {
        if ((calm.matches || isLite())) return;
        [grid, $('monthTitle')].forEach((el) => el.animate([{ opacity: 0, translate: `${dir * 40}px 0`, offset: 0 }], { duration: 380, easing: smooth }));
      }));

      /* ---------- Button click sounds (Web Audio, no files needed) ---------- */
      let clickCtx = null;
      // Each type: waveform, volume, note length, gap between notes, notes [start freq, end freq]
      const SOUNDS = {
        normal: ['sine', 0.12, 0.07, 0, [[660, 330]]],
        tab: ['sine', 0.12, 0.14, 0.07, [[523, 523], [784, 784]]],
        day: ['triangle', 0.16, 0.09, 0, [[440, 880]]],
        check: ['triangle', 0.13, 0.05, 0.05, [[1200, 1200], [1600, 1600]]],
        add: ['triangle', 0.15, 0.09, 0.07, [[587, 587], [880, 880]]],
        remove: ['sawtooth', 0.06, 0.16, 0, [[300, 90]]],
        grade0: ['square', 0.06, 0.16, 0.13, [[220, 200], [165, 130]]], // Again
        grade1: ['triangle', 0.15, 0.13, 0.11, [[370, 370], [330, 330]]], // Hard
        grade2: ['sine', 0.15, 0.13, 0.09, [[523, 523], [659, 659]]], // Good
        grade3: ['sine', 0.15, 0.16, 0.08, [[659, 659], [784, 784], [1047, 1047], [1319, 1319]]], // Easy
      };
      function soundKind(el) {
        if (el.dataset.grade !== undefined) return 'grade' + el.dataset.grade;
        if (el.matches('.delete-btn, .clear-btn:not(.move), #nbDel, .lbl.del')) return 'remove';
        if (el.matches('.add-btn:not(#studyBtn):not(#flipBtn):not(#focusSave):not(#alarmStop)')) return 'add';
        if (el.matches('input[type="checkbox"], .hb, [data-star]')) return 'check';
        if (el.matches('.tab')) return 'tab';
        if (el.matches('.day, .pk-day')) return 'day';
        return 'normal';
      }
      function clickSound(kind = 'normal') {
        if (meta.sound === false || sfxVolume() === 0) return;
        try {
          clickCtx = clickCtx || new (window.AudioContext || window.webkitAudioContext)();
          if (clickCtx.state === 'suspended') clickCtx.resume();
          const [wave, level, length, gap, notes] = SOUNDS[kind] || SOUNDS.normal;
          notes.forEach(([from, to], i) => {
            const at = clickCtx.currentTime + i * gap, osc = clickCtx.createOscillator(), gain = clickCtx.createGain();
            osc.type = wave;
            osc.frequency.setValueAtTime(from, at);
            osc.frequency.exponentialRampToValueAtTime(to, at + length);
            gain.gain.setValueAtTime(level * sfxVolume(), at);
            gain.gain.exponentialRampToValueAtTime(0.001, at + length);
            osc.connect(gain); gain.connect(clickCtx.destination);
            osc.start(at); osc.stop(at + length + 0.01);
          });
        } catch { /* browser blocked audio: ignore */ }
      }
      const sfxVolume = () => (Number.isFinite(meta.sfxVol) ? meta.sfxVol : 100) / 100;
$('sfxVol').value = sfxVolume() * 100;
$('sfxVol').addEventListener('input', (event) => { meta.sfxVol = Number(event.target.value); persistMeta(); });
$('sfxVol').addEventListener('change', () => clickSound()); // preview the chosen volume
const drawSound = () => { $('soundBtn').textContent = meta.sound === false ? '🔇 Tắt' : '🔊 Bật'; };
      $('soundBtn').addEventListener('click', () => { meta.sound = meta.sound === false; persistMeta(); drawSound(); clickSound(); });
      document.addEventListener('click', (event) => {
        const el = event.target.closest('button:not(#soundBtn), .tab, .day, input[type="checkbox"]');
        if (el) clickSound(soundKind(el));
      }, true); // Capture phase, so it still sounds when the button is redrawn
      drawSound();

      /* ---------- Theme background music: generated with Web Audio ----------
         notes: semitones from the root; beat: ms per beat; len: sustain (seconds) */
      const TUNES = {
tet: { root: 294, beat: 380, len: 0.6, wave: 'triangle', notes: [0, 2, 4, 7, 9, 7, 4, 7, 12, 9, 7, 4, 2, 4, 2, 0] },
game: { root: 523, beat: 220, len: 0.18, wave: 'square', notes: [0, 4, 7, 12, 7, 4, 7, 12, 5, 9, 12, 17, 12, 9, 7, 4, 2, 5, 9, 14, 9, 5, 7, 11, 14, 11, 7, 4, 0, 7, 0, -5] },
        noel: { root: 523, beat: 320, len: 0.7, wave: 'triangle', notes: [4, 4, 4, 4, 4, 4, 4, 7, 0, 2, 4, 4, 5, 5, 5, 5, 5, 4, 4, 4, 4, 2, 2, 4, 2, 7] }, // Jingle Bells (1857)
      plain: { root: 262, beat: 900, len: 2.2, wave: 'sine', notes: [0, 7, 12, 16, 14, 7, 9, 4] },
        iras: { root: 392, beat: 420, len: 0.5, wave: 'triangle', notes: [0, 4, 7, 9, 7, 4, 2, 4, 0, 2, 4, 7, 4, 2, 0, -5] },
        ocean: { root: 220, beat: 1400, len: 3.5, wave: 'sine', notes: [0, 7, 14, 12, 9, 4] },
        galaxy: { root: 165, beat: 1100, len: 4, wave: 'sine', notes: [0, 7, 15, 19, 22, 14, 10, 12] },
        bar: { root: 147, beat: 500, len: 0.8, wave: 'triangle', notes: [0, 3, 7, 9, 10, 9, 7, 3, 5, 9, 12, 15, 7, 11, 14, 11] },
      };
      // Newer songs: p = 8-beat phrases ("." is a rest), form = phrase order, bass = 2 low notes per phrase; 52 seconds, then loops
const song = (name, root, len, wave, form, p, bass) => {
const notes = [...form].flatMap((k) => p['ABC'.indexOf(k)].split(' ').map((n) => (n === '.' ? null : Number(n))));
const low = [...form].flatMap((k) => bass.split('|')['ABC'.indexOf(k)].split(' ').map(Number));
return { name, root, len, wave, notes, low, beat: Math.round(52000 / notes.length) };
};
const SLOW = 'ABACABCA', MID = 'AABAACBAACBA', FAST = 'AABAACABAACCBBAA';
const TRACKS = {
tet: ['Sum vầy',
song('Du xuân', 392, 0.45, 'triangle', FAST, ['7 9 12 . 14 12 9 7', '4 7 9 . 12 9 7 4', '2 4 7 9 7 4 2 .'], '0 0|-3 -5|-5 0'),
song('Giao thừa', 262, 2, 'sine', SLOW, ['12 . 9 7 9 . 4 .', '7 9 12 14 12 . 9 .', '4 7 9 7 4 2 0 .'], '0 0|5 -3|-5 0')],
game: ['Phiêu lưu',
song('Thử thách', 330, 0.2, 'square', FAST, ['0 0 12 . 10 7 . 5', '3 3 15 . 14 10 . 7', '12 11 10 9 8 7 . .'], '0 0|-4 -2|0 -5'),
song('Chiến thắng', 392, 0.4, 'square', MID, ['0 4 7 12 . 7 12 .', '5 9 12 17 . 12 17 .', '7 11 14 19 16 14 12 .'], '0 0|5 5|7 0')],
plain: ['Tĩnh lặng',
song('Trong trẻo', 262, 1.6, 'sine', MID, ['4 7 12 . 11 7 9 .', '5 9 12 . 14 12 9 .', '7 11 14 16 14 . 12 .'], '0 0|5 5|7 0'),
song('Tập trung', 294, 0.9, 'triangle', MID, ['0 7 4 7 2 7 4 7', '-3 4 0 4 -1 4 0 4', '-5 2 -1 2 0 4 7 .'], '0 0|-3 -3|-5 0')],
iras: ['Vui tươi',
song('Mơ mộng', 523, 1.1, 'sine', MID, ['0 4 7 12 11 7 4 .', '5 9 12 9 7 4 2 .', '9 12 16 14 12 11 12 .'], '0 0|5 7|-3 0'),
song('Tinh nghịch', 392, 0.35, 'triangle', FAST, ['0 . 4 7 9 7 4 .', '5 . 9 12 9 5 7 .', '12 11 9 7 5 4 2 .'], '0 0|5 7|0 -5')],
ocean: ['Bình yên',
song('Hoài niệm', 220, 2.8, 'sine', SLOW, ['12 . 10 7 8 . 7 .', '3 7 10 . 8 7 5 .', '15 14 10 . 12 . 7 .'], '0 0|-4 -2|3 -5'),
song('Khoáng đạt', 247, 1.5, 'triangle', MID, ['0 7 12 14 16 . 14 .', '5 12 16 17 16 14 12 .', '9 16 19 . 17 16 14 .'], '0 0|5 5|-3 -5')],
galaxy: ['Huyền bí',
song('Cô đơn dịu dàng', 165, 3.5, 'sine', SLOW, ['19 . . 15 14 . 12 .', '22 . 19 . 17 . 15 .', '24 . 22 19 . 14 . .'], '0 0|-4 -4|-2 -5'),
song('Hy vọng', 196, 2.2, 'sine', MID, ['0 7 11 14 16 . 19 .', '5 9 12 16 19 . 16 .', '7 11 14 18 19 23 24 .'], '0 0|5 5|7 7')],
bar: ['Lãng đãng',
song('Trầm buồn', 147, 1.6, 'triangle', MID, ['12 . 10 7 6 5 3 .', '8 12 15 . 14 12 8 .', '7 11 14 17 15 . 12 .'], '0 -2|-4 -4|-5 0'),
song('Phấn khích', 196, 0.45, 'triangle', FAST, ['0 4 7 9 10 9 7 .', '5 9 12 14 15 14 12 .', '7 11 14 . 17 14 12 .'], '0 0|5 5|7 -5')],
noel: ['Rộn ràng',
song('Ấm áp', 349, 1.4, 'sine', MID, ['0 4 7 . 9 7 4 .', '5 4 2 . 7 5 4 .', '9 . 12 11 9 7 7 .'], '0 0|-7 -5|-3 -5'),
song('Thiêng liêng', 392, 2.4, 'sine', SLOW, ['7 . 9 7 4 . . .', '14 . 14 11 12 . . .', '9 . 12 11 9 7 4 .'], '0 0|-5 0|5 0')],
};
const trackList = () => TRACKS[meta.style] || TRACKS.plain;
const trackNo = () => Number(meta.tracks?.[meta.style]) || 0;
let music = null, musicTimer = null, beatNo = 0;
      const volume = () => (Number.isFinite(meta.musicVol) ? meta.musicVol : 40) / 100;
      function tone(freq, len, wave, level) {
        const { ctx, master } = music, now = ctx.currentTime;
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = wave; osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(level, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + len);
        osc.connect(gain); gain.connect(master);
        osc.start(now); osc.stop(now + len);
      }
      // Wave sound: low-pass noise swelling slowly
      function makeWaves(ctx, master) {
        const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        buffer.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });
        const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), swell = ctx.createGain(), mix = ctx.createGain();
        const lfo = ctx.createOscillator(), depth = ctx.createGain();
        src.buffer = buffer; src.loop = true; filter.type = 'lowpass'; filter.frequency.value = 500;
        swell.gain.value = 0.09; lfo.frequency.value = 0.12; depth.gain.value = 0.07;
        lfo.connect(depth); depth.connect(swell.gain);
        src.connect(filter); filter.connect(swell); swell.connect(mix); mix.connect(master);
        src.start(); lfo.start();
        return mix;
      }
      // Loudness balance: pre-measured gain per song (key: root/sustain/beat) so songs are equally loud
const GAINS = {"294/0.6/380":0.81,"392/0.45/406":0.99,"262/2/813":0.69,"523/0.18/220":0.78,"330/0.2/406":1.11,"392/0.4/542":0.98,"523/0.7/320":0.71,"349/1.4/542":0.64,"392/2.4/813":0.64,"262/2.2/900":0.6,"262/1.6/542":0.6,"294/0.9/542":0.82,"392/0.5/420":0.9,"523/1.1/542":0.69,"392/0.35/406":1.14,"220/3.5/1400":0.6,"220/2.8/813":0.63,"247/1.5/542":0.74,"165/4/1100":0.52,"165/3.5/813":0.7,"196/2.2/542":0.54,"147/0.8/500":0.88,"147/1.6/542":0.76,"196/0.45/406":1.08};
const trackGain = (tune) => GAINS[`${tune.root}/${tune.len}/${tune.beat}`] || 1;
function playBeat() {
        const extra = trackNo() ? trackList()[trackNo()] : null;
const tune = extra || TUNES[meta.style] || TUNES.plain;
        const note = tune.notes[beatNo % tune.notes.length];
        if (!document.hidden) {
          music.master.gain.value = volume();
          music.waves.gain.value = meta.style === 'ocean' ? 1 : 0;
          if (note !== null) tone(tune.root * 2 ** (note / 12), tune.len, tune.wave, 0.12 * trackGain(tune));
          if (beatNo % 4 === 0) tone((tune.root / 2) * 2 ** ((tune.low ? tune.low[Math.floor(beatNo / 4) % tune.low.length] : tune.notes[0]) / 12), tune.len * 1.5, 'sine', 0.1 * trackGain(tune)); // Bass line
          beatNo++;
        }
        musicTimer = setTimeout(playBeat, tune.beat);
      }
      function startMusic() {
        if (!meta.music || musicTimer) return;
        try {
          if (!music) {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const master = ctx.createGain();
            master.connect(ctx.destination);
            music = { ctx, master, waves: makeWaves(ctx, master) };
          }
          music.ctx.resume();
          playBeat();
        } catch { /* browser blocked audio: ignore */ }
      }
      function stopMusic() { clearTimeout(musicTimer); musicTimer = null; music?.ctx.suspend(); }
      const drawMusic = () => {
$('musicBtn').textContent = meta.music ? '🎵 Đang phát' : '🔇 Tắt';
$('trackSel').innerHTML = trackList().map((t, i) => `<option value="${i}">${t.name || t}</option>`).join('');
$('trackSel').value = String(trackNo());
};
// restart when the song or theme changes
function restartTrack() {
beatNo = 0; drawMusic();
if (musicTimer) { clearTimeout(musicTimer); playBeat(); }
}
function drawLite() {
document.documentElement.classList.toggle('lite', Boolean(meta.lite));
$('liteBtn').textContent = meta.lite ? '✨ Giản lược hiệu ứng: Bật' : '✨ Giản lược hiệu ứng: Tắt';
$('liteBtn').setAttribute('aria-pressed', String(Boolean(meta.lite)));
}
$('liteBtn').addEventListener('click', () => { meta.lite = !meta.lite; persistMeta(); drawLite(); });
drawLite();
$('trackSel').addEventListener('change', (event) => { meta.tracks = { ...meta.tracks, [meta.style]: Number(event.target.value) }; persistMeta(); restartTrack(); });
      $('musicBtn').addEventListener('click', () => { meta.music = !meta.music; persistMeta(); drawMusic(); if (meta.music) startMusic(); else stopMusic(); });
      $('musicVol').value = volume() * 100;
      $('musicVol').addEventListener('input', (event) => { meta.musicVol = Number(event.target.value); persistMeta(); if (music) music.master.gain.value = volume(); });
      // Browsers only allow playback after user interaction: if already on, start on the first click
      document.addEventListener('pointerdown', (event) => { if (!event.target.closest('#musicBtn')) startMusic(); });
      drawMusic();

      /* ---------- Animated theme backgrounds (canvas) ---------- */
      const scene = document.createElement('canvas');
      scene.id = 'scene'; scene.setAttribute('aria-hidden', 'true');
      document.documentElement.appendChild(scene); // Placed outside body so it isn't scaled with the font size
      const pen = scene.getContext && scene.getContext('2d');
      const bits = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random(), v: 0.3 + Math.random() }));
      const still = matchMedia('(prefers-reduced-motion: reduce)');
      const dot = (x, y, r, color) => { pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fillStyle = color; pen.fill(); };
      const glow = (x, y, r, rgb, a) => {
        const g = pen.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
        dot(x, y, r, g);
      };
      const sky = (h, top, bottom) => {
        const g = pen.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, top); g.addColorStop(1, bottom);
        pen.fillStyle = g; pen.fillRect(0, 0, scene.width, h);
      };
      const SCENES = {
// falling peach and apricot blossoms
tet(t, w, h) {
const c = scene.getContext('2d'); c.clearRect(0, 0, w, h);
for (let i = 0; i < 28; i++) {
const x = (i * 173 + Math.sin(t + i) * 30 + w) % w, y = (t * (20 + i % 5 * 8) + i * 89) % (h + 30) - 15, r = 4 + i % 3;
c.save(); c.translate(x, y); c.rotate(t * 0.6 + i); c.fillStyle = i % 2 ? '#ff8fab' : '#ffc928';
for (let k = 0; k < 5; k++) { c.rotate(Math.PI * 0.4); c.beginPath(); c.ellipse(0, r, r * 0.6, r, 0, 0, 7); c.fill(); }
c.restore();
}
},
// drifting pixel clouds, coins and stars
game(t, w, h, dark) {
const c = scene.getContext('2d'); c.clearRect(0, 0, w, h);
c.fillStyle = dark ? 'rgba(150,135,220,.25)' : 'rgba(255,255,255,.85)';
for (let i = 0; i < 6; i++) { const x = ((i * 310 + t * (8 + i * 2)) % (w + 200)) - 120, y = 40 + (i * 137) % (h * 0.8); c.fillRect(x, y, 96, 24); c.fillRect(x + 16, y - 16, 48, 16); c.fillRect(x + 56, y - 8, 24, 8); }
for (let i = 0; i < 14; i++) { const x = (i * 211) % w, y = h - ((t * (14 + i % 4 * 5) + i * 97) % (h + 40)), wide = 3 + Math.abs(Math.sin(t * 2 + i)) * 9; c.fillStyle = i % 3 ? '#ffc83d' : '#ff8fb1'; c.fillRect(x - wide / 2, y, wide, 14); }
},
        ocean(t, w, h, dark) {
          sky(h, dark ? '#0a3550' : '#dff6fd', dark ? '#02101b' : '#66bfdc');
          // Shimmering sun rays
          for (let i = 0; i < 5; i++) {
            const x = w * (i + 0.5) / 5 + Math.sin(t / 3 + i) * 60;
            pen.fillStyle = `rgba(255,255,255,${dark ? 0.035 : 0.13})`;
            pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x + 70, 0); pen.lineTo(x - 90, h); pen.lineTo(x - 260, h); pen.fill();
          }
          // Rising bubbles
          bits.slice(0, 40).forEach((b) => {
            const y = h - ((b.y * h + t * 35 * b.v) % (h + 20));
            pen.beginPath(); pen.arc(b.x * w + Math.sin(t * b.v + b.r * 9) * 12, y, 2 + b.r * 6, 0, 7);
            pen.strokeStyle = 'rgba(255,255,255,.55)'; pen.stroke();
          });
          pen.font = '30px serif';
          // Fish swimming right to left
          ['🐠', '🐟', '🐡', '🐢'].forEach((fish, i) => {
            const x = w + 50 - ((t * (30 + i * 9) + i * w * 0.31) % (w + 100));
            pen.fillText(fish, x, h * (0.25 + i * 0.18) + Math.sin(t + i * 2) * 14);
          });
          [0, 1, 2].forEach((i) => {
            pen.beginPath(); pen.moveTo(0, h);
            for (let x = 0; x <= w + 20; x += 20) pen.lineTo(x, h - 90 + i * 28 + Math.sin(x / 110 + t * (0.9 + i * 0.4) + i * 2) * 16);
            pen.lineTo(w, h); pen.fillStyle = dark ? 'rgba(39,193,230,.12)' : 'rgba(255,255,255,.35)'; pen.fill();
          });
        },
        galaxy(t, w, h, dark) {
          sky(h, dark ? '#070718' : '#f4f0ff', dark ? '#17103a' : '#d9ccff');
          glow(w * 0.2 + Math.sin(t / 11) * 90, h * 0.2, 420, '130,80,255', 0.35);
          glow(w * 0.85, h * 0.8 + Math.cos(t / 13) * 80, 380, '255,80,170', 0.25);
          bits.forEach((b) => {
            const alpha = 0.35 + 0.65 * Math.abs(Math.sin(t * b.v + b.r * 20));
            dot((b.x * w + t * 4 * b.v) % w, b.y * h, 0.5 + b.r * 1.6, dark ? `rgba(255,255,255,${alpha})` : `rgba(118,80,230,${alpha})`);
          });
          const age = t % 6; // A shooting star every 6 seconds
          if (age < 1) {
            const x = w * (0.3 + 0.5 * Math.abs(Math.sin(Math.floor(t / 6) * 7))) - age * 320, y = h * 0.1 + age * 180;
            pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 110, y - 62);
            pen.strokeStyle = dark ? `rgba(255,255,255,${1 - age})` : `rgba(118,80,230,${1 - age})`; pen.lineWidth = 2; pen.stroke(); pen.lineWidth = 1;
          }
        },
        noel(t, w, h, dark) {
          sky(h, dark ? '#0b1f33' : '#e8f4ff', dark ? '#04101c' : '#fdf1ee');
          const lights = ['255,80,80', '80,200,120', '255,200,70'];
          for (let x = 30; x < w; x += 55) glow(x, 10 + Math.abs(Math.sin(x / 170)) * 24, 13, lights[(x - 30) / 55 % 3], 0.5 + 0.45 * Math.sin(t * 2 + x)); // String lights
          // Snow hills
          [[0, 70, dark ? '#1b3550' : '#dbeaf6'], [1, 40, dark ? '#d8e8f5' : '#fff']].forEach(([i, height, color]) => {
            pen.beginPath(); pen.moveTo(0, h);
            for (let x = 0; x <= w + 20; x += 20) pen.lineTo(x, h - height + Math.sin(x / 160 + i * 3) * 18);
            pen.lineTo(w, h); pen.fillStyle = color; pen.fill();
          });
          pen.font = '46px serif';
          [0.03, 0.09, 0.88, 0.94].forEach((x, i) => pen.fillText(i === 2 ? '⛄' : '🎄', x * w, h - 30 - (i % 2) * 12));
          // Falling snow
          bits.forEach((b) => {
            const y = (b.y * h + t * 28 * b.v) % (h + 10);
            dot(b.x * w + Math.sin(t * 0.7 * b.v + b.r * 9) * 18, y, 1 + b.r * 2.8, dark ? 'rgba(255,255,255,.85)' : 'rgba(120,165,210,.6)');
          });
        },
        bar(t, w, h, dark) {
          sky(h, dark ? '#1c120c' : '#fbf3e4', dark ? '#0d0907' : '#efdcbc');
          const lights = ['255,170,60', '255,60,120', '80,200,220'];
          bits.slice(0, 22).forEach((b, i) => glow(b.x * w + Math.sin(t / 4 * b.v + i) * 40, b.y * h, 30 + b.r * 70, lights[i % 3], (dark ? 0.2 : 0.18) * (0.6 + 0.4 * Math.sin(t * b.v + i))));
          bits.slice(30, 75).forEach((b) => dot(b.x * w, h - ((b.y * h + t * 22 * b.v) % h), 1 + b.r * 2.5, dark ? 'rgba(255,210,140,.45)' : 'rgba(196,119,26,.35)'));
          // Blinking hanging lights
          for (let x = 30; x < w; x += 60) {
            const y = 14 + Math.abs(Math.sin(x / 190)) * 26;
            glow(x, y, 14, lights[(x / 30) % 3 | 0], 0.55 + 0.45 * Math.sin(t * 2 + x));
          }
        },
      };
      let lastDraw = 0;
      function animate(now) {
        requestAnimationFrame(animate);
        const draw = isLite() ? null : SCENES[meta.style];
        scene.hidden = !draw;
        if (!draw || now - lastDraw < 33) return; // about 30 fps to save battery
        lastDraw = now;
        if (scene.width !== innerWidth || scene.height !== innerHeight) { scene.width = innerWidth; scene.height = innerHeight; }
        draw(still.matches ? 2 : now / 1000, scene.width, scene.height, document.documentElement.dataset.theme === 'dark');
      }
      if (pen) requestAnimationFrame(animate);

      /* ---------- Language + font size ---------- */
      function applyPrefs() {
        const size = [0.9, 1, 1.15, 1.3].includes(Number(meta.size)) ? Number(meta.size) : 1;
        document.body.style.zoom = size;
        document.body.style.setProperty('--zoom', size);
        $('sizeSel').value = String(size);
        I18N.set(meta.lang);
        $('langSel').value = document.documentElement.lang;
        $('todayLabel').textContent = new Intl.DateTimeFormat(I18N.locale(), { day: '2-digit', month: '2-digit' }).format(today);
      }
      const changePrefs = () => { flushSave(); if (nbTimer) saveNotebook(); applyPrefs(); renderAll(); drawFocus(); route(); };
      $('langSel').addEventListener('change', (event) => { meta.lang = event.target.value; persistMeta(); changePrefs(); });
      $('sizeSel').addEventListener('change', (event) => { meta.size = Number(event.target.value); persistMeta(); changePrefs(); });

      applyPrefs();
      applyTheme();
      renderLabels();
      renderAll();
      drawFocus();
      route();
    })();
