// Three-clue treasure hunt: pure rules.
export const CLUES = [
  { x: -8.7, z: 105, text: 'سرنخ ۱: در خیابان میانی، رو به جنوب برو تا نزدیک دیوار شهر.' },
  { x: -78.7, z: -35, text: 'سرنخ ۲: یک خیابان به غرب، در نیمه شمالی شهر.' },
  { x: 61.3, z: -105, text: 'سرنخ ۳: آن سوی شهر، شمال شرقی، کنار خیابان.' }
];
export function normalizeTreasureStep(value) {
  const step = Number(value);
  return Number.isFinite(step) ? Math.min(CLUES.length, Math.max(0, Math.floor(step))) : 0;
}

export const reached = (step, p) => {
  const index = normalizeTreasureStep(step);
  return index < CLUES.length && Number.isFinite(p?.x) && Number.isFinite(p?.z)
    && Math.hypot(p.x - CLUES[index].x, p.z - CLUES[index].z) < 3;
};
