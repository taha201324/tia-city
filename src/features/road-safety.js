// A gentle reminder after standing in the road.
import { ROADS, ROAD_HALF } from './jaywalk-counter.js';

export function isOnRoad(x, z) {
  return Number.isFinite(x) && Number.isFinite(z)
    && ROADS.some((road) => Math.abs(x - road) <= ROAD_HALF || Math.abs(z - road) <= ROAD_HALF);
}

export function create(game) {
  const { player } = game;
  let time = 0, cool = 0;
  return {
    update(delta) {
      cool -= delta;
      const { x, z } = player.position;
      const onRoad = !player.isDriving && isOnRoad(x, z);
      time = onRoad ? time + delta : 0;
      if (time > 6 && cool <= 0) {
        cool = 60;
        game.toast('🚸 وسط خیابان نمان؛ از پیاده‌رو برو');
      }
    }
  };
}
