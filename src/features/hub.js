// City hub (key \): jobs, shop, property and metro in one menu. [ and ] move, . chooses.
import { CHAPTERS, FARE, GOODS, JOBS, STATIONS, chapterFor, stars, normalizeJobCount, normalizeOwnedGoods, normalizeJobStars, normalizeJobBestTime, wrapMenuCursor } from './job-data.js';
import { startMission, stepMission, nextPoint } from './mission-logic.js';
import { distance, fa, panel, where } from './kit.js';

export function create(game) {
  const { THREE, scene, player, save, shared, toast, onKey, chip } = game;
  const box = panel(game);
  box.style.width = '380px';
  const tracker = chip();
  tracker.hidden = true;
  const group = new THREE.Group();
  const marker = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.16, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffa62b }));
  marker.rotation.x = Math.PI / 2;
  marker.visible = false;
  group.add(marker);
  scene.add(group);
  shared.objects = { ...shared.objects, job: group };

  let cursor = 0, active = null, run = null, wait = 0, income = 0, night = false, weather = 'clear';
  const storedDone = save.get('jobs-done', 0);
  let completedJobs = normalizeJobCount(storedDone);
  if (completedJobs !== storedDone) save.set('jobs-done', completedJobs);
  const storedGoods = save.get('goods', []);
  let ownedGoods = normalizeOwnedGoods(storedGoods);
  if (JSON.stringify(ownedGoods) !== JSON.stringify(storedGoods)) save.set('goods', ownedGoods);
  const done = () => completedJobs;
  const owned = () => ownedGoods;

  const rows = () => [
    ...(active ? [{ label: '✖ لغو کار فعلی', act: () => stop('کار لغو شد') }] : []),
    ...JOBS.map((job) => ({
      label: `💼 ${job.title} · ${fa(job.cash)} سکه ${'★'.repeat(normalizeJobStars(save.get('job-' + job.id, 0)))}`,
      act: () => start(job)
    })),
    ...GOODS.map((item) => ({
      label: `🛒 ${item.title} · ${fa(item.price)}${owned().includes(item.id) ? ' ✅' : ''}`,
      act: () => buy(item)
    })),
    ...STATIONS.map((station) => ({ label: `🚇 ${station.title} · ${fa(FARE)}`, act: () => ride(station) }))
  ];

  function render() {
    const list = rows();
    cursor = wrapMenuCursor(cursor, list.length);
    const chapter = chapterFor(done());
    const next = CHAPTERS[chapter];
    const first = Math.max(0, Math.min(cursor - 4, list.length - 9));
    box.textContent = [
      `سکه: ${fa(shared.wallet?.balance ?? 0)} · کار انجام‌شده: ${fa(done())}`,
      next ? `${next[0]} — ${next[1]} (${fa(done())}/${fa(next[2])})` : 'داستان کامل شد 🎉',
      ...list.slice(first, first + 9).map((row, i) => (first + i === cursor ? '▶ ' : '   ') + row.label),
      '[ و ] حرکت · . انتخاب · \\ بستن'
    ].join('\n');
  }

  function start(job) {
    if (job.when === 'night' && !night) return toast('این کار فقط شب‌ها انجام می‌شود');
    if (job.when === 'rain' && weather !== 'rain') return toast('این کار فقط در باران انجام می‌شود');
    active = job;
    run = startMission(job);
    box.hidden = true;
    toast(job.type === 'drive' ? `${job.title}: سوار خودرو شو (F)` : `${job.title} شروع شد`);
  }

  function stop(message) {
    active = run = null;
    tracker.hidden = true;
    marker.visible = false;
    toast(message);
  }

  function finish() {
    const rating = stars(active, run.time);
    const before = chapterFor(done());
    shared.wallet?.add(active.cash);
    save.set('job-' + active.id, Math.max(rating, normalizeJobStars(save.get('job-' + active.id, 0))));
    if (run.time !== null) {
      const taken = active.seconds - run.time;
      const best = normalizeJobBestTime(save.get('best-' + active.id, null));
      if (best === null || taken < best) save.set('best-' + active.id, Math.round(taken * 10) / 10);
    }
    completedJobs = normalizeJobCount(done() + 1);
    save.set('jobs-done', completedJobs);
    const chapter = chapterFor(done());
    stop(`${active.title} تمام شد ${'★'.repeat(rating)} +${fa(active.cash)} سکه`);
    if (chapter > before) toast('📖 ' + CHAPTERS[chapter - 1][0] + ' کامل شد!');
    game.emit('job:done', {});
  }

  function buy(item) {
    if (!item.repeat && owned().includes(item.id)) return toast('این را داری');
    if (!shared.wallet?.add(-item.price)) return toast('سکه کافی نیست');
    if (!item.repeat) {
      ownedGoods = [...owned(), item.id];
      save.set('goods', ownedGoods);
    }
    toast('خریده شد: ' + item.title);
  }

  function ride(station) {
    if (player.isDriving) return toast('اول از خودرو پیاده شو');
    if (active) return toast('وسط کار نمی‌شود سوار مترو شد');
    if (!shared.wallet?.add(-FARE)) return toast('سکه کافی نیست');
    if (!player.teleportTo(station.x, station.z, 0)) {
      shared.wallet?.add(FARE);
      return toast('ایستگاه مقصد در دسترس نیست');
    }
    box.hidden = true;
    toast('رسیدی: ' + station.title);
  }

  onKey('Backslash', () => { box.hidden = !box.hidden; if (!box.hidden) render(); });
  onKey('BracketLeft', () => { if (!box.hidden) { cursor--; render(); } });
  onKey('BracketRight', () => { if (!box.hidden) { cursor++; render(); } });
  onKey('Period', () => {
    if (box.hidden) return;
    rows()[cursor].act();
    if (!box.hidden) render();
  });

  return {
    update(delta, state) {
      night = state.night;
      weather = state.weather;
      income += delta;
      if (income >= 60) {
        income = 0;
        const sum = GOODS.reduce((total, item) => total + (item.income && owned().includes(item.id) ? item.income : 0), 0);
        if (sum && shared.wallet?.add(sum)) toast(`🏠 درآمد ملک: ${fa(sum)} سکه`);
      }
      if (!active) return;
      const p = where(player);
      const result = stepMission(active, run, { x: p.x, z: p.z, driving: player.isDriving }, delta);
      if (result === 'failed') return stop('وقت تمام شد');
      if (result === 'done') return finish();
      if (result === 'picked') toast('خوب! نقطه بعدی');
      const target = nextPoint(active, run, p);
      marker.visible = true;
      marker.position.set(target.x, 0.35, target.z);
      if ((wait -= delta) > 0) return;
      wait = 0.25;
      tracker.hidden = false;
      const time = run.time === null ? '' : ` · ⏱ ${fa(Math.ceil(run.time))}`;
      tracker.textContent = `💼 ${active.title} ${fa(run.taken.length)}/${fa(active.points.length)} · ${fa(distance(p, target))} متر${time}`;
    }
  };
}
