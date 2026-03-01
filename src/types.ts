export interface Choice {
  id: number;
  text: string;
}

export interface SceneEntry {
  sceneNumber: number;
  text: string;
  choices: Choice[];
  chosenBy: string;
  chosenOption: number;
  timestamp: string;
}

export interface CompletedAdventure {
  adventureNumber: number;
  scenes: SceneEntry[];
  startedAt: string;
  completedAt: string;
  totalMoves: number;
}

export interface AdventureState {
  currentAdventure: number;
  currentScene: number;
  scenes: SceneEntry[];
  totalLifetimeMoves: number;
  completedAdventures: CompletedAdventure[];
  lastMoveTimestamp: string;
  movesToday: number;
  lastMoveDate: string;
}

export interface ClaudeSceneResponse {
  text: string;
  choices: Choice[];
  isEnding: boolean;
}
