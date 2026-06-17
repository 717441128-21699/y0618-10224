/**
 * 光谱峰检测算法模块
 * 提供基于局部最大值、峰突出度和半高宽的峰检测方法
 */
import type {
  SpectrumPoint,
  DetectedPeak,
  PeakDetectionParams,
} from '../../types/spectrum';

/**
 * 检测光谱中的峰
 * 综合使用局部最大值检测、峰间距过滤、峰突出度计算等方法
 *
 * 算法步骤：
 * 1. 找到所有局部最大值点（比左右邻居都大的点）
 * 2. 根据最小高度阈值过滤
 * 3. 根据最小峰间距过滤（保留较高的峰）
 * 4. 计算每个峰的突出度、宽度等属性
 * 5. 根据突出度、宽度等进一步过滤
 *
 * @param points 光谱数据点
 * @param params 峰检测参数
 * @returns 检测到的峰列表
 */
export function detectPeaks(
  points: SpectrumPoint[],
  params: PeakDetectionParams = {}
): DetectedPeak[] {
  const {
    minHeight = 0,
    minDistance = 1,
    minWidth = 1,
    maxWidth = Infinity,
    minProminence = 0,
    threshold = 0,
  } = params;

  const n = points.length;
  if (n < 3) return [];

  const y = points.map((pt) => pt.y);
  let localMaxima: number[] = [];

  const effectiveThreshold = threshold > 0 ? threshold : (minHeight > 0 ? 0 : 1e-9);

  for (let i = 1; i < n - 1; i++) {
    if (y[i] > y[i - 1] && y[i] >= y[i + 1]) {
      if (y[i] >= minHeight) {
        if (effectiveThreshold > 0) {
          const leftDiff = y[i] - y[i - 1];
          const rightDiff = y[i] - y[i + 1];
          if (leftDiff < effectiveThreshold && rightDiff < effectiveThreshold) {
            continue;
          }
        }
        localMaxima.push(i);
      }
    }
  }

  if (localMaxima.length === 0) return [];

  localMaxima.sort((a, b) => y[b] - y[a]);

  if (minDistance > 1) {
    const filtered: number[] = [];
    for (const peakIdx of localMaxima) {
      let tooClose = false;
      for (const keptIdx of filtered) {
        if (Math.abs(peakIdx - keptIdx) < minDistance) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        filtered.push(peakIdx);
      }
    }
    localMaxima = filtered;
  }

  localMaxima.sort((a, b) => a - b);

  const results: DetectedPeak[] = [];
  for (const peakIdx of localMaxima) {
    const { prominence, leftBase, rightBase } = calculateProminence(y, peakIdx);

    if (prominence < minProminence) continue;

    const width = calculatePeakWidth(y, peakIdx, leftBase, rightBase);

    if (width < minWidth || width > maxWidth) continue;

    results.push({
      index: peakIdx,
      x: points[peakIdx].x,
      y: points[peakIdx].y,
      width,
      prominence,
      leftIndex: leftBase,
      rightIndex: rightBase,
    });
  }

  return results;
}

/**
 * 计算峰的突出度（Prominence）
 * 突出度定义为峰顶点到其两侧最低等高线之间的垂直距离
 *
 * 算法原理：
 * 1. 从峰顶向左扫描，找到比峰顶低的最低点（左基线）
 * 2. 从峰顶向右扫描，找到比峰顶低的最低点（右基线）
 * 3. 突出度 = 峰高 - max(左基线, 右基线)
 *
 * @param y y值数组
 * @param peakIdx 峰顶索引
 * @returns 突出度、左右基线索引
 */
function calculateProminence(
  y: number[],
  peakIdx: number
): { prominence: number; leftBase: number; rightBase: number } {
  const n = y.length;
  const peakHeight = y[peakIdx];

  let leftBase = peakIdx;
  let leftMin = peakHeight;
  for (let i = peakIdx - 1; i >= 0; i--) {
    if (y[i] > peakHeight) break;
    if (y[i] < leftMin) {
      leftMin = y[i];
      leftBase = i;
    }
  }

  let rightBase = peakIdx;
  let rightMin = peakHeight;
  for (let i = peakIdx + 1; i < n; i++) {
    if (y[i] > peakHeight) break;
    if (y[i] < rightMin) {
      rightMin = y[i];
      rightBase = i;
    }
  }

  const baseHeight = Math.max(leftMin, rightMin);
  const prominence = peakHeight - baseHeight;

  return { prominence, leftBase, rightBase };
}

/**
 * 计算峰的半高宽（Full Width at Half Maximum, FWHM）
 * 在峰高的一半处测量峰的宽度
 *
 * @param y y值数组
 * @param peakIdx 峰顶索引
 * @param leftBase 左基线索引
 * @param rightBase 右基线索引
 * @returns 峰宽（以数据点个数为单位）
 */
function calculatePeakWidth(
  y: number[],
  peakIdx: number,
  leftBase: number,
  rightBase: number
): number {
  const peakHeight = y[peakIdx];
  const baseHeight = Math.max(y[leftBase], y[rightBase]);
  const halfHeight = (peakHeight + baseHeight) / 2;

  let leftHalf = leftBase;
  for (let i = peakIdx - 1; i >= leftBase; i--) {
    if (y[i] <= halfHeight) {
      if (i + 1 <= peakIdx) {
        const ratio = (halfHeight - y[i]) / (y[i + 1] - y[i]);
        leftHalf = i + ratio;
      }
      break;
    }
  }

  let rightHalf = rightBase;
  for (let i = peakIdx + 1; i <= rightBase; i++) {
    if (y[i] <= halfHeight) {
      if (i - 1 >= peakIdx) {
        const ratio = (halfHeight - y[i]) / (y[i - 1] - y[i]);
        rightHalf = i - ratio;
      }
      break;
    }
  }

  return Math.abs(rightHalf - leftHalf);
}

/**
 * 对检测到的峰按高度降序排序
 *
 * @param peaks 峰列表
 * @returns 排序后的峰列表
 */
export function sortPeaksByHeight(peaks: DetectedPeak[]): DetectedPeak[] {
  return [...peaks].sort((a, b) => b.y - a.y);
}

/**
 * 对检测到的峰按x轴位置升序排序
 *
 * @param peaks 峰列表
 * @returns 排序后的峰列表
 */
export function sortPeaksByPosition(peaks: DetectedPeak[]): DetectedPeak[] {
  return [...peaks].sort((a, b) => a.x - b.x);
}

/**
 * 对检测到的峰按突出度降序排序
 *
 * @param peaks 峰列表
 * @returns 排序后的峰列表
 */
export function sortPeaksByProminence(peaks: DetectedPeak[]): DetectedPeak[] {
  return [...peaks].sort((a, b) => (b.prominence ?? 0) - (a.prominence ?? 0));
}

/**
 * 提取指定峰的峰顶区域数据点
 *
 * @param points 完整光谱数据
 * @param peak 检测到的峰
 * @param expandRatio 扩展比例（相对于峰宽，默认0.5）
 * @returns 峰顶区域的数据点
 */
export function extractPeakRegion(
  points: SpectrumPoint[],
  peak: DetectedPeak,
  expandRatio: number = 0.5
): SpectrumPoint[] {
  const width = peak.width ?? 3;
  const expand = Math.ceil(width * expandRatio);

  const startIdx = Math.max(0, (peak.leftIndex ?? peak.index - expand) - expand);
  const endIdx = Math.min(points.length - 1, (peak.rightIndex ?? peak.index + expand) + expand);

  return points.slice(startIdx, endIdx + 1);
}

/**
 * 计算峰面积（梯形积分法）
 *
 * @param points 光谱数据点
 * @param peak 检测到的峰
 * @returns 峰面积
 */
export function calculatePeakArea(
  points: SpectrumPoint[],
  peak: DetectedPeak
): number {
  const region = extractPeakRegion(points, peak, 0.2);
  if (region.length < 2) return 0;

  const baseY = Math.min(region[0].y, region[region.length - 1].y);
  let area = 0;

  for (let i = 1; i < region.length; i++) {
    const dx = region[i].x - region[i - 1].x;
    const avgY = (region[i].y + region[i - 1].y) / 2 - baseY;
    if (avgY > 0) {
      area += dx * avgY;
    }
  }

  return area;
}
