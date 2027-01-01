// Counts jumps and cheers every 25.
import { fa, savedNumber } from './kit.js';

export function create(game) {
  const { player, save, toast } = game;
  let jumps = savedNumber(save, 'jumps', 0);
  let ground = true;
  return {
    update() {
      if (ground && !player.onGround && !player.isDriving) {
        save.set('jumps', ++jumps);
        if (jumps % 25 === 0) toast(`🦘 ${fa(jumps)} پرش!`);
      }
      ground = player.onGround;
    }
  };
}
