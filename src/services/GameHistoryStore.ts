import type { DartThrowData } from './BLEManager';
import type { GameConfig } from './GameManager';

export interface StoredGame {
  id: string;
  playedAt: number;
  config: GameConfig;
  darts: DartThrowData[];
  totalRounds: number;
  isFinished: boolean;
}

const STORAGE_KEY = 'dartslive-game-history';
const MAX_GAMES = 200;

export class GameHistoryStore {
  private static load(): StoredGame[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  private static save(games: StoredGame[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
    } catch {
      console.warn('ゲーム履歴の保存に失敗しました');
    }
  }

  static saveGame(game: Omit<StoredGame, 'id'>): string {
    const games = GameHistoryStore.load();
    const id = `game-${Date.now()}`;
    GameHistoryStore.save([{ ...game, id }, ...games].slice(0, MAX_GAMES));
    return id;
  }

  static getGames(): StoredGame[] {
    return GameHistoryStore.load();
  }

  /** 全ゲームのダーツ履歴を新しい順（新しいゲーム→そのゲーム内の新しいダーツ順）で返す */
  static getAllDarts(): DartThrowData[] {
    return GameHistoryStore.load().flatMap(g => g.darts);
  }

  static clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  }
}
