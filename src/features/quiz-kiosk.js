// Three quiz kiosks: press T nearby, answer with 1-3.
import { fa, distance, panel, savedNumber } from './kit.js';

import { KIOSKS } from './quiz-data.js';

export function create(game) {
  const { THREE, scene, shared, player, toast, save } = game;
  const group = new THREE.Group();
  for (const kiosk of KIOSKS) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.3), new THREE.MeshBasicMaterial({ color: 0x8b6cff }));
    post.position.set(kiosk.x, 0.95, kiosk.z);
    group.add(post);
  }
  scene.add(group);
  shared.objects = { ...shared.objects, kiosks: group };
  const hint = game.chip();
  hint.hidden = true;
  const box = panel(game);
  let near = null, question = null, score = savedNumber(save, 'quiz-score', 0);
  const ask = () => {
    question = near.questions[Math.floor(Math.random() * near.questions.length)];
    box.textContent = `${near.title} · امتیاز ${fa(score)}\n${question[0]}\n` + question[1].map((a, i) => `${fa(i + 1)}) ${a}`).join('\n');
    box.hidden = false;
  };
  game.onKey('KeyT', () => {
    if (!box.hidden) box.hidden = true;
    else if (near) ask();
  });
  [0, 1, 2].forEach((i) => game.onKey('Digit' + (i + 1), () => {
    if (box.hidden || !question) return;
    if (i === question[2]) { save.set('quiz-score', ++score); toast('✅ درست بود'); }
    else toast('❌ درست نبود. پاسخ: ' + question[1][question[2]]);
    box.hidden = true;
  }));
  return {
    update() {
      near = player.isDriving ? null : KIOSKS.find((k) => distance(player.position, k) < 3) || null;
      hint.hidden = !near;
      if (near) hint.textContent = `${near.title}: کلید T`;
      else {
        box.hidden = true;
        question = null;
      }
    }
  };
}
