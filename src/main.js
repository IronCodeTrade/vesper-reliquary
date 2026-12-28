import { Game } from './game.js';

const canvas = document.getElementById('scene');
const game = new Game(canvas);
window.__vesper = game;

game.loadModels().then((names) => {
  document.getElementById('loading').classList.add('hidden');
  if (names.length) console.info('Meshy model slots loaded:', names.join(', '));
}).catch((err) => {
  console.warn(err);
  document.getElementById('loading').classList.add('hidden');
});
