
import Reveal from 'reveal.js';
import RevealNotes from 'reveal.js/plugin/notes/notes.esm.js';

import '../node_modules/reveal.js/dist/reset.css';
import '../node_modules/reveal.js/dist/reveal.css';
import '../node_modules/reveal.js/dist/theme/black.css';

import '../css/style.css';

const deck = new Reveal({
  width: 1280,
  height: 720,
  margin: 0.05,
  hash: true,
  controls: true,
  progress: true,
  slideNumber: 'c/t',
  center: true,
  transition: 'slide',
  plugins: [RevealNotes],
});

deck.initialize();
