import type { AdventureState } from "./types.js";

export function generateAdventureLog(state: AdventureState): string {
  const header = `# Adventure Log

*A record of all completed adventures on The Grid.*

---

`;

  if (state.completedAdventures.length === 0) {
    return header + "*No completed adventures yet. The first story is still being written...*\n";
  }

  const adventures = state.completedAdventures
    .slice()
    .reverse()
    .map((adventure) => {
      const scenesMarkdown = adventure.scenes
        .map((scene) => {
          const choiceInfo =
            scene.sceneNumber === 1
              ? "*Adventure begins...*"
              : `**@${scene.chosenBy}** chose option **${scene.chosenOption}**`;

          return `#### Scene ${scene.sceneNumber}\n\n${choiceInfo}\n\n${scene.text}`;
        })
        .join("\n\n---\n\n");

      const startDate = new Date(adventure.startedAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      return `<details>
<summary><strong>Adventure #${adventure.adventureNumber}</strong> — ${adventure.totalMoves} moves — ${startDate}</summary>

<br>

${scenesMarkdown}

</details>`;
    })
    .join("\n\n");

  return header + adventures + "\n";
}
