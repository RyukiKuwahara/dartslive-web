/**
 * ダーツ分析モジュール
 * ゲームデータからセグメント別の統計を計算
 */

import { DartThrowData } from './BLEManager';

export interface SegmentStats {
  segmentNumber: number;
  count: number; // 投下本数
  totalPoints: number; // 獲得点数
  layers: {
    [key: string]: number; // レイヤー別の投下本数
  };
}

export interface DartAnalyticsResult {
  totalDarts: number;
  segmentStats: Map<number, SegmentStats>;
  mostFrequentSegment: number | null;
  favoriteLayer: string | null;
}

export class DartAnalytics {
  /**
   * ダーツ投下履歴から統計を計算
   */
  static analyzeDarts(darts: DartThrowData[]): DartAnalyticsResult {
    const segmentStats = new Map<number, SegmentStats>();

    // 各ダーツを集計
    for (const dart of darts) {
      const segment = dart.segmentNumber || 0;
      const layer = dart.layerType || 'unknown';

      if (!segmentStats.has(segment)) {
        segmentStats.set(segment, {
          segmentNumber: segment,
          count: 0,
          totalPoints: 0,
          layers: {},
        });
      }

      const stats = segmentStats.get(segment)!;
      stats.count += 1;
      stats.totalPoints += dart.points;
      stats.layers[layer] = (stats.layers[layer] || 0) + 1;
    }

    // 最頻度セグメントを求める
    let mostFrequentSegment: number | null = null;
    let maxCount = 0;
    for (const [segment, stats] of segmentStats) {
      if (stats.count > maxCount) {
        maxCount = stats.count;
        mostFrequentSegment = segment;
      }
    }

    // 最頻レイヤーを求める
    const layerCounts: { [key: string]: number } = {};
    for (const stats of segmentStats.values()) {
      for (const [layer, count] of Object.entries(stats.layers)) {
        layerCounts[layer] = (layerCounts[layer] || 0) + count;
      }
    }
    let favoriteLayer: string | null = null;
    let maxLayerCount = 0;
    for (const [layer, count] of Object.entries(layerCounts)) {
      if (count > maxLayerCount) {
        maxLayerCount = count;
        favoriteLayer = layer;
      }
    }

    return {
      totalDarts: darts.length,
      segmentStats,
      mostFrequentSegment,
      favoriteLayer,
    };
  }

  /**
   * セグメント別投下本数を取得（1-20）
   */
  static getSegmentCounts(result: DartAnalyticsResult): number[] {
    const counts = new Array(20).fill(0);
    for (const [segment, stats] of result.segmentStats) {
      if (segment >= 1 && segment <= 20) {
        counts[segment - 1] = stats.count;
      }
    }
    return counts;
  }

  /**
   * 層別（レイヤータイプ別）の投下本数を取得
   */
  static getLayerStats(darts: DartThrowData[]): { [key: string]: { count: number; totalPoints: number } } {
    const layerStats: { [key: string]: { count: number; totalPoints: number } } = {
      'inner-single': { count: 0, totalPoints: 0 },
      'triple': { count: 0, totalPoints: 0 },
      'outer-single': { count: 0, totalPoints: 0 },
      'double': { count: 0, totalPoints: 0 },
      'inner-bull': { count: 0, totalPoints: 0 },
      'outer-bull': { count: 0, totalPoints: 0 },
      'out': { count: 0, totalPoints: 0 },
    };

    for (const dart of darts) {
      const layer = dart.layerType || 'out';
      if (layerStats[layer]) {
        layerStats[layer].count += 1;
        layerStats[layer].totalPoints += dart.points;
      }
    }

    return layerStats;
  }

  /**
   * セグメント・層の組み合わせ別の詳細集計
   */
  static getSegmentLayerStats(
    darts: DartThrowData[]
  ): Map<string, { count: number; totalPoints: number }> {
    const stats = new Map<string, { count: number; totalPoints: number }>();

    for (const dart of darts) {
      const key = `${dart.segmentNumber || 'OUT'}-${dart.layerType || 'out'}`;
      if (!stats.has(key)) {
        stats.set(key, { count: 0, totalPoints: 0 });
      }
      const current = stats.get(key)!;
      current.count += 1;
      current.totalPoints += dart.points;
    }

    return stats;
  }
}
