import { DartThrowData } from '../services/BLEManager';
import { GameState, RoundResult } from '../services/GameManager';

const TEST_DARTS = [
  { points: 1, label: 'Single 1' },
  { points: 20, label: 'Single 20' },
  { points: 40, label: 'Double 20' },
  { points: 60, label: 'Triple 20' },
  { points: 50, label: 'Double Bull' },
  { points: 25, label: 'Single Bull' },
  { points: 19, label: 'Single 19' },
  { points: 10, label: 'Single 5' },
  { points: 0, label: 'OUT' },
] as const;

interface PlayingPageProps {
  gameState: GameState;
  currentDart: DartThrowData | null;
  dartHistory: DartThrowData[];
  onTestDartThrow: (dartData: { points: number; label: string }) => void;
  onResetGame: () => void;
  onShowOptions: () => void;
}

export function PlayingPage({
  gameState,
  currentDart,
  dartHistory,
  onTestDartThrow,
  onResetGame,
  onShowOptions,
}: PlayingPageProps) {
  return (
    <>
      <section className="game-status-panel">
        <div className="status-header">
          <div className="game-title">{gameState.config.initialScore} Game</div>
          <div className="header-buttons">
            <button onClick={onShowOptions} className="btn btn-secondary btn-small">
              ⚙️ オプション
            </button>
            <button onClick={onResetGame} className="btn btn-secondary btn-small">
              終了
            </button>
          </div>
        </div>

        <div className="game-score-display">
          <div className="remaining-score">
            <div className="label">残り点数</div>
            <div className={`value ${gameState.remainingScore === 0 ? 'finished' : ''}`}>
              {gameState.remainingScore}
            </div>
          </div>
          <div className="round-info">
            <div className="label">ラウンド {gameState.roundHistory.length + 1}</div>
            <div className="value">{gameState.currentRoundDarts}本</div>
          </div>
          <div className="round-score">
            <div className="label">ラウンドスコア</div>
            <div className="value">{gameState.currentRoundScore}</div>
          </div>
        </div>

        {gameState.isFinished && (
          <div className="finished-message">
            🎉 ゲーム完了！{gameState.roundHistory.length}ラウンド
          </div>
        )}
      </section>

      {currentDart && (
        <section className="current-dart">
          <div className="dart-display">
            <div className="dart-label">{currentDart.label}</div>
            <div className="dart-points">{currentDart.points}点</div>
          </div>
        </section>
      )}

      <section className="test-darts">
        <h3>テスト用ダーツ投下</h3>
        <div className="test-dart-buttons">
          {TEST_DARTS.map((dart) => (
            <button
              key={dart.label}
              onClick={() => onTestDartThrow(dart)}
              className="btn btn-test"
            >
              {dart.label}
              <br />
              {dart.points}点
            </button>
          ))}
        </div>
      </section>

      {gameState.roundHistory.length > 0 && (
        <section className="round-history">
          <h3>ラウンド履歴</h3>
          <div className="rounds-list">
            {gameState.roundHistory.map((round: RoundResult) => (
              <div key={round.roundNumber} className={`round-card ${round.isBust ? 'bust' : ''}`}>
                <div className="round-header">
                  <span className="round-number">ラウンド {round.roundNumber}</span>
                  <span className={`round-score ${round.isBust ? 'bust-text' : ''}`}>
                    {round.isBust ? 'BUST' : `${round.roundScore}点`}
                  </span>
                </div>
                <div className="round-darts">
                  {round.darts.map((dart, idx) => (
                    <span key={idx} className="dart-badge">
                      {dart.points}
                    </span>
                  ))}
                </div>
                <div className="round-remaining">残り: {round.remainingScore}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="dart-history">
        <h3>投下済みダーツ</h3>
        <div className="history-list">
          {dartHistory.length === 0 ? (
            <p className="no-data">ダーツを投下してください</p>
          ) : (
            <table className="history-table">
              <thead>
                <tr>
                  <th>種類</th>
                  <th>点数</th>
                </tr>
              </thead>
              <tbody>
                {dartHistory.map((dart, index) => (
                  <tr key={index}>
                    <td>{dart.label}</td>
                    <td className="points">{dart.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {gameState.isFinished && (
        <section className="game-controls">
          <button onClick={onResetGame} className="btn btn-primary btn-large">
            別のゲームをプレイ
          </button>
        </section>
      )}
    </>
  );
}
