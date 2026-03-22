import type { DartThrowData } from '../services/BLEManager';

export function parseDartLabel(label: string): {
  segmentNumber?: number;
  layerType: DartThrowData['layerType'];
} {
  if (label === 'OUT') return { layerType: 'out' };
  if (label.startsWith('Double Bull')) return { layerType: 'inner-bull' };
  if (label.startsWith('Single Bull')) return { layerType: 'outer-bull' };

  const numMatch = label.match(/\d+$/);
  const segment = numMatch ? parseInt(numMatch[0], 10) : undefined;

  if (label.startsWith('Triple')) return { segmentNumber: segment, layerType: 'triple' };
  if (label.startsWith('Double')) return { segmentNumber: segment, layerType: 'double' };
  // Single: inner/outer をランダムに割り当て（テスト用途）
  return {
    segmentNumber: segment,
    layerType: Math.random() < 0.5 ? 'inner-single' : 'outer-single',
  };
}
