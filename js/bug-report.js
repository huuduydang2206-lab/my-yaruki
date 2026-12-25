// Bug report page: sends the description and images to Google Apps Script (see bug-report.gs)
(() => {
  // Paste the web app URL (ending in /exec) between the quotes
  const ENDPOINT = '';
  const MAX = 3;
  const $ = (id) => document.getElementById(id);
  let images = [], from = 'lich', busy = false;
  const say = (text, bad) => { $('bugStatus').textContent = text; $('bugStatus').classList.toggle('bad', !!bad); };

  $('bugBtn').addEventListener('click', () => { location.hash = 'bao-loi'; });
  window.addEventListener('hashchange', (e) => {
    const old = new URL(e.oldURL).hash.slice(1);
    if (location.hash === '#bao-loi' && old !== 'bao-loi') { from = old || 'lich'; say(''); }
  });

  // Shrink images (longest side max 1600px) for faster upload and to stay within limits
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
      img.src = url;
    });
  }

  function preview() {
    $('bugPreview').replaceChildren(...images.map((src, i) => {
      const li = document.createElement('li'), img = document.createElement('img'), x = document.createElement('button');
      img.src = src; img.alt = '';
      x.type = 'button'; x.className = 'delete-btn'; x.textContent = '×'; x.setAttribute('aria-label', 'Bỏ ảnh');
      x.addEventListener('click', () => { if (!busy) { images.splice(i, 1); preview(); } });
      li.append(img, x);
      return li;
    }));
  }

  $('bugFiles').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    say('');
    if (images.length + files.length > MAX) say('Chỉ đính kèm được tối đa 3 ảnh.', true);
    for (const file of files) {
      try {
        const data = await shrink(file);
        if (images.length < MAX) images.push(data);
      } catch { say('Không đọc được ảnh này, hãy chọn ảnh JPG hoặc PNG.', true); }
    }
    preview();
  });

  $('bugForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const title = $('bugTitle').value.trim(), description = $('bugDesc').value.trim();
    if (!title || !description) return say('Nhập tiêu đề và mô tả lỗi.', true);
    if (!$('bugEmail').checkValidity()) return say('Email chưa hợp lệ.', true);
    if (!ENDPOINT) return say('Chức năng gửi chưa được cài đặt.', true);
    busy = true; $('bugSend').disabled = true; say('Đang gửi…');
    const root = document.documentElement;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 45000);
    try {
      // No headers, so the browser sends no preflight request (Apps Script doesn't support it)
      const res = await fetch(ENDPOINT, {
        method: 'POST', signal: stop.signal,
        body: JSON.stringify({
          title, description, email: $('bugEmail').value.trim(), website: $('bugTrap').value, images,
          info: { page: from, lang: root.lang, style: root.dataset.style || 'plain', screen: `${innerWidth}x${innerHeight}`, browser: navigator.userAgent },
        }),
      });
      if (!(await res.json()).ok) throw new Error('server');
      $('bugForm').reset(); images = []; preview();
      say('Đã gửi báo lỗi. Cảm ơn bạn!');
    } catch {
      say('Chưa gửi được. Kiểm tra mạng rồi thử lại.', true); // keep what was typed
    } finally {
      clearTimeout(timer); busy = false; $('bugSend').disabled = false;
    }
  });
})();
