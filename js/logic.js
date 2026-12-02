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