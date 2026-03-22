/**
 * 01ゲーム管理モジュール
 * ゲームロジック、スコア計算、ルール管理
 */

export type FinishRule = 'double' | 'any'; // ダブルのみ/任意
export type BustRule = 'reset-round' | 'reset-total'; // ラウンドリセット/全体リセット

export interface GameConfig {
  initialScore: number; // 501, 301, 701など
  finishRule: FinishRule; // フィニッシュルール
  bustRule: BustRule; // バストルール
}

export interface GameState {
  config: GameConfig;
  remainingScore: number; // 残り点数
  currentRoundScore: number; // 現在のラウンドスコア
  currentRoundDarts: number; // 現在のラウンドのダーツ数
  currentRoundDartsList: DartResult[]; // 現在のラウンドのダーツ詳細
  roundHistory: RoundResult[]; // ラウンド履歴
  isFinished: boolean; // ゲーム終了したか
  finishedAt?: number; // ゲーム終了時刻
}

export interface RoundResult {
  roundNumber: number;
  darts: DartResult[];
  roundScore: number;
  remainingScore: number;
  isBust: boolean;
}

export interface DartResult {
  points: number;
  label: string;
  timestamp: Date;
}

export const PRESET_GAMES = {
  '301': { initialScore: 301, name: '301' },
  '501': { initialScore: 501, name: '501' },
  '701': { initialScore: 701, name: '701' },
  '1001': { initialScore: 1001, name: '1001' },
} as const;

export const DEFAULT_GAME_CONFIG: GameConfig = {
  initialScore: 501,
  finishRule: 'double',
  bustRule: 'reset-round',
};

export class GameManager {
  private state: GameState;
  private roundNumber: number = 0;

  constructor(config: Partial<GameConfig> = {}) {
    const fullConfig = { ...DEFAULT_GAME_CONFIG, ...config };
    this.state = {
      config: fullConfig,
      remainingScore: fullConfig.initialScore,
      currentRoundScore: 0,
      currentRoundDarts: 0,
      currentRoundDartsList: [],
      roundHistory: [],
      isFinished: false,
    };
  }

  /**
   * ダーツを記録
   */
  recordDart(points: number, label: string): { isValid: boolean; message?: string } {
    if (this.state.isFinished) {
      return { isValid: false, message: 'ゲーム終了済み' };
    }

    this.state.currentRoundDartsList.push({
      points,
      label,
      timestamp: new Date(),
    });

    this.state.currentRoundScore += points;
    this.state.currentRoundDarts += 1;

    const newScore = this.state.remainingScore - this.state.currentRoundScore;

    // フィニッシュチェック: ちょうど0に達し、フィニッシュルールを満たす場合
    if (newScore === 0 && this.isValidFinish(label)) {
      this.state.isFinished = true;
      this.state.finishedAt = Date.now();
      this.endRound(false);
      return { isValid: true, message: 'ゲーム完了！' };
    }

    // バストチェック: オーバーした場合、またはちょうど0だがフィニッシュルール未達の場合
    if (newScore < 0 || (newScore === 0 && !this.isValidFinish(label))) {
      this.endRound(true);
      return { isValid: true, message: 'バスト！ラウンドをリセット' };
    }

    // 3投でラウンド終了
    if (this.state.currentRoundDarts === 3) {
      this.endRound(false);
      return { isValid: true, message: 'ラウンド完了' };
    }

    return { isValid: true };
  }

  /**
   * フィニッシュルールを満たすかチェック
   */
  private isValidFinish(lastDartLabel: string): boolean {
    if (this.state.config.finishRule === 'double') {
      return lastDartLabel.startsWith('Double');
    }
    return true;
  }

  /**
   * ラウンド終了処理
   * バストの場合はラウンドのスコアを記録した上でバストルールに基づきリセットする
   */
  private endRound(isBust: boolean): void {
    this.roundNumber++;

    const roundResult: RoundResult = {
      roundNumber: this.roundNumber,
      darts: [...this.state.currentRoundDartsList],
      roundScore: this.state.currentRoundScore,
      remainingScore: isBust ? this.state.remainingScore : this.state.remainingScore - this.state.currentRoundScore,
      isBust,
    };

    this.state.roundHistory.push(roundResult);

    if (isBust) {
      if (this.state.config.bustRule === 'reset-total') {
        this.state.remainingScore = this.state.config.initialScore;
        this.state.roundHistory = [];
        this.roundNumber = 0;
      }
      // 'reset-round': remainingScore はそのまま
    } else {
      this.state.remainingScore -= this.state.currentRoundScore;
    }

    this.state.currentRoundScore = 0;
    this.state.currentRoundDarts = 0;
    this.state.currentRoundDartsList = [];
  }

  /**
   * ゲーム状態を取得
   */
  getState(): GameState {
    return { ...this.state };
  }

  /**
   * ゲーム設定を取得
   */
  getConfig(): GameConfig {
    return { ...this.state.config };
  }

  /**
   * ゲームをリセット
   */
  reset(newConfig?: Partial<GameConfig>): void {
    const fullConfig = newConfig ? { ...this.state.config, ...newConfig } : this.state.config;
    this.state = {
      config: fullConfig,
      remainingScore: fullConfig.initialScore,
      currentRoundScore: 0,
      currentRoundDarts: 0,
      currentRoundDartsList: [],
      roundHistory: [],
      isFinished: false,
    };
    this.roundNumber = 0;
  }

  /**
   * ゲーム進行中にルールを更新（オプション画面から）
   */
  updateRules(finishRule: FinishRule, bustRule: BustRule): void {
    this.state.config.finishRule = finishRule;
    this.state.config.bustRule = bustRule;
  }

  /**
   * 残り点数を取得
   */
  getRemainingScore(): number {
    return this.state.remainingScore;
  }

  /**
   * 現在のラウンドスコアを取得
   */
  getCurrentRoundScore(): number {
    return this.state.currentRoundScore;
  }

  /**
   * ゲーム終了判定
   */
  isGameFinished(): boolean {
    return this.state.isFinished;
  }

  /**
   * 現在のラウンド番号を取得
   */
  getCurrentRound(): number {
    return this.roundNumber;
  }
}
