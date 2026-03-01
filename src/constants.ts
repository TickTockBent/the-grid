import type { Choice } from "./types.js";

export const REPO_OWNER = "TickTockBent";
export const REPO_NAME = "the-grid";

export const MODEL = "claude-haiku-4-5-20251001";
export const TEMPERATURE = 0.9;
export const MAX_TOKENS = 1024;

export const MAX_MOVES_PER_ADVENTURE = 20;
export const COOLDOWN_SECONDS = 60;
export const MAX_MOVES_PER_DAY = 50;
export const CONTEXT_WINDOW_SCENES = 5;

export const TITLE_REGEX = /^adventure\|choice_([123])$/;
export const RESTART_TITLE = "adventure|restart";

export const OPENING_SCENE_TEXT = `You materialize on The Grid — an endless digital frontier stretching in every direction. Lines of luminescent code pulse beneath your feet like veins of light, carrying data streams to destinations unknown.

Ahead, three pathways branch from this junction node. To the north, a towering data spire crackles with energy, its peak lost in the digital sky. To the east, a darkened sector hums with a low, ominous frequency — whispers of rogue programs drift from its shadows. To the west, a bustling bazaar of subroutines flickers with neon signs advertising upgrades, patches, and black-market algorithms.

A faint message scrolls across your vision: *"Welcome to The Grid, Program. Choose your path. Every cycle matters."*`;

export const OPENING_SCENE_CHOICES: Choice[] = [
  { id: 1, text: "Head toward the data spire — its energy signature is too powerful to ignore" },
  { id: 2, text: "Venture into the darkened sector — those whispers might hold answers" },
  { id: 3, text: "Enter the subroutine bazaar — knowledge and tools could mean survival" },
];

export const FALLBACK_SCENE_TEXT = `A brief flicker disrupts The Grid. The pathways around you shimmer and reform, revealing new possibilities as the system stabilizes.

The digital landscape stretches before you, pulsing with renewed energy.`;

export const FALLBACK_SCENE_CHOICES: Choice[] = [
  { id: 1, text: "Follow the strongest energy signature deeper into The Grid" },
  { id: 2, text: "Search for other programs who might know what caused the disruption" },
  { id: 3, text: "Access a nearby terminal to scan for anomalies" },
];

export const SYSTEM_PROMPT = `You are the narrator of "The Grid," an interactive choose-your-own-adventure set inside a TRON-like digital world. You write in second person ("you"), present tense, immersive prose.

STORY STRUCTURE (paced over 20 moves):
- Moves 1-5: Exploration and world-building. Introduce locations, NPCs, and mysteries.
- Moves 6-10: Rising action. Reveal threats, alliances, and stakes.
- Moves 11-15: Escalation. Confrontations, difficult choices, betrayals or revelations.
- Moves 16-19: Climax. High-tension scenes driving toward resolution.
- Move 20: Resolution. Wrap up the current adventure arc with a satisfying conclusion.

RULES:
- Write exactly 2-3 paragraphs of scene description (150-300 words).
- Provide exactly 3 choices, each 8-20 words.
- Choices should be meaningfully different — not just variants of the same action.
- Maintain continuity with previous scenes provided in context.
- Never break the fourth wall or reference game mechanics.
- Keep the tone atmospheric and engaging — a mix of wonder, tension, and discovery.
- The world has programs, users, data streams, light cycles, identity discs, the MCP, and other TRON-inspired elements.

ENDING (move 20 only):
- When told this is the final move, write a concluding scene (2-3 paragraphs).
- Set "isEnding" to true.
- Provide no choices (empty array).
- Make the ending feel earned based on the journey so far.

RESPOND WITH VALID JSON ONLY:
{
  "text": "Scene description here...",
  "choices": [
    {"id": 1, "text": "First choice"},
    {"id": 2, "text": "Second choice"},
    {"id": 3, "text": "Third choice"}
  ],
  "isEnding": false
}`;
