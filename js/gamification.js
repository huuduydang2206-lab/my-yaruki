// Game theme UI: level and coins are computed from existing data, data is not modified
(() => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(ACCOUNT.key(k))) || d; } catch { return d; } };
  const tabs = document.querySelector('.tab').parentElement;
  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.innerHTML = '<span class="lv"></span><span class="xp"><i></i><span></span></span><span class="coin" title="Xu"></span><span class="today" title="Nhiệm vụ hôm nay"></span>';
  tabs.before(hud);
  let level = null;
  function update() {
    if (document.documentElement.dataset.style !== 'game') return;
    const days = read('ngay-thang-planner-v1', {}), habits = read('ngay-thang-habits-v1', []), study = read('ngay-thang-study-v1', []);
    let done = 0, checks = 0, minutes = 0;
    Object.values(days).forEach((d) => (d?.tasks || []).forEach((t) => { if (t.done) done++; }));
    habits.forEach((h) => { checks += Object.values(h.days || {}).filter(Boolean).length; });
    study.forEach((s) => Object.values(s.logs || {}).forEach((v) => { minutes += Number(v) || 0; }));
    const xp = done * 10 + checks * 5 + Math.floor(minutes / 5), now = Math.floor(xp / 100) + 1;
    const d = new Date(), key = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
    const today = days[key]?.tasks || [];
    hud.querySelector('.lv').textContent = `⭐ Lv.${now}`;
    hud.querySelector('.xp i').style.width = `${xp % 100}%`;
    hud.querySelector('.xp span').textContent = `${xp % 100} / 100 XP`;
    hud.querySelector('.coin').textContent = `🪙 ${done * 5 + checks * 2}`;
    hud.querySelector('.today').textContent = `🎯 ${today.filter((t) => t.done).length}/${today.length}`;
    if (level !== null && now > level) { hud.classList.remove('up'); void hud.offsetWidth; hud.classList.add('up'); }
    level = now;
  }
  setInterval(update, 1500);
  new MutationObserver(update).observe(document.documentElement, { attributeFilter: ['data-style'] });
  update();
})();
