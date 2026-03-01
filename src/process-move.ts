import Anthropic from "@anthropic-ai/sdk";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AdventureState, ClaudeSceneResponse, SceneEntry, CompletedAdventure } from "./types.js";
import { generateReadme } from "./generate-readme.js";
import { generateAdventureLog } from "./generate-adventure-log.js";
import {
  TITLE_REGEX,
  RESTART_TITLE,
  COOLDOWN_SECONDS,
  MAX_MOVES_PER_DAY,
  MAX_MOVES_PER_ADVENTURE,
  CONTEXT_WINDOW_SCENES,
  MODEL,
  TEMPERATURE,
  MAX_TOKENS,
  SYSTEM_PROMPT,
  OPENING_SCENE_TEXT,
  OPENING_SCENE_CHOICES,
  FALLBACK_SCENE_TEXT,
  FALLBACK_SCENE_CHOICES,
  REPO_OWNER,
  REPO_NAME,
} from "./constants.js";

const rootDir = resolve(import.meta.dirname, "..");
const statePath = resolve(rootDir, "state.json");
const readmePath = resolve(rootDir, "README.md");
const adventureLogPath = resolve(rootDir, "ADVENTURE_LOG.md");

const issueNumber = process.env.ISSUE_NUMBER!;
const issueTitle = process.env.ISSUE_TITLE!;
const issueAuthor = process.env.ISSUE_AUTHOR!;
const githubToken = process.env.GITHUB_TOKEN!;

// --- GitHub API helpers ---

async function closeIssue(comment: string): Promise<void> {
  const baseUrl = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/issues/${issueNumber}`;
  const headers = {
    Authorization: `Bearer ${githubToken}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  try {
    await fetch(baseUrl, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ state: "closed" }),
    });

    await fetch(`${baseUrl}/comments`, {
      method: "POST",
      headers,
      body: JSON.stringify({ body: comment }),
    });
  } catch (error) {
    console.error("Failed to close issue:", error);
  }
}

// --- State helpers ---

function loadState(): AdventureState {
  return JSON.parse(readFileSync(statePath, "utf-8"));
}

function saveState(state: AdventureState): void {
  writeFileSync(statePath, JSON.stringify(state, null, 2) + "\n");
}

function saveReadme(state: AdventureState): void {
  writeFileSync(readmePath, generateReadme(state));
}

function saveAdventureLog(state: AdventureState): void {
  writeFileSync(adventureLogPath, generateAdventureLog(state));
}

function getTodayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

// --- Rate limiting ---

function checkRateLimit(state: AdventureState): string | null {
  const now = Date.now();
  const lastMove = state.lastMoveTimestamp ? new Date(state.lastMoveTimestamp).getTime() : 0;
  const secondsSinceLastMove = (now - lastMove) / 1000;

  if (secondsSinceLastMove < COOLDOWN_SECONDS) {
    const waitSeconds = Math.ceil(COOLDOWN_SECONDS - secondsSinceLastMove);
    return `Cooldown active — please wait **${waitSeconds} more seconds** before the next move. This prevents the story from moving too fast.`;
  }

  const today = getTodayDate();
  const movesToday = state.lastMoveDate === today ? state.movesToday : 0;
  if (movesToday >= MAX_MOVES_PER_DAY) {
    return `Daily move limit reached (**${MAX_MOVES_PER_DAY} moves/day**). Come back tomorrow to continue the adventure!`;
  }

  return null;
}

// --- Claude API ---

function buildContextMessages(state: AdventureState, choiceNumber: number) {
  const recentScenes = state.scenes.slice(-CONTEXT_WINDOW_SCENES);
  const moveNumber = state.currentScene + 1;
  const isFinalMove = moveNumber >= MAX_MOVES_PER_ADVENTURE;

  let contextText = recentScenes
    .map((scene) => {
      const choiceInfo = scene.sceneNumber === 1 ? "" : `\n[Player chose option ${scene.chosenOption}]`;
      return `--- Scene ${scene.sceneNumber} ---${choiceInfo}\n${scene.text}`;
    })
    .join("\n\n");

  contextText += `\n\n--- Player chooses option ${choiceNumber} ---`;
  contextText += `\n\nThis is move ${moveNumber} of ${MAX_MOVES_PER_ADVENTURE}.`;

  if (isFinalMove) {
    contextText += `\nThis is the FINAL MOVE. Write a concluding scene. Set "isEnding" to true and provide an empty choices array.`;
  }

  return [{ role: "user" as const, content: contextText }];
}

function validateClaudeResponse(parsed: unknown): parsed is ClaudeSceneResponse {
  if (typeof parsed !== "object" || parsed === null) return false;
  const response = parsed as Record<string, unknown>;

  if (typeof response.text !== "string" || response.text.length < 50 || response.text.length > 3000) return false;
  if (typeof response.isEnding !== "boolean") return false;

  if (!Array.isArray(response.choices)) return false;

  if (response.isEnding) {
    return response.choices.length === 0;
  }

  if (response.choices.length !== 3) return false;
  for (const choice of response.choices) {
    if (typeof choice !== "object" || choice === null) return false;
    const choiceRecord = choice as Record<string, unknown>;
    if (typeof choiceRecord.id !== "number" || typeof choiceRecord.text !== "string") return false;
    if (choiceRecord.text.length < 5 || choiceRecord.text.length > 200) return false;
  }

  return true;
}

async function callClaude(state: AdventureState, choiceNumber: number): Promise<ClaudeSceneResponse> {
  const anthropic = new Anthropic();
  const messages = buildContextMessages(state, choiceNumber);

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        temperature: TEMPERATURE,
        system: SYSTEM_PROMPT,
        messages,
      });

      const content = response.content[0];
      if (content.type !== "text") continue;

      const parsed = JSON.parse(content.text);
      if (validateClaudeResponse(parsed)) {
        return parsed;
      }
      console.error(`Attempt ${attempt + 1}: Invalid response shape`);
    } catch (error) {
      console.error(`Attempt ${attempt + 1} failed:`, error);
    }
  }

  // Fallback
  return {
    text: FALLBACK_SCENE_TEXT,
    choices: FALLBACK_SCENE_CHOICES,
    isEnding: false,
  };
}

// --- Restart logic ---

function handleRestart(state: AdventureState): AdventureState {
  // Archive current adventure if it has moves beyond the opening
  if (state.scenes.length > 1) {
    const completedAdventure: CompletedAdventure = {
      adventureNumber: state.currentAdventure,
      scenes: state.scenes,
      startedAt: state.scenes[0].timestamp,
      completedAt: state.scenes[state.scenes.length - 1].timestamp,
      totalMoves: state.scenes.length,
    };
    state.completedAdventures.push(completedAdventure);
  }

  // Reset to new adventure
  const now = new Date().toISOString();
  state.currentAdventure += 1;
  state.currentScene = 1;
  state.scenes = [
    {
      sceneNumber: 1,
      text: OPENING_SCENE_TEXT,
      choices: OPENING_SCENE_CHOICES,
      chosenBy: issueAuthor,
      chosenOption: 0,
      timestamp: now,
    },
  ];

  return state;
}

// --- Main ---

async function main(): Promise<void> {
  console.log(`Processing issue #${issueNumber}: "${issueTitle}" by @${issueAuthor}`);

  const state = loadState();

  // Check for restart
  if (issueTitle === RESTART_TITLE) {
    const rateLimitMessage = checkRateLimit(state);
    if (rateLimitMessage) {
      await closeIssue(`${rateLimitMessage}\n\n*Your issue has been closed automatically.*`);
      return;
    }

    const today = getTodayDate();
    state.lastMoveTimestamp = new Date().toISOString();
    state.movesToday = state.lastMoveDate === today ? state.movesToday + 1 : 1;
    state.lastMoveDate = today;
    state.totalLifetimeMoves += 1;

    const updatedState = handleRestart(state);
    saveState(updatedState);
    saveReadme(updatedState);
    saveAdventureLog(updatedState);

    await closeIssue(
      `A new adventure begins on The Grid! ⚡\n\n**Adventure #${updatedState.currentAdventure}** has started. [Go see what awaits →](https://github.com/${REPO_OWNER}/${REPO_NAME}#readme)\n\n*Restarted by @${issueAuthor}*`
    );
    return;
  }

  // Validate title format
  const titleMatch = issueTitle.match(TITLE_REGEX);
  if (!titleMatch) {
    await closeIssue(
      `This issue doesn't match the expected format for an adventure move.\n\nTo play, use the choice links in the [README](https://github.com/${REPO_OWNER}/${REPO_NAME}#readme) — they create properly formatted issues automatically.\n\n*This issue has been closed automatically.*`
    );
    return;
  }

  const choiceNumber = parseInt(titleMatch[1], 10);

  // Rate limit check
  const rateLimitMessage = checkRateLimit(state);
  if (rateLimitMessage) {
    await closeIssue(`${rateLimitMessage}\n\n*Your issue has been closed automatically.*`);
    return;
  }

  // Check if current adventure has ended
  const currentScene = state.scenes[state.scenes.length - 1];
  if (currentScene && currentScene.choices.length === 0) {
    await closeIssue(
      `This adventure has concluded! Use the **Start a New Adventure** link in the [README](https://github.com/${REPO_OWNER}/${REPO_NAME}#readme) to begin a fresh story.\n\n*This issue has been closed automatically.*`
    );
    return;
  }

  // Call Claude
  console.log(`Calling Claude for choice ${choiceNumber}...`);
  const sceneResponse = await callClaude(state, choiceNumber);
  console.log(`Got scene response (ending: ${sceneResponse.isEnding})`);

  // Update state
  const now = new Date().toISOString();
  const today = getTodayDate();
  const newSceneNumber = state.currentScene + 1;

  const newScene: SceneEntry = {
    sceneNumber: newSceneNumber,
    text: sceneResponse.text,
    choices: sceneResponse.choices,
    chosenBy: issueAuthor,
    chosenOption: choiceNumber,
    timestamp: now,
  };

  state.scenes.push(newScene);
  state.currentScene = newSceneNumber;
  state.totalLifetimeMoves += 1;
  state.lastMoveTimestamp = now;
  state.movesToday = state.lastMoveDate === today ? state.movesToday + 1 : 1;
  state.lastMoveDate = today;

  // If this was the final scene, archive the adventure
  if (sceneResponse.isEnding) {
    const completedAdventure: CompletedAdventure = {
      adventureNumber: state.currentAdventure,
      scenes: state.scenes,
      startedAt: state.scenes[0].timestamp,
      completedAt: now,
      totalMoves: state.scenes.length,
    };
    state.completedAdventures.push(completedAdventure);
  }

  saveState(state);
  saveReadme(state);
  saveAdventureLog(state);

  // Close issue with comment
  const moveInfo = `Move **${newSceneNumber}/${MAX_MOVES_PER_ADVENTURE}** of Adventure #${state.currentAdventure}`;
  const endingNote = sceneResponse.isEnding
    ? "\n\nThis adventure has concluded! Check the README to start a new one."
    : `\n\n[See what happens next →](https://github.com/${REPO_OWNER}/${REPO_NAME}#readme)`;

  await closeIssue(
    `${moveInfo}\n\n@${issueAuthor} chose option **${choiceNumber}**. The story continues...${endingNote}\n\n*This issue was processed automatically.*`
  );

  console.log("Done!");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
