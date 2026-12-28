// Badge for two minutes outside in the rain.
import { badge } from './kit.js';

export function create(game) {
  const count = badge(game, 'badge-rain', 120, 'دوست باران');
  return { update(delta, { weather, indoors }) { if (weather === 'rain' && !indoors && !game.player.isDriving) count(delta); } };
}
