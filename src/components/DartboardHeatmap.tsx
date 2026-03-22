import { DartThrowData } from '../services/BLEManager';
import { DartAnalytics } from '../services/DartAnalytics';

const BOARD_ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

// 実寸比率 (170mm scoring radius → 240px)
// Bull: 0-9(inner), 9-22(outer)
// Inner Single: 22-140, Triple: 140-151, Outer Single: 151-229, Double: 229-240
const LAYERS = [
  { name: 'inner-single', r1: 22, r2: 140, hue: 0, saturation: 0 },
  { name: 'triple', r1: 140, r2: 151, hue: 0, saturation: 100 },
  { name: 'outer-single', r1: 151, r2: 229, hue: 174, saturation: 100 },
  { name: 'double', r1: 229, r2: 240, hue: 47, saturation: 100 },
] as const;

const BULL_OUTER_R = 22;
const BULL_INNER_R = 9;

const LAYER_LABELS: Record<string, string> = {
  'inner-single': 'Inner Single',
  'triple': 'Triple',
  'outer-single': 'Outer Single',
  'double': 'Double',
  'inner-bull': 'Double Bull (50)',
  'outer-bull': 'Single Bull (25)',
  'out': 'Out',
};

const LEGEND_ITEMS = [
  { color: '#333', label: 'Inner Single' },
  { color: '#ff6b6b', label: 'Triple' },
  { color: '#4ecdc4', label: 'Outer Single' },
  { color: '#ffd93d', label: 'Double' },
];

const CENTER = 250;

// セグメント番号 → BOARD_ORDERインデックスの逆引き
const SEGMENT_TO_INDEX = new Map<number, number>();
BOARD_ORDER.forEach((seg, i) => SEGMENT_TO_INDEX.set(seg, i));

// レイヤー名 → 重心の半径
const LAYER_RADIUS: Record<string, number> = {
  'inner-single': (22 + 140) / 2,
  'triple': (140 + 151) / 2,
  'outer-single': (151 + 229) / 2,
  'double': (229 + 240) / 2,
  'inner-bull': BULL_INNER_R / 2,
  'outer-bull': (BULL_INNER_R + BULL_OUTER_R) / 2,
  'out': 0,
};

/**
 * ダーツの着弾セグメント重心を (x, y) 座標に変換（CENTER基準の相対座標）
 */
function dartToXY(dart: DartThrowData): { x: number; y: number } | null {
  const layer = dart.layerType;
  if (!layer || layer === 'out') return null;

  const r = LAYER_RADIUS[layer] ?? 0;
  if (r === 0) return null;

  // Bullはセグメント番号がないので中心付近
  if (layer === 'inner-bull' || layer === 'outer-bull') {
    return { x: 0, y: 0 };
  }

  const seg = dart.segmentNumber;
  if (!seg) return null;

  const idx = SEGMENT_TO_INDEX.get(seg);
  if (idx === undefined) return null;

  // セグメント中央の角度（-99度オフセット + 半セグメント9度）
  const midAngleDeg = (idx * 360) / 20 - 99 + 9;
  const midAngle = (midAngleDeg * Math.PI) / 180;

  return {
    x: r * Math.cos(midAngle),
    y: r * Math.sin(midAngle),
  };
}

interface Props {
  dartHistory: DartThrowData[];
}

function computeSegmentPath(
  baseAngle: number,
  nextAngle: number,
  r1: number,
  r2: number,
): string {
  const x1 = CENTER + r1 * Math.cos(baseAngle);
  const y1 = CENTER + r1 * Math.sin(baseAngle);
  const x2 = CENTER + r2 * Math.cos(baseAngle);
  const y2 = CENTER + r2 * Math.sin(baseAngle);
  const x3 = CENTER + r2 * Math.cos(nextAngle);
  const y3 = CENTER + r2 * Math.sin(nextAngle);
  const x4 = CENTER + r1 * Math.cos(nextAngle);
  const y4 = CENTER + r1 * Math.sin(nextAngle);
  return `M ${x1} ${y1} L ${x2} ${y2} A ${r2} ${r2} 0 0 1 ${x3} ${y3} L ${x4} ${y4} A ${r1} ${r1} 0 0 0 ${x1} ${y1}`;
}

export function DartboardHeatmap({ dartHistory }: Props) {
  const layerStats = DartAnalytics.getLayerStats(dartHistory);

  // レイヤー別の最大カウントを事前計算（O(n)回のフィルタを避ける）
  const layerMaxCounts = new Map<string, number>();
  const layerSegmentCounts = new Map<string, Map<number, number>>();

  for (const dart of dartHistory) {
    if (!dart.segmentNumber || !dart.layerType) continue;
    const layer = dart.layerType;
    if (!layerSegmentCounts.has(layer)) {
      layerSegmentCounts.set(layer, new Map());
    }
    const segMap = layerSegmentCounts.get(layer)!;
    segMap.set(dart.segmentNumber, (segMap.get(dart.segmentNumber) ?? 0) + 1);
  }

  for (const [layer, segMap] of layerSegmentCounts) {
    layerMaxCounts.set(layer, Math.max(1, ...segMap.values()));
  }

  return (
    <div className="dartboard-analysis">
      <h3>📊 セグメント別投下本数</h3>
      <div className="dartboard-container">
        <svg viewBox="-50 -50 600 600" className="dartboard-svg" preserveAspectRatio="xMidYMid meet">
          <rect x="-50" y="-50" width="600" height="600" fill="#1a1a1a" />

          {Array.from({ length: 20 }, (_, i) => {
            const segmentNumber = BOARD_ORDER[i];
            const angle = (i * 360) / 20 - 99; // -90 - 9: セグメント20の中央が12時位置
            const baseAngle = (angle * Math.PI) / 180;
            const nextAngle = ((angle + 18) * Math.PI) / 180;
            const midAngle = baseAngle + (nextAngle - baseAngle) / 2;

            return LAYERS.map((layer) => {
              const count = layerSegmentCounts.get(layer.name)?.get(segmentNumber) ?? 0;
              const maxCount = layerMaxCounts.get(layer.name) ?? 1;
              const intensity = Math.min(count / maxCount, 1);
              const lightness = 20 + intensity * 45;
              const fillColor = `hsl(${layer.hue}, ${layer.saturation}%, ${lightness}%)`;
              const pathData = computeSegmentPath(baseAngle, nextAngle, layer.r1, layer.r2);
              const textR = (layer.r1 + layer.r2) / 2;

              return (
                <g key={`${segmentNumber}-${layer.name}`}>
                  <path d={pathData} fill={fillColor} stroke="#888" strokeWidth="0.5" />
                  {count > 0 && (
                    <text
                      x={CENTER + textR * Math.cos(midAngle)}
                      y={CENTER + textR * Math.sin(midAngle)}
                      textAnchor="middle"
                      dy="0.3em"
                      fontSize="8"
                      fontWeight="bold"
                      fill="white"
                      opacity="0.8"
                    >
                      {count}
                    </text>
                  )}
                </g>
              );
            });
          })}

          {/* セグメント番号（弧の中央に配置） */}
          {Array.from({ length: 20 }, (_, i) => {
            const segmentNumber = BOARD_ORDER[i];
            const angle = (i * 360) / 20 - 99;
            const midAngle = ((angle + 9) * Math.PI) / 180;
            const r = 258;
            return (
              <text
                key={`label-${segmentNumber}`}
                x={CENTER + r * Math.cos(midAngle)}
                y={CENTER + r * Math.sin(midAngle)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14"
                fontWeight="bold"
                fill="white"
              >
                {segmentNumber}
              </text>
            );
          })}

          <circle cx={CENTER} cy={CENTER} r={BULL_OUTER_R} fill="#ff6b6b" stroke="#fff" strokeWidth="1" />
          <circle cx={CENTER} cy={CENTER} r={BULL_INNER_R} fill="#333" stroke="#fff" strokeWidth="0.5" />

          {/* 平均着弾点 & 分散円 */}
          {(() => {
            const positions = dartHistory
              .filter(d => d.remainingScoreBefore === undefined || d.remainingScoreBefore >= 50)
              .map(dartToXY)
              .filter((p): p is { x: number; y: number } => p !== null);

            if (positions.length < 2) return null;

            const meanX = positions.reduce((s, p) => s + p.x, 0) / positions.length;
            const meanY = positions.reduce((s, p) => s + p.y, 0) / positions.length;

            // 標準偏差 (ユークリッド距離ベース)
            const variance = positions.reduce(
              (s, p) => s + (p.x - meanX) ** 2 + (p.y - meanY) ** 2,
              0,
            ) / positions.length;
            const stdDev = Math.sqrt(variance);

            const cx = CENTER + meanX;
            const cy = CENTER + meanY;

            return (
              <g>
                {/* 1σ 分散円 */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={stdDev}
                  fill="none"
                  stroke="#00ff88"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                  opacity="0.7"
                />
                {/* 2σ 分散円 */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={stdDev * 2}
                  fill="none"
                  stroke="#00ff88"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                  opacity="0.4"
                />
                {/* 平均点マーカー */}
                <circle cx={cx} cy={cy} r="5" fill="#00ff88" stroke="#fff" strokeWidth="1.5" />
                <line x1={cx - 8} y1={cy} x2={cx + 8} y2={cy} stroke="#fff" strokeWidth="1" />
                <line x1={cx} y1={cy - 8} x2={cx} y2={cy + 8} stroke="#fff" strokeWidth="1" />
              </g>
            );
          })()}
        </svg>
      </div>

      <div className="dartboard-legend">
        {LEGEND_ITEMS.map(({ color, label }) => (
          <div key={label} className="legend-item">
            <span className="legend-color" style={{ backgroundColor: color }} />
            {label}
          </div>
        ))}
      </div>

      <div className="layer-stats">
        <h4>📈 レイヤー別投下本数</h4>
        <table className="layer-table">
          <thead>
            <tr>
              <th>レイヤー</th>
              <th>投下本数</th>
              <th>獲得点数</th>
              <th>平均点</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(layerStats)
              .filter(([_, stats]) => stats.count > 0)
              .map(([layer, stats]) => (
                <tr key={layer}>
                  <td className="layer-name">{LAYER_LABELS[layer] ?? layer}</td>
                  <td className="count">{stats.count}</td>
                  <td className="points">{stats.totalPoints}</td>
                  <td className="average">{(stats.totalPoints / stats.count).toFixed(1)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
