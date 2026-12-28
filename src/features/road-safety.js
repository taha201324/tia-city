// A gentle reminder after standing in the road.

const ROADS = [-140, -70, 0, 70, 140];

export function create(game) {
  const { player } = game;
  let time = 0, cool = 0;
  return {
    update(delta) {
      cool -= delta;
      const { x, z } = player.position;
      const onRoad = !player.isDriving && ROADS.some((r) => Math.abs(x - r) < 6 || Math.abs(z - r) < 6);
      time = onRoad ? time + delta : 0;
      if (time > 6 && cool <= 0) {
        cool = 60;
        game.toast('🚸 وسط خیابان نمان؛ از پیاده‌رو برو');
      }
    }
  };
}
