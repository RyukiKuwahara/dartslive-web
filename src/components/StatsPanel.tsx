import { useState } from 'react';
import { GameHistoryStore } from '../services/GameHistoryStore';
import { DartboardHeatmap } from './DartboardHeatmap';

type FilterCount = 50 | 100 | 200 | 500 | null; // null = 全て

const FILTER_OPTIONS: { label: string; value: FilterCount }[] = [
  { label: '50投', value: 50 },
  { label: '100投', value: 100 },
  { label: '200投', value: 200 },
  { label: '500投', value: 500 },
  { label: '全て', value: null },
];

export function StatsPanel() {
  const [filterCount, setFilterCount] = useState<FilterCount>(100);

  const games = GameHistoryStore.getGames();
  const allDarts = GameHistoryStore.getAllDarts();
  const displayDarts = filterCount === null ? allDarts : allDarts.slice(0, filterCount);

  if (allDarts.length === 0) {
    return (
      <div className="stats-panel">
        <p className="no-history">
          まだゲーム履歴がありません。ゲームをプレイすると分析データが保存されます。
        </p>
      </div>
    );
  }

  // 平均・分散はスコアリングダーツのみ（残り50点以上 & ミス以外）
  const scoringDarts = displayDarts.filter(
    d => (d.remainingScoreBefore ?? Infinity) >= 50 && d.layerType !== 'out',
  );
  const avgPoints =
    scoringDarts.length > 0
      ? scoringDarts.reduce((s, d) => s + d.points, 0) / scoringDarts.length
      : 0;
  const variance =
    scoringDarts.length > 1
      ? scoringDarts.reduce((s, d) => s + (d.points - avgPoints) ** 2, 0) / scoringDarts.length
      : 0;
  const stdDev = Math.sqrt(variance);
  const outCount = displayDarts.filter(d => d.layerType === 'out').length;
  const missRate = displayDarts.length > 0 ? (outCount / displayDarts.length) * 100 : 0;
  const maxPoints = displayDarts.length > 0 ? Math.max(...displayDarts.map(d => d.points)) : 0;

  return (
    <div className="stats-panel">
      <div className="stats-filter">
        <span className="filter-label">直近:</span>
        {FILTER_OPTIONS.map(({ label, value }) => (
          <button
            key={label}
            className={`btn btn-small ${filterCount === value ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setFilterCount(value)}
          >
            {value === null ? `全て (${allDarts.length}投)` : label}
          </button>
        ))}
      </div>

      <div className="stats-summary-grid">
        <div className="stat-card">
          <div className="stat-card-label">ゲーム数</div>
          <div className="stat-card-value">{games.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">総投数</div>
          <div className="stat-card-value">{displayDarts.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">平均点/本</div>
          <div className="stat-card-value">{avgPoints.toFixed(1)}</div>
          <div className="stat-card-sub">フィニッシュ狙い除く</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">標準偏差</div>
          <div className="stat-card-value">{stdDev.toFixed(1)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">最高点</div>
          <div className="stat-card-value">{maxPoints}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">ミス率</div>
          <div className="stat-card-value">{missRate.toFixed(1)}%</div>
        </div>
      </div>

      {displayDarts.length >= 2 && (
        <DartboardHeatmap dartHistory={displayDarts} />
      )}

      <div className="stats-danger-zone">
        <button
          className="btn btn-danger btn-small"
          onClick={() => {
            if (window.confirm('全ての履歴データを削除しますか？この操作は元に戻せません。')) {
              GameHistoryStore.clear();
              window.location.reload();
            }
          }}
        >
          🗑️ 履歴をすべて削除
        </button>
      </div>
    </div>
  );
}
