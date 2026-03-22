import { useState } from 'react';
import { BLEDevice } from '../services/BLEManager';
import { FinishRule, BustRule } from '../services/GameManager';
import { StatsPanel } from '../components/StatsPanel';

interface GameSetupPageProps {
  currentDevice: BLEDevice | null;
  selectedGameMode: number;
  setSelectedGameMode: (v: number) => void;
  selectedFinishRule: FinishRule;
  selectedBustRule: BustRule;
  onStartGame: () => void;
  onForgetDevice: () => void;
  onShowOptions: () => void;
}

export function GameSetupPage({
  currentDevice,
  selectedGameMode,
  setSelectedGameMode,
  selectedFinishRule,
  selectedBustRule,
  onStartGame,
  onForgetDevice,
  onShowOptions,
}: GameSetupPageProps) {
  const [setupTab, setSetupTab] = useState<'setup' | 'history'>('setup');

  return (
    <section className="game-setup-panel">
      <div className="setup-tabs">
        <button
          className={`setup-tab ${setupTab === 'setup' ? 'active' : ''}`}
          onClick={() => setSetupTab('setup')}
        >
          🎯 01
        </button>
        <button
          className={`setup-tab ${setupTab === 'history' ? 'active' : ''}`}
          onClick={() => setSetupTab('history')}
        >
          📊 過去の分析
        </button>
      </div>

      {setupTab === 'history' ? (
        <StatsPanel />
      ) : (
        <>
          <div className="device-info">
            <p>接続中: <strong>{currentDevice?.name}</strong></p>
          </div>

          <div className="setup-section">
            <h3>ゲームモードを選択</h3>
            <div className="button-group game-modes">
              {[301, 501, 701, 1001].map((score) => (
                <button
                  key={score}
                  className={`btn btn-mode ${selectedGameMode === score ? 'active' : ''}`}
                  onClick={() => setSelectedGameMode(score)}
                >
                  {score}
                </button>
              ))}
            </div>
          </div>

          <div className="setup-section">
            <h3>ゲームオプション</h3>
            <button onClick={onShowOptions} className="btn btn-secondary btn-large">
              ⚙️ オプション設定
            </button>
            <div className="option-summary">
              <p>フィニッシュ: <strong>{selectedFinishRule === 'double' ? 'ダブル' : '任意'}</strong></p>
              <p>バスト: <strong>{selectedBustRule === 'reset-round' ? 'ラウンドリセット' : '全体リセット'}</strong></p>
            </div>
          </div>

          <div className="setup-actions">
            <button onClick={onStartGame} className="btn btn-primary btn-large">
              🎮 ゲーム開始
            </button>
            <button onClick={onForgetDevice} className="btn btn-secondary">
              デバイスを変更
            </button>
          </div>
        </>
      )}
    </section>
  );
}
