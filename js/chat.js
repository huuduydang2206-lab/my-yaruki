// Announcement board: any signed-in user can read; only ADMINs (with an admins/{uid} document) can post and delete.
// Hiding the compose form is only UI; real permissions are enforced by firestore.rules.
(() => {
  const { user, auth, store } = ACCOUNT;
  const $ = (id) => document.getElementById(id);
  const MAX = 700000; // a Firestore document is at most about 1 MB
  let stop = null, admin = false, busy = false, docs = [];
  const say = (text) => { $('chatStatus').textContent = text; };

  $('chatLogin').addEventListener('click', () => $('accLoginBtn').click());
  RICH_EDITOR.attach($('annBox'), $('annBody'));

  function render() {
    $('annForm').hidden = !admin;
    $('annList').replaceChildren(...docs.map((doc) => {
      const m = doc.data({ serverTimestamps: 'estimate' });
      const li = document.createElement('li'), time = document.createElement('small'), body = document.createElement('div');
      li.className = 'ann';
      if (admin) {
        const x = document.createElement('button');
        x.type = 'button'; x.className = 'delete-btn'; x.textContent = '×'; x.setAttribute('aria-label', 'Xóa');
        x.addEventListener('click', () => { if (confirm(I18N.t('Xóa thông báo này?'))) doc.ref.delete().catch(console.error); });
        li.append(x);
      }
      if (m.title) {
        const title = document.createElement('h3');
        title.className = 'ann-title'; title.textContent = m.title;
        li.append(title);
      }
      time.className = 'ann-time';
      time.textContent = m.at ? m.at.toDate().toLocaleString(I18N.locale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      body.className = 'ann-body';
      body.innerHTML = RICH_EDITOR.clean(m.html); // always sanitize again before displaying
      li.append(time, body);
      return li;
    }));
    if (!docs.length) { const li = document.createElement('li'); li.className = 'hint'; li.textContent = 'Chưa có thông báo nào.'; $('annList').append(li); }
  }

  function listen() {
    if (stop) return;
    let unsub = null;
    const off = auth.onAuthStateChanged((current) => {
      if (unsub || !current || current.uid !== user.uid || location.hash !== '#chat') return;
      store.collection('admins').doc(user.uid).get().then((d) => { admin = d.exists; render(); }).catch(console.error);
      unsub = store.collection('announcements').orderBy('at', 'desc').limit(30).onSnapshot(
        (snap) => { docs = snap.docs; say(''); render(); },
        (error) => { console.error(error); say('Không tải được thông báo. Kiểm tra mạng và Firestore Rules.'); });
    });
    stop = () => { if (unsub) unsub(); off(); stop = null; };
  }

  // Connect only while the page is open, to save reads
  function route() {
    if (location.hash !== '#chat') { if (stop) stop(); return; }
    $('chatGuest').hidden = !!user;
    $('chatRoom').hidden = !user;
    if (user && auth && store) listen();
    else if (user) say('Không tải được thông báo. Kiểm tra mạng và Firestore Rules.');
  }

  $('annForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !admin || !store) return;
    const title = $('annTitle').value.trim(), html = RICH_EDITOR.clean($('annBody').innerHTML).normalize('NFC');
    if (!$('annBody').textContent.trim() && !$('annBody').querySelector('img')) return $('annBody').focus();
    if (html.length > MAX) return say('Nội dung quá lớn, hãy bớt ảnh.');
    busy = true; $('annSend').disabled = true; say('');
    try {
      await store.collection('announcements').add({ uid: user.uid, title, html, at: firebase.firestore.FieldValue.serverTimestamp() });
      $('annForm').reset(); $('annBody').innerHTML = '';
    } catch (error) {
      console.error(error);
      say('Chưa đăng được, hãy thử lại.'); // keep the content being written
    } finally { busy = false; $('annSend').disabled = false; }
  });

  window.addEventListener('hashchange', route);
  route();
})();
