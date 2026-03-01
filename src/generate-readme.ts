import type { AdventureState } from "./types.js";
import { REPO_OWNER, REPO_NAME, COOLDOWN_SECONDS } from "./constants.js";

function buildChoiceLink(choiceId: number, choiceText: string): string {
  const title = encodeURIComponent(`adventure|choice_${choiceId}`);
  const issueUrl = `https://github.com/${REPO_OWNER}/${REPO_NAME}/issues/new?title=${title}&body=%23%23+Just+click+submit%21+No+need+to+edit+anything.`;
  return `> [**\\[${choiceId}\\]** ${choiceText}](${issueUrl})`;
}

function buildRestartLink(): string {
  const title = encodeURIComponent("adventure|restart");
  const issueUrl = `https://github.com/${REPO_OWNER}/${REPO_NAME}/issues/new?title=${title}&body=%23%23+Just+click+submit+to+start+a+new+adventure%21`;
  return `> [**Start a New Adventure**](${issueUrl})`;
}

export function generateReadme(state: AdventureState): string {
  const currentScene = state.scenes[state.scenes.length - 1];
  const isEnding = currentScene && currentScene.choices.length === 0;

  const choicesSection = isEnding
    ? `### This adventure has concluded.\n\n${buildRestartLink()}`
    : currentScene.choices
        .map((choice) => buildChoiceLink(choice.id, choice.text))
        .join("\n>\n");

  const moveDisplay = `${state.currentScene}/${20}`;

  return `<div align="center">

\`\`\`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║                      << THE GRID >>                          ║
║                                                              ║
║          A Collaborative AI Choose-Your-Own-Adventure        ║
║                                                              ║
║     Click a choice below. A story unfolds for everyone.      ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
\`\`\`

</div>

---

${currentScene.text}

---

### What do you do?

${choicesSection}

---

<div align="center">

| Adventure | Move | Total Moves |
|:---------:|:----:|:-----------:|
| #${state.currentAdventure} | ${moveDisplay} | ${state.totalLifetimeMoves} |

</div>

---

<details>
<summary><strong>How does this work?</strong></summary>

<br>

1. Click one of the choices above — it opens a pre-filled GitHub Issue.
2. Submit the issue (no need to edit anything).
3. A GitHub Action picks up the issue, sends the choice to **Claude AI** (Haiku), and updates this README with the next scene.
4. The issue is automatically closed. Everyone plays the same story together.

Each adventure runs for **20 moves**, then a new one begins. There's a **${COOLDOWN_SECONDS}-second cooldown** between moves to keep things orderly.

**[View the Adventure Log](ADVENTURE_LOG.md)** to read past completed adventures.

</details>

<div align="center">

*Powered by [Claude](https://anthropic.com) · Made by [TickTockBent](https://github.com/TickTockBent)*

</div>
`;
}
