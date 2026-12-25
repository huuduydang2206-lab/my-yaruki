// Firebase accounts + Firestore sync. The app still reads/writes localStorage; the cloud syncs afterwards.
    const ACCOUNT = (() => {
      'use strict';
      const CONFIG = window.FIREBASE_CONFIG;

      const USER_KEY = 'ngay-thang-fb-user';
      const NAMES = ['planner', 'meta', 'habits', 'cards', 'notes', 'money', 'study'];
      const baseKey = (n) => `ngay-thang-${n}-v1`;
      const CHUNK = 200000; // Firestore limits each document to 1 MiB
      const $ = (id) => document.getElementById(id);
      const json = (text, d) => { try { return JSON.parse(text) ?? d; } catch { return d; } };

      // Data namespace: the Firebase account, otherwise the old local one
      const user = json(localStorage.getItem(USER_KEY), null);
      const oldDb = json(localStorage.getItem('ngay-thang-accounts-v1'), { users: [], claimed: false });
      const oldId = sessionStorage.getItem('ngay-thang-session-v1') || localStorage.getItem('ngay-thang-session-v1');
      const oldUser = (oldDb.users || []).find((u) => u.id === oldId);
      const ns = user ? '::fb:' + user.uid : oldUser ? oldUser.ns : oldDb.claimed ? '::guest' : '';
      const key = (base) => base + ns;
      const local = (n) => localStorage.getItem(key(baseKey(n)));

      // After writing downloaded data, block the app from overwriting it with the old copy while reloading
      let frozen = false;
      const realSet = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (frozen && this === localStorage && NAMES.some((n) => key(baseKey(n)) === k)) return;
        realSet.call(this, k, v);
      };

      const fb = window.firebase && firebase.auth && firebase.firestore ? firebase : null;
      let auth = null, store = null;
      if (fb && CONFIG) { fb.initializeApp(CONFIG); auth = fb.auth(); store = fb.firestore(); }

      /* ---------- Sync ---------- */
      const SYNC_KEY = 'ngay-thang-sync' + ns; // fingerprint of the last synced copy
      let synced = json(localStorage.getItem(SYNC_KEY), {});
      const sign = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return s.length + ':' + (h >>> 0); };
      const mark = (n, h) => { synced[n] = h; localStorage.setItem(SYNC_KEY, JSON.stringify(synced)); };
      const remote = {}; // info stored in the cloud
      const incoming = {}; // data waiting to be applied
      let ready = false, busy = false, stopped = false;
      const status = (t) => { const el = $('accSync'); if (el) el.textContent = t; };
      const col = () => store.collection('users').doc(user.uid).collection('data');

      // Edited on both devices: merge by item id / by day; `win` takes priority on conflicts
      function merge(other, win) {
        const a = json(other, null), b = json(win, null);
        if (a === null) return win;
        if (b === null) return other;
        if (Array.isArray(a) && Array.isArray(b)) {
          const map = new Map();
          [...a, ...b].forEach((x) => map.set(x && x.id ? x.id : JSON.stringify(x), x));
          return JSON.stringify([...map.values()]);
        }
        return JSON.stringify({ ...a, ...b });
      }

      async function pull(n) {
        const info = remote[n];
        const parts = await Promise.all(Array.from({ length: info.n }, (_, i) => col().doc(n).collection('chunks').doc(String(i)).get({ source: 'server' })));
        const text = parts.map((p) => (p.data() || {}).s || '').join('');
        if (sign(text) !== info.hash) return; // another device is writing, wait for the next update
        const mine = local(n);
        if (mine === text) { delete incoming[n]; mark(n, info.hash); return; }
        const changedHere = mine !== null && sign(mine) !== synced[n];
        let value = text;
        // A new device (never synced) prefers the cloud copy
        if (changedHere) value = synced[n] ? merge(text, mine) : merge(mine, text);
        incoming[n] = { value, hash: info.hash };
      }

      async function push(n, text) {
        const count = Math.ceil(text.length / CHUNK) || 1, hash = sign(text), ref = col().doc(n);
        const batch = store.batch();
        for (let i = 0; i < count; i++) batch.set(ref.collection('chunks').doc(String(i)), { s: text.slice(i * CHUNK, (i + 1) * CHUNK) });
        for (let i = count; i < ((remote[n] || {}).n || 0); i++) batch.delete(ref.collection('chunks').doc(String(i)));
        batch.set(ref, { n: count, hash });
        await batch.commit();
        remote[n] = { n: count, hash };
        mark(n, hash);
      }

      const typing = () => {
        const el = document.activeElement;
        return !!document.querySelector('dialog[open]') || (!!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)));
      };

      async function tick() {
        if (!ready || busy || stopped) return;
        busy = true;
        try {
          if (Object.keys(incoming).length) {
            if (typing() && !document.hidden) { status('☁️ Có dữ liệu mới, sẽ cập nhật khi bạn gõ xong'); return; }
            window.dispatchEvent(new Event('pagehide')); // let the app save unfinished edits
            for (const n of Object.keys(incoming)) await pull(n); // merge again with what was just saved
            const entries = Object.entries(incoming);
            if (entries.length) {
              entries.forEach(([n, x]) => { realSet.call(localStorage, key(baseKey(n)), x.value); mark(n, x.hash); });
              frozen = true;
              location.reload();
              return;
            }
          }
          for (const n of NAMES) {
            const text = local(n);
            if (text === null || incoming[n] || sign(text) === synced[n]) continue;
            status('☁️ Đang đồng bộ…');
            await push(n, text);
          }
          status('✅ Đã đồng bộ');
        } catch (error) {
          status(error.code === 'permission-denied' ? '⚠️ Firestore từ chối: kiểm tra Rules' : '⚠️ Chưa đồng bộ được, sẽ thử lại');
          console.error(error);
        } finally { busy = false; }
      }

      let unsubscribe = null;
      function startSync() {
        if (unsubscribe) return;
        status('☁️ Đang kết nối…');
        unsubscribe = col().onSnapshot({ includeMetadataChanges: true }, async (snap) => {
          if (snap.metadata.fromCache || snap.metadata.hasPendingWrites || stopped) return;
          snap.forEach((d) => { remote[d.id] = d.data(); });
          try {
            for (const n of NAMES) if (remote[n] && remote[n].hash !== synced[n]) await pull(n);
            ready = true; // push only after the cloud has been read
            tick();
          } catch (error) { console.error(error); status('⚠️ Không tải được dữ liệu'); unsubscribe(); unsubscribe = null; setTimeout(startSync, 5000); }
        }, (error) => {
          console.error(error);
          status(error.code === 'permission-denied' ? '⚠️ Firestore từ chối: kiểm tra Rules' : '⚠️ Mất kết nối đồng bộ');
        });
        setInterval(tick, 3000);
        document.addEventListener('visibilitychange', tick);
      }

      /* ---------- Sign-in ---------- */
      const TITLES = { login: 'Đăng nhập', register: 'Tạo tài khoản', password: 'Đổi mật khẩu', delete: 'Xóa tài khoản' };
      const SUBMIT = { login: 'Đăng nhập', register: 'Đăng ký', password: 'Lưu mật khẩu', delete: 'Xóa vĩnh viễn' };
      const ERRORS = {
        'auth/email-already-in-use': 'Email này đã có tài khoản.',
        'auth/invalid-email': 'Email không hợp lệ.',
        'auth/invalid-credential': 'Sai email hoặc mật khẩu.',
        'auth/invalid-login-credentials': 'Sai email hoặc mật khẩu.',
        'auth/wrong-password': 'Sai mật khẩu.',
        'auth/user-not-found': 'Sai email hoặc mật khẩu.',
        'auth/weak-password': 'Mật khẩu quá yếu.',
        'auth/too-many-requests': 'Thử quá nhiều lần, hãy đợi một lát.',
        'auth/network-request-failed': 'Không có kết nối mạng.',
        'auth/operation-not-allowed': 'Chưa bật Email/Password trong Firebase Console.'
      };
      let mode = 'login', working = false;
      const fail = (t) => { $('accError').textContent = t; };
      const hasData = () => NAMES.some((n) => n !== 'meta' && !['{}', '[]', null].includes(local(n)));

      function show(next) {
        mode = next;
        const entry = mode === 'login' || mode === 'register';
        $('accForm').reset();
        fail('');
        $('accTitle').textContent = TITLES[mode];
        $('accSubmit').textContent = SUBMIT[mode];
        $('accUserRow').hidden = !entry;
        $('accOldRow').hidden = mode !== 'password';
        $('accPwRow').hidden = false;
        $('accPw2Row').hidden = mode !== 'register' && mode !== 'password';
        $('accPwLabel').textContent = mode === 'password' ? 'Mật khẩu mới' : 'Mật khẩu';
        $('accPw').autocomplete = mode === 'register' || mode === 'password' ? 'new-password' : 'current-password';
        $('accClaimRow').hidden = !entry || !!user || !hasData();
        $('accClaim').checked = mode === 'register';
        $('accRememberRow').hidden = !entry;
        $('accForgot').hidden = mode !== 'login';
        $('accSwitch').hidden = !entry;
        $('accSwitch').textContent = mode === 'login' ? 'Chưa có tài khoản? Đăng ký' : 'Đã có tài khoản? Đăng nhập';
        $('accClose').textContent = entry && !user ? 'Dùng không cần tài khoản' : 'Hủy';
        if (!$('accDlg').open) $('accDlg').showModal();
      }

      function enter(account, claim) {
        const target = '::fb:' + account.uid;
        if (claim) {
          NAMES.forEach((n) => {
            const text = local(n);
            if (text === null) return;
            const existing = localStorage.getItem(baseKey(n) + target);
            localStorage.setItem(baseKey(n) + target, existing === null ? text : merge(text, existing));
          });
          localStorage.removeItem('ngay-thang-sync' + target);
          if (!ns) realSet.call(localStorage, 'ngay-thang-accounts-v1', JSON.stringify({ ...oldDb, claimed: true }));
        }
        localStorage.setItem(USER_KEY, JSON.stringify({ uid: account.uid, email: account.email }));
        location.reload();
      }

      async function submit() {
        if (!auth) return fail('Không tải được Firebase. Hãy kiểm tra mạng rồi tải lại trang.');
        const email = $('accUser').value.trim(), pw = $('accPw').value;
        const persistence = $('accRemember').checked ? fb.auth.Auth.Persistence.LOCAL : fb.auth.Auth.Persistence.SESSION;
        if (mode !== 'delete' && pw.length < 6) return fail('Mật khẩu cần ít nhất 6 ký tự.');
        if ((mode === 'register' || mode === 'password') && pw !== $('accPw2').value) return fail('Hai mật khẩu không khớp.');
        if (mode === 'login' || mode === 'register') {
          const claim = !$('accClaimRow').hidden && $('accClaim').checked;
          await auth.setPersistence(persistence);
          const result = await (mode === 'login' ? auth.signInWithEmailAndPassword(email, pw) : auth.createUserWithEmailAndPassword(email, pw));
          return enter(result.user, claim);
        }
        const me = auth.currentUser;
        if (!me) return show('login');
        await me.reauthenticateWithCredential(fb.auth.EmailAuthProvider.credential(me.email, mode === 'password' ? $('accOld').value : pw));
        if (mode === 'password') { await me.updatePassword(pw); $('accDlg').close(); return; }
        stopped = true;
        if (unsubscribe) unsubscribe();
        try {
          for (const n of NAMES) {
            const ref = col().doc(n);
            const chunks = await ref.collection('chunks').get({ source: 'server' });
            for (const c of chunks.docs) await c.ref.delete();
            await ref.delete();
          }
          await me.delete();
        } catch (error) { stopped = false; unsubscribe = null; startSync(); throw error; }
        forget();
      }

      // delete the local copy of the signed-in account
      function forget() {
        frozen = true;
        NAMES.forEach((n) => localStorage.removeItem(key(baseKey(n))));
        localStorage.removeItem(SYNC_KEY);
        localStorage.removeItem(USER_KEY);
        location.reload();
      }

      async function logout() {
        const unsynced = NAMES.some((n) => local(n) !== null && sign(local(n)) !== synced[n]);
        if (unsynced && !confirm(I18N.t('Còn thay đổi chưa đồng bộ. Vẫn đăng xuất? (Bản trên máy này được giữ lại.)'))) return;
        stopped = true;
        if (auth) await auth.signOut();
        if (!unsynced) return forget();
        localStorage.removeItem(USER_KEY);
        location.reload();
      }

      $('accForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        if (working) return;
        working = true;
        fail('');
        try { await submit(); }
        catch (error) { console.error(error); fail(ERRORS[error.code] || 'Không thực hiện được (' + (error.code || error.message) + ').'); }
        finally { working = false; }
      });
      $('accForgot').addEventListener('click', async () => {
        const email = $('accUser').value.trim();
        if (!auth || !email) return fail('Nhập email trước rồi bấm lại.');
        try { await auth.sendPasswordResetEmail(email); fail('Nếu email đã đăng ký, thư đặt lại mật khẩu sẽ được gửi.'); }
        catch (error) { fail(ERRORS[error.code] || 'Không gửi được thư.'); }
      });
      $('accSwitch').addEventListener('click', () => show(mode === 'login' ? 'register' : 'login'));
      $('accClose').addEventListener('click', () => {
        if (!user) sessionStorage.setItem('ngay-thang-guest', '1');
        $('accDlg').close();
      });
      $('accDlg').addEventListener('keydown', (event) => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); $('accClose').click(); } });
      $('accDlg').addEventListener('cancel', (event) => event.preventDefault());

      $('accName').textContent = user ? user.email.split('@')[0] : 'Khách';
      if (user) $('accName').setAttribute('data-user', '');
      $('accLoginBtn').textContent = user ? '🔁 Đổi tài khoản' : '🔑 Đăng nhập / Đăng ký';
      $('accLoginBtn').hidden = !!user; // sign out first to switch accounts
      ['accPassBtn', 'accLogoutBtn', 'accDeleteBtn'].forEach((id) => { $(id).hidden = !user; });
      $('accLoginBtn').addEventListener('click', () => show('login'));
      $('accPassBtn').addEventListener('click', () => show('password'));
      $('accDeleteBtn').addEventListener('click', () => show('delete'));
      $('accLogoutBtn').addEventListener('click', logout);
      $('accMenu').addEventListener('click', (event) => { if (event.target.closest('button')) { $('accMenu').hidden = true; $('accBtn').setAttribute('aria-expanded', 'false'); } });
      window.addEventListener('storage', (event) => { if (event.key === USER_KEY || event.key === null) location.reload(); });

      if (user) {
        if (!auth) setTimeout(() => status('📴 Ngoại tuyến'), 0);
        else auth.onAuthStateChanged((current) => {
          if (current && current.uid === user.uid) setTimeout(startSync, 0);
          else if (!working && !stopped) { status('⚠️ Hãy đăng nhập lại để đồng bộ'); show('login'); $('accUser').value = user.email; }
        });
      } else if (sessionStorage.getItem('ngay-thang-guest') !== '1') {
        setTimeout(() => show('login'), 0);
      }

      return { key, user, auth, store };
    })();
