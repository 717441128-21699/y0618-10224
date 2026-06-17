/**
 * 光谱相似度匹配算法模块
 * 提供欧氏距离、余弦相似度、皮尔逊相关系数、点积四种匹配方法
 */
import type {
  SpectrumPoint,
  SpectrumData,
  MatchResult,
  MatchingMethod,
  SpectrumSearchResult,
} from '../../types/spectrum';

/**
 * 计算两条光谱之间的欧氏距离
 * 欧氏距离衡量两个向量在空间中的直线距离，值越小越相似
 *
 * 算法原理：
 * distance = sqrt(Σ(y1_i - y2_i)²)
 *
 * 特点：
 * - 对绝对强度差异敏感
 * - 适用于强度定量比较
 * - 未归一化时可能受基线偏移影响
 *
 * @param points1 光谱1数据点
 * @param points2 光谱2数据点
 * @returns 欧氏距离
 */
export function euclideanDistance(
  points1: SpectrumPoint[],
  points2: SpectrumPoint[]
): number {
  const aligned = alignSpectra(points1, points2);
  if (aligned.y1.length === 0) return Infinity;

  let sumSquares = 0;
  const n = aligned.y1.length;
  for (let i = 0; i < n; i++) {
    const diff = aligned.y1[i] - aligned.y2[i];
    sumSquares += diff * diff;
  }
  return Math.sqrt(sumSquares);
}

/**
 * 计算两条光谱之间的余弦相似度
 * 余弦相似度衡量两个向量方向的一致性，取值范围[-1, 1]，越接近1越相似
 *
 * 算法原理：
 * similarity = (Σy1_i * y2_i) / (sqrt(Σy1_i²) * sqrt(Σy2_i²))
 *
 * 特点：
 * - 对向量的缩放不敏感（只关注方向）
 * - 适用于形状相似性比较
 * - 建议先做向量归一化
 *
 * @param points1 光谱1数据点
 * @param points2 光谱2数据点
 * @returns 余弦相似度 (-1 到 1)
 */
export function cosineSimilarity(
  points1: SpectrumPoint[],
  points2: SpectrumPoint[]
): number {
  const aligned = alignSpectra(points1, points2);
  const n = aligned.y1.length;
  if (n === 0) return 0;

  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;

  for (let i = 0; i < n; i++) {
    dotProduct += aligned.y1[i] * aligned.y2[i];
    norm1 += aligned.y1[i] * aligned.y1[i];
    norm2 += aligned.y2[i] * aligned.y2[i];
  }

  if (norm1 < 1e-12 || norm2 < 1e-12) return 0;

  return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
}

/**
 * 计算两条光谱之间的皮尔逊相关系数
 * 皮尔逊相关系数衡量两个变量之间的线性相关性，取值范围[-1, 1]
 *
 * 算法原理：
 * r = Σ((y1_i - mean(y1)) * (y2_i - mean(y2))) / (std(y1) * std(y2) * (n-1))
 *
 * 特点：
 * - 对基线偏移和整体缩放不敏感
 * - 适合比较光谱形状的相似性
 * - 需要数据点之间一一对应
 *
 * @param points1 光谱1数据点
 * @param points2 光谱2数据点
 * @returns 皮尔逊相关系数 (-1 到 1)
 */
export function pearsonCorrelation(
  points1: SpectrumPoint[],
  points2: SpectrumPoint[]
): number {
  const aligned = alignSpectra(points1, points2);
  const n = aligned.y1.length;
  if (n < 2) return 0;

  let sum1 = 0;
  let sum2 = 0;
  for (let i = 0; i < n; i++) {
    sum1 += aligned.y1[i];
    sum2 += aligned.y2[i];
  }
  const mean1 = sum1 / n;
  const mean2 = sum2 / n;

  let num = 0;
  let den1 = 0;
  let den2 = 0;

  for (let i = 0; i < n; i++) {
    const diff1 = aligned.y1[i] - mean1;
    const diff2 = aligned.y2[i] - mean2;
    num += diff1 * diff2;
    den1 += diff1 * diff1;
    den2 += diff2 * diff2;
  }

  if (den1 < 1e-12 || den2 < 1e-12) return 0;

  return num / Math.sqrt(den1 * den2);
}

/**
 * 计算两条光谱之间的点积（内积）
 * 点积衡量两个向量的投影相似程度
 *
 * 算法原理：
 * dotProduct = Σy1_i * y2_i
 *
 * 特点：
 * - 结果受向量长度影响
 * - 建议先做向量归一化，使其范围为 [0, 1]
 * - 在质谱库检索中常用Hits算法基于点积
 *
 * @param points1 光谱1数据点
 * @param points2 光谱2数据点
 * @returns 点积值
 */
export function dotProduct(
  points1: SpectrumPoint[],
  points2: SpectrumPoint[]
): number {
  const aligned = alignSpectra(points1, points2);
  const n = aligned.y1.length;
  if (n === 0) return 0;

  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += aligned.y1[i] * aligned.y2[i];
  }
  return sum;
}

/**
 * 将两条光谱对齐到相同的x轴采样点
 * 使用线性插值将两条光谱重采样到公共x轴网格
 *
 * @param points1 光谱1数据点
 * @param points2 光谱2数据点
 * @returns 对齐后的y值数组
 */
function alignSpectra(
  points1: SpectrumPoint[],
  points2: SpectrumPoint[]
): { y1: number[]; y2: number[] } {
  if (points1.length === 0 || points2.length === 0) {
    return { y1: [], y2: [] };
  }

  if (
    points1.length === points2.length &&
    isSameXAxis(points1, points2)
  ) {
    return {
      y1: points1.map((p) => p.y),
      y2: points2.map((p) => p.y),
    };
  }

  const xMin = Math.max(points1[0].x, points2[0].x);
  const xMax = Math.min(
    points1[points1.length - 1].x,
    points2[points2.length - 1].x
  );

  if (xMax <= xMin) {
    return { y1: [], y2: [] };
  }

  const nPoints = Math.min(points1.length, points2.length, 1000);
  const step = (xMax - xMin) / (nPoints - 1);

  const y1: number[] = [];
  const y2: number[] = [];

  for (let i = 0; i < nPoints; i++) {
    const x = xMin + i * step;
    y1.push(interpolateLinear(points1, x));
    y2.push(interpolateLinear(points2, x));
  }

  return { y1, y2 };
}

/**
 * 检查两条光谱是否具有相同的x轴
 *
 * @param points1 光谱1数据点
 * @param points2 光谱2数据点
 * @param tolerance 容差
 * @returns 是否相同
 */
function isSameXAxis(
  points1: SpectrumPoint[],
  points2: SpectrumPoint[],
  tolerance: number = 1e-6
): boolean {
  for (let i = 0; i < points1.length; i++) {
    if (Math.abs(points1[i].x - points2[i].x) > tolerance) {
      return false;
    }
  }
  return true;
}

/**
 * 线性插值
 *
 * @param points 数据点（按x升序排列）
 * @param x 要插值的x值
 * @returns 插值后的y值
 */
function interpolateLinear(points: SpectrumPoint[], x: number): number {
  const n = points.length;
  if (n === 0) return 0;
  if (x <= points[0].x) return points[0].y;
  if (x >= points[n - 1].x) return points[n - 1].y;

  let lo = 0;
  let hi = n - 1;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (points[mid].x < x) {
      lo = mid + 1;
    } else if (points[mid].x > x) {
      hi = mid - 1;
    } else {
      return points[mid].y;
    }
  }

  const i = Math.max(0, Math.min(n - 2, hi));
  const x0 = points[i].x;
  const x1 = points[i + 1].x;
  const y0 = points[i].y;
  const y1 = points[i + 1].y;

  if (Math.abs(x1 - x0) < 1e-12) return y0;
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
}

/**
 * 将距离值转换为相似度分数（0到1之间）
 * 使用指数衰减函数：score = exp(-distance / scale)
 *
 * @param distance 原始距离值
 * @param scale 缩放因子（默认1）
 * @returns 相似度分数
 */
function distanceToScore(distance: number, scale: number = 1): number {
  if (!isFinite(distance)) return 0;
  if (distance <= 0) return 1;
  return Math.exp(-distance / scale);
}

/**
 * 将相似度值（如余弦、皮尔逊）标准化到 [0, 1] 区间
 *
 * @param similarity 原始相似度值
 * @returns 标准化后的分数
 */
function similarityToScore(similarity: number): number {
  return (similarity + 1) / 2;
}

/**
 * 使用指定方法计算两条光谱的匹配结果
 *
 * @param spectrum1 光谱1
 * @param spectrum2 光谱2
 * @param method 匹配方法
 * @returns 匹配结果（包含分数、距离、方法）
 */
export function matchSpectra(
  spectrum1: SpectrumPoint[] | SpectrumData,
  spectrum2: SpectrumPoint[] | SpectrumData,
  method: MatchingMethod = 'COSINE'
): MatchResult {
  const points1 = Array.isArray(spectrum1) ? spectrum1 : spectrum1.points;
  const points2 = Array.isArray(spectrum2) ? spectrum2 : spectrum2.points;

  switch (method) {
    case 'EUCLIDEAN': {
      const distance = euclideanDistance(points1, points2);
      return {
        score: distanceToScore(distance),
        distance,
        method,
      };
    }

    case 'COSINE': {
      const similarity = cosineSimilarity(points1, points2);
      return {
        score: similarityToScore(similarity),
        distance: 1 - similarity,
        method,
      };
    }

    case 'PEARSON': {
      const similarity = pearsonCorrelation(points1, points2);
      return {
        score: similarityToScore(similarity),
        distance: 1 - similarity,
        method,
      };
    }

    case 'DOT_PRODUCT': {
      const product = dotProduct(points1, points2);
      const norm1 = Math.sqrt(points1.reduce((s, p) => s + p.y * p.y, 0));
      const norm2 = Math.sqrt(points2.reduce((s, p) => s + p.y * p.y, 0));
      const normalizedProduct = norm1 > 0 && norm2 > 0 ? product / (norm1 * norm2) : 0;
      return {
        score: similarityToScore(normalizedProduct),
        distance: 1 - normalizedProduct,
        method,
      };
    }

    default:
      return { score: 0, distance: Infinity, method };
  }
}

/**
 * 在光谱库中搜索最相似的光谱
 *
 * @param query 查询光谱
 * @param library 光谱库（光谱数组）
 * @param method 匹配方法
 * @param topK 返回前K个结果（默认返回全部）
 * @returns 搜索结果，按相似度降序排列
 */
export function searchSpectrumLibrary(
  query: SpectrumPoint[] | SpectrumData,
  library: SpectrumData[],
  method: MatchingMethod = 'COSINE',
  topK?: number
): SpectrumSearchResult[] {
  const results: SpectrumSearchResult[] = library.map((spectrum, index) => ({
    spectrum,
    match: matchSpectra(query, spectrum, method),
    rank: index,
  }));

  results.sort((a, b) => b.match.score - a.match.score);

  results.forEach((r, i) => {
    r.rank = i + 1;
  });

  return topK ? results.slice(0, topK) : results;
}
