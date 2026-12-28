// Badge for walking 500 m at night.
import { badge, walker } from './kit.js';

export function create(game) {
  const moved = walker(game.player);
  const count = badge(game, 'badge-night', 500, 'شب‌گرد (۵۰۰ متر در شب)');
  return { update(delta, { night }) { const m = moved(); if (night) count(m); } };
}
