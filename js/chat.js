// Chat chung: tin nhắn lưu ở Firestore, quyền truy cập do firestore.rules quyết định
(() => {
  const { user, auth, store } = ACCOUNT;
  const $ = (id) => document.getElementById(id);
  const NAME_KEY = ACCOUNT.key('ngay-thang-chat-name');
  let stop = null, admin = false, lastSent = 0, docs = [], replyTo = null;
  const say = (text) => { $('chatStatus').textContent = text; };

  $('chatName').value = localStorage.getItem(NAME_KEY) || '';
  $('chatLogin').addEventListener('click', () => $('accLoginBtn').click());

  // Trích dẫn được dựng từ chính tin gốc (chỉ lưu mã tin), nên không ai bịa được lời người khác
  function quoteOf(id) {
    const doc = docs.find((d) => d.id === id), box = document.createElement('button');
    box.type = 'button'; box.className = 'chat-quote';
    if (!doc) { box.textContent = 'Tin nhắn đã xóa hoặc quá cũ'; box.disabled = true; return box; }
    const m = doc.data(), who = document.createElement('span'), text = document.createElement('span');
    who.className = 'chat-who'; who.textContent = m.name;
    text.className = 'chat-text'; text.textContent = m.text;
    box.append(who, text);
    box.addEventListener('click', () => {
      const el = [...$('chatList').children].find((li) => li.dataset.id === id);
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    });
    return box;
  }

  function setReply(id) {
    const doc = docs.find((d) => d.id === id);
    replyTo = doc ? id : null;
    $('chatReply').hidden = !doc;
    if (!doc) return;
    $('chatReplyName').textContent = doc.data().name;
    $('chatReplyText').textContent = doc.data().text;
  }

  function render() {
    const list = $('chatList');
    const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60 || !list.querySelector('.chat-msg');
    list.replaceChildren(...docs.map((doc) => {
      const m = doc.data({ serverTimestamps: 'estimate' });
      const li = document.createElement('li'), who = document.createElement('small'), text = document.createElement('p');
      li.className = 'chat-msg' + (m.uid === user.uid ? ' mine' : '');
      who.className = 'chat-who'; text.className = 'chat-text';
      // Mã 4 ký tự giúp phân biệt hai người đặt trùng biệt danh
      who.textContent = `${m.name} #${String(m.uid).slice(0, 4)} · ${m.at ? m.at.toDate().toLocaleString(document.documentElement.lang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}`;
      text.textContent = m.text; // chỉ hiện chữ thuần, không chạy HTML
      li.dataset.id = doc.id;
      li.append(who);
      if (m.replyTo) li.append(quoteOf(m.replyTo));
      const acts = document.createElement('div'), reply = document.createElement('button');
      acts.className = 'chat-acts';
      reply.type = 'button'; reply.textContent = '↩ Trả lời';
      reply.addEventListener('click', () => { setReply(doc.id); $('chatInput').focus(); });
      acts.append(reply);
      li.append(text, acts);
      if (admin || m.uid === user.uid) {
        const x = document.createElement('button');
        x.type = 'button'; x.textContent = 'Xóa'; x.setAttribute('aria-label', 'Xóa tin nhắn');
        x.addEventListener('click', () => { if (confirm(I18N.t('Xóa tin nhắn này?'))) doc.ref.delete().catch(console.error); });
        acts.append(x);
      }
      return li;
    }));
    if (!docs.length) { const li = document.createElement('li'); li.className = 'hint'; li.textContent = 'Chưa có tin nhắn nào. Hãy nói xin chào!'; list.append(li); }
    if (replyTo && !docs.some((d) => d.id === replyTo)) setReply(null);
    if (atBottom) list.scrollTop = list.scrollHeight;
  }

  function listen() {
    if (stop) return;
    const off = auth.onAuthStateChanged((current) => {
      if (!current || current.uid !== user.uid || location.hash !== '#chat') return;
      store.collection('admins').doc(user.uid).get().then((d) => { admin = d.exists; if (docs.length) render(); }).catch(() => {});
      const unsub = store.collection('chat').orderBy('at', 'desc').limit(100).onSnapshot(
        (snap) => { docs = snap.docs.slice().reverse(); say(''); render(); },
        (error) => { console.error(error); say('Không tải được chat. Kiểm tra mạng và Firestore Rules.'); });
      stop = () => { unsub(); off(); stop = null; };
    });
    if (!stop) stop = () => { off(); stop = null; };
  }

  // Chỉ kết nối khi đang mở trang Chat, để đỡ tốn lượt đọc
  function route() {
    if (location.hash !== '#chat') { if (stop) stop(); return; }
    const ready = !!(user && auth && store);
    $('chatGuest').hidden = !!user;
    $('chatRoom').hidden = !user;
    if (ready) listen();
    else if (user) say('Không tải được chat. Kiểm tra mạng và Firestore Rules.');
  }

  $('chatReplyCancel').addEventListener('click', () => setReply(null));
  $('chatInput').addEventListener('keydown', (e) => { if (e.key === 'Escape') setReply(null); });

  // Điện thoại: vuốt tin nhắn sang phải để trả lời
  let drag = null;
  const list = $('chatList');
  list.addEventListener('touchstart', (e) => {
    const li = e.target.closest('.chat-msg'), t = e.touches[0];
    drag = li && e.touches.length === 1 ? { li, x: t.clientX, y: t.clientY, dx: 0 } : null;
  }, { passive: true });
  list.addEventListener('touchmove', (e) => {
    if (!drag) return;
    const dx = e.touches[0].clientX - drag.x, dy = e.touches[0].clientY - drag.y;
    drag.dx = Math.abs(dx) > Math.abs(dy) ? Math.max(0, Math.min(dx, 80)) : 0;
    drag.li.style.transform = drag.dx ? `translateX(${drag.dx}px)` : '';
  }, { passive: true });
  const drop = (e) => {
    if (!drag) return;
    drag.li.style.transform = '';
    if (e.type === 'touchend' && drag.dx >= 50) { setReply(drag.li.dataset.id); $('chatInput').focus(); }
    drag = null;
  };
  list.addEventListener('touchend', drop);
  list.addEventListener('touchcancel', drop);

  $('chatForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = $('chatName').value.trim(), text = $('chatInput').value.trim();
    if (!name || !text || !store) return;
    if (Date.now() - lastSent < 3500) return say('Bạn gửi hơi nhanh, đợi vài giây nhé.');
    lastSent = Date.now();
    localStorage.setItem(NAME_KEY, name);
    const answered = replyTo;
    $('chatInput').value = ''; setReply(null); say('');
    try {
      const msg = store.collection('chat').doc(), at = firebase.firestore.FieldValue.serverTimestamp();
      const batch = store.batch();
      batch.set(store.collection('chatLast').doc(user.uid), { id: msg.id, at });
      batch.set(msg, { uid: user.uid, name, text, at, ...(answered && { replyTo: answered }) });
      $('chatList').scrollTop = $('chatList').scrollHeight;
      await batch.commit();
    } catch (error) {
      console.error(error);
      if (!$('chatInput').value) $('chatInput').value = text; // trả lại nội dung để gửi lại
      lastSent = 0;
      if (answered) setReply(answered);
      say('Chưa gửi được, hãy thử lại.');
    }
  });

  window.addEventListener('hashchange', route);
  route();
})();
