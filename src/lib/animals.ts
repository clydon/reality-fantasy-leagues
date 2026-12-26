// The animals everybody was from release 1.3 till people made their own faces (December 2026; src/lib/faces.ts): Microsoft's Fluent Emoji, Flat style (MIT). Only the design labs
// that were drawn with them ask for them now, and pages still open on somebody's phone from before; when they can go: docs/DEAD-CODE.md.
export const ANIMALS = [
  "dog", "cat", "fox", "bear", "panda", "koala", "tiger", "lion", "cow", "pig", "frog", "monkey", "rabbit", "mouse", "hamster", "wolf",
  "unicorn", "owl", "penguin", "chick", "raccoon", "boar", "horse", "dragon", "polar-bear", "hedgehog", "sloth", "otter", "chicken",
  "octopus", "gorilla", "orangutan", "zebra", "moose", "bison", "beaver", "skunk", "parrot", "peacock", "shark", "whale", "dolphin",
  "fish", "turtle", "butterfly", "ladybug", "bee", "elephant", "crab", "snail",
] as const;
export const animalSrc = (name: string) => `/art/faces/animals-v1/${name}.svg`;
