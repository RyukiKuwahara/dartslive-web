import { DartThrowData } from '../services/BLEManager';
import { GameState, RoundResult } from '../services/GameManager';
import { DartboardHeatmap } from '../components/DartboardHeatmap';

interface GameOverPageProps {
  gameState: GameState;
  dartHistory: DartThrowData[];
  onResetGame: () => void;
  onDisconnect: () => void;
}

export function GameOverPage({ gameState, dartHistory, onResetGame, onDisconnect }: GameOverPageProps) {
  const avgRoundScore = gameState.roundHistory.length > 0
    ? gameState.roundHistory.reduce((sum: number, r: RoundResult) => sum + r.roundScore, 0) / gameState.roundHistory.length
    : null;

  return (
    <section className="game-over-panel">
      <div className="game-over-content">
        <h2>🎉 ゲーム完了！</h2>
        <div className="game-stats">
          <div className="stat-item">
            <div className="label">ゲームモード</div>
            <div className="value">{gameState.config.initialScore}</div>
          </div>
          <div className="stat-item">
            <div className="label">ラウンド数</div>
            <div className="value">{gameState.roundHistory.length}</div>
          </div>
          <div className="stat-item">
            <div className="label">投下ダーツ数</div>
            <div className="value">{dartHistory.length}</div>
          </div>
          {avgRoundScore !== null && (
            <div className="stat-item">
              <div className="label">ラウンド平均点</div>
              <div className="value">{avgRoundScore.toFixed(1)}</div>
            </div>
          )}
        </div>

        {dartHistory.length > 0 && <DartboardHeatmap dartHistory={dartHistory} />}

        <div className="game-over-actions">
          <button onClick={onResetGame} className="btn btn-primary btn-large">
            別のゲームをプレイ
          </button>
          <button onClick={onDisconnect} className="btn btn-secondary btn-large">
            接続を終了
          </button>
        </div>
      </div>
    </section>
  );
}
