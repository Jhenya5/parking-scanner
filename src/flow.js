import { lookup } from './match.js';

export function createFlow(entries) {
  let screen = null;
  let recognized = '';
  let candidates = [];
  let index = 0;

  const confirmScreen = () => ({
    type: 'confirm',
    recognized,
    candidate: candidates[index],
    index,
    total: candidates.length,
  });

  return {
    submit(plate) {
      recognized = plate;
      const r = lookup(entries, plate);
      if (r.kind === 'exact') screen = { type: 'green', entry: r.entry };
      else if (r.kind === 'candidates') {
        candidates = r.candidates;
        index = 0;
        screen = confirmScreen();
      } else screen = { type: 'red', recognized };
      return screen;
    },
    confirm() {
      if (screen?.type === 'confirm') screen = { type: 'green', entry: screen.candidate };
      return screen;
    },
    reject() {
      if (screen?.type !== 'confirm') return screen;
      index += 1;
      screen = index < candidates.length ? confirmScreen() : { type: 'red', recognized };
      return screen;
    },
  };
}
