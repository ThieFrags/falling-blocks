/** Сингулярность: легендарный босс, пока только на стенде /bosses.html */
export const SINGULARITY = {
  hp: 1800,
  field: { width: 20, height: 20 },
  core: { x: 7, y: 7, size: 6 },
  grownBy: 1, // на столько клеток ядро растёт в каждую сторону в последней стадии
  phases: [1, 0.75, 0.5, 0.25, 0.1], // доли здоровья, с которых начинаются стадии
  // Сколько бой ждёт картинку. Пары: подготовка и удар
  ms: {
    face: 380,
    eyeHit: 450,
    shellClosed: 700,
    shellBurst: 650,
    pull: 420,
    miss: 600,
    inhaleCharge: 600,
    inhale: 500,
    gulpCharge: 500,
    gulp: 600,
    choke: 800,
    spinCharge: 450,
    spin: 700,
    grow: 1600,
    phase: 1200,
    entryTurn: 300,
    rescue: 4000,
  },
};
