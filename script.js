const LEAD_ENDPOINT = 'https://lead-relay.leestygpt.workers.dev/lead/56KX752SR7';

// Add the label of the published link, never raw visitor parameters.
function withChecklistSource(lead) {
  if (typeof URLSearchParams !== 'function') return lead;
  const params = new URLSearchParams(location.search);
  const one = key => params.getAll(key).length === 1 ? params.get(key) : '';
  if (one('utm_campaign') !== 'start27') return lead;
  const labels = new Map([
    ["max_1/channel", "MAX · Хайлайты · Журнал про инфобиз и edtech"],
    ["max_2/channel", "MAX · Андрей Галаев · CRM Битрикс24"],
    ["max_3/channel", "MAX · B2B Маркетинг: от хаоса к системе"],
    ["max_4/channel", "MAX · Сообщество предпринимателей"],
    ["qr/offline", "QR-код"],
    ["vk/post", "ВКонтакте"],
    ["partner/referral", "Партнёр"],
    ["maps/profile", "Карты"],
    ["message/reply", "Личное сообщение"],
    ["checklist/referral", "Памятка без метки площадки"]
  ]);
  const channel = labels.get(one('utm_source') + '/' + one('utm_medium'));
  return channel ? { ...lead, 'Метка источника': channel } : lead;
}

(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  /* стыки по скроллу */
  const sec = $('#joints'), joint = $('#joint'), stops = $$('#stops li'), pins = $('#pins');
  stops.forEach(() => pins.appendChild(document.createElement('i')));
  let cur = -1;
  const draw = () => {
    const r = sec.getBoundingClientRect();
    const p = Math.max(0, Math.min(.9999, -r.top / (r.height - innerHeight)));
    const x = p * stops.length, i = Math.floor(x), local = x - i;
    const close = Math.min(1, local / .6);
    joint.style.setProperty('--g', Math.pow(1 - close, 2).toFixed(4));
    joint.classList.toggle('is-on', close >= 1);
    [...pins.children].forEach((d, n) => d.classList.toggle('is-done', n < i || (n === i && close >= 1)));
    if (i !== cur) {
      cur = i;
      stops.forEach((s, n) => s.classList.toggle('is-cur', n === i));
      $('#jFrom').textContent = stops[i].dataset.from;
      $('#jTo').textContent = stops[i].dataset.to;
    }
  };
  addEventListener('scroll', draw, { passive: true });
  addEventListener('resize', draw);
  draw();

  /* щит услуг */
  const boxes = $$('#ports input');
  const rub = n => n.toLocaleString('ru-RU') + ' ₽';
  let shown = 0, raf;
  const picked = () => boxes.filter(b => b.checked);
  const render = () => {
    const list = picked();
    const total = list.reduce((s, b) => s + +b.value, 0);
    $('#chain').replaceChildren(...(list.length ? list.map(b => b.dataset.name) : ['Пока пусто. Включите хотя бы одну строку.'])
      .map(t => Object.assign(document.createElement('li'), { textContent: t })));
    cancelAnimationFrame(raf);
    const from = shown, t0 = performance.now();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = t => {
      const k = still ? 1 : Math.max(0, Math.min(1, (t - t0) / 500));
      shown = Math.round(from + (total - from) * (1 - Math.pow(1 - k, 3)));
      $('#sum').textContent = rub(shown);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  boxes.forEach(b => b.addEventListener('change', render));
  render();

  $('#toForm').addEventListener('click', () => {
    const list = picked();
    if (list.length) $('#msg').value = 'Интересует: ' + list.map(b => b.dataset.name).join('; ') +
      '. Сумма по прайсу: ' + rub(list.reduce((s, b) => s + +b.value, 0));
  });

  /* форма */
  const form = $('#leadForm'), note = $('#formNote');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (data._gotcha) return;
    if (!data.name.trim() || !data.phone.trim()) { note.textContent = 'Заполните имя и контакт'; return; }
    if (!data.consent) { note.textContent = 'Отметьте согласие на обработку данных'; return; }
    delete data.consent; delete data._gotcha;
    const btn = form.querySelector('button');
    btn.disabled = true;
    note.textContent = 'Отправляем…';
    try {
      const res = await fetch(LEAD_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(withChecklistSource(data)) });
      if (!res.ok) throw new Error(res.status);
      note.textContent = 'Заявка отправлена. Дима ответит вам по указанному контакту.';
      form.reset();
    } catch {
      note.textContent = 'Заявка не отправилась. Напишите в Telegram: @dymbabenko';
    } finally {
      btn.disabled = false;
    }
  });
})();
