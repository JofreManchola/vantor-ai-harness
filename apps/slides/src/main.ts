import Reveal from 'reveal.js';
import Notes from 'reveal.js/plugin/notes/notes.js';
import 'reveal.js/dist/reveal.css';
import 'reveal.js/dist/theme/black.css';

new Reveal({
  hash: true,
  slideNumber: 'c/t',
  transition: 'fade',
  plugins: [Notes],
  width: 1280,
  height: 800,
  margin: 0.06,
}).initialize();
