import { AppMode } from '../hooks/useBLEGame';
import { FinishRule, BustRule } from '../services/GameManager';

interface OptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: AppMode;
  selectedFinishRule: FinishRule;
  setSelectedFinishRule: (v: FinishRule) => void;
  selectedBustRule: BustRule;
  setSelectedBustRule: (v: BustRule) => void;
}

export function OptionsModal({
  isOpen,
  onClose,
  mode,
  selectedFinishRule,
  setSelectedFinishRule,
  selectedBustRule,
  setSelectedBustRule,
}: OptionsModalProps) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>⚙️ オプション</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {mode === 'game-setup' ? (
            <>
              <div className="option-section">
                <h3>フィニッシュルール</h3>
                <div className="button-group">
                  <button
                    className={`btn ${selectedFinishRule === 'double' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setSelectedFinishRule('double')}
                  >
                    ダブル
                  </button>
                  <button
                    className={`btn ${selectedFinishRule === 'any' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setSelectedFinishRule('any')}
                  >
                    任意
                  </button>
                </div>
              </div>

              <div className="option-section">
                <h3>バストルール</h3>
                <div className="button-group">
                  <button
                    className={`btn ${selectedBustRule === 'reset-round' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setSelectedBustRule('reset-round')}
                  >
                    ラウンドリセット
                  </button>
                  <button
                    className={`btn ${selectedBustRule === 'reset-total' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setSelectedBustRule('reset-total')}
                  >
                    全体リセット
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="option-section">
                <h3>フィニッシュルール: <strong>{selectedFinishRule === 'double' ? 'ダブル' : '任意'}</strong></h3>
              </div>
              <div className="option-section">
                <h3>バストルール: <strong>{selectedBustRule === 'reset-round' ? 'ラウンドリセット' : '全体リセット'}</strong></h3>
              </div>
              <div className="read-only-note">
                ℹ️ ゲーム中はオプションの変更はできません。設定はゲーム開始前に選択してください。
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button onClick={onClose} className="btn btn-primary">
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
