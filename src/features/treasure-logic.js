// Three-clue treasure hunt: pure rules.
export const CLUES = [
  { x: -8.7, z: 105, text: 'سرنخ ۱: در خیابان میانی، رو به جنوب برو تا نزدیک دیوار شهر.' },
  { x: -78.7, z: -35, text: 'سرنخ ۲: یک خیابان به غرب، در نیمه شمالی شهر.' },
  { x: 61.3, z: -105, text: 'سرنخ ۳: آن سوی شهر، شمال شرقی، کنار خیابان.' }
];
export const reached = (step, p) => step < CLUES.length && Math.hypot(p.x - CLUES[step].x, p.z - CLUES[step].z) < 3;
