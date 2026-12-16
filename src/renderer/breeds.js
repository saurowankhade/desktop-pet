let cachedCatalog = null;

export async function getCatalog() {
  if (cachedCatalog) return cachedCatalog;
  const res = await fetch('../shared/catalog.json');
  cachedCatalog = await res.json();
  return cachedCatalog;
}

export const ANIMATION_STATES = {
  idle: { frames: ['idle_0', 'idle_0', 'idle_1', 'idle_0', 'idle_2', 'idle_0', 'idle_3'], fps: 3.5 },
  walk: { frames: ['walk_0', 'walk_1', 'walk_2', 'walk_3'], fps: 6 },
  pounce: { frames: ['pounce_0', 'pounce_1', 'pounce_2', 'pounce_3'], fps: 10 },
  type: { frames: ['type_0', 'type_1', 'type_2', 'type_3'], fps: 10 },
  knead: { frames: ['type_0', 'type_1', 'type_2', 'type_3'], fps: 6 },
  groom: { frames: ['groom_0', 'groom_1'], fps: 3.5 },
  happy: { frames: ['happy_0', 'happy_1'], fps: 5 },
  sleep: { frames: ['sleep_0', 'sleep_1'], fps: 2 },
  roll: { frames: ['roll_0', 'roll_1'], fps: 3 },
  stretch: { frames: ['stretch_0', 'stretch_1'], fps: 2.5 },
  jump: { frames: ['jump_0', 'jump_1'], fps: 5 },
  eat: { frames: ['eat_0', 'eat_1'], fps: 4 },
  drag: { frames: ['drag_0'], fps: 2 },
  alert: { frames: ['alert_0', 'happy_0', 'happy_1'], fps: 5 },
};
