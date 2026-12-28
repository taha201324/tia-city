// Relative direction to a point, in Persian.
const DIRECTIONS = ['⬆️ جلو', '↗️ جلو راست', '➡️ راست', '↘️ عقب راست', '⬇️ عقب', '↙️ عقب چپ', '⬅️ چپ', '↖️ جلو چپ'];
export function heading(player, from, to) {
  const bearing = Math.atan2(to.x - from.x, -(to.z - from.z));
  const facing = -player.yaw;
  return DIRECTIONS[((Math.round((bearing - facing) / (Math.PI / 4)) % 8) + 8) % 8];
}
