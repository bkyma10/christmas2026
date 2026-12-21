// src/content.js
// Every word a human might want to change. Nothing here is a tuning number.
// English only. No em dashes anywhere in this file, on purpose.

export const CONTENT = {
  // Title screen
  title: "Iri’s Christmas Flight",
  subtitle: "a little flight from our family to yours",
  startButton: "Start flying",

  // Title screen rules. Four lines, icon plus one short sentence.
  // Order matters: fly, then score, then the power-up, then the danger.
  howTo: {
    title: "How it works",
    rules: [
      "Drag anywhere to fly. Tap to drop a present.",
      "Land presents in chimneys. 20 points each.",
      "Grab a star for 5 seconds of protection.",
      "Touch a drone and the flight ends.",
    ],
  },

  // Fading hints on the first run only, so nobody has to read a manual.
  // Shown once per device, each one at the given second of the run.
  firstRunTips: [
    { at: 1.5, text: "Drag up and down to fly" },
    { at: 6, text: "Hold still, then tap to drop" },
    { at: 14, text: "Drop when a chimney is right below you" },
    { at: 24, text: "Drones incoming. A star makes you safe" },
  ],

  // HUD
  hud: {
    presents: "Presents delivered",
    shield: "Safe",
    best: "Best",
  },

  // The end card. This is the gift; the score is secondary.
  results: {
    body: "Our little family, flying over the rooftops. Thank you for being part of our year.",
    closing: "Merry Christmas and Happy New Year!",
    signature: "Brendan, Sharon and Iri",
    breather: "The reindeer need a breather.",
    presentsLabel: "Presents delivered",
    pointsLabel: "Points",
    initialsPrompt: "Enter your initials",
    initialsHint: "Three letters, so the leaderboard knows who just flew",
    newBest: "That is a new best. Of course it is.",
    offline: "Scores are offline for now",
    again: "Fly again",
  },

  // Pause
  pause: {
    heading: "Paused",
    line: "Iri is catching her breath",
    resume: "Resume",
    restart: "Restart",
    sound: "Sound on",
    soundOff: "Sound off",
  },

  // Rotate prompt on portrait phones
  portrait: "Turn your phone sideways",
  portraitLine: "Iri needs the runway",

  // Leaderboard
  leaderboard: {
    heading: "Top flights",
    empty: "---",
  },

  // Names used in code, so nothing is spelled twice
  names: {
    wife: "Sharon",
    dog: "Iri",
    author: "Brendan",
  },
};
