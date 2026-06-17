/**
 * 光谱归一化算法模块
 * 提供最大最小归一化、面积归一化、向量归一化三种方法
 */
import type {
  SpectrumPoint,
  NormalizationParams,
} from '../../types/spectrum';

/**
 * 最大最小归一化（Min-Max Normalization）
 * 将光谱数据线性缩放到指定的 [min, max] 区间
 *
 * 算法原理：
 * y_normalized = min + (y - y_min) * (max - min) / (y_max - y_min)
 *
 * 适用场景：
 * - 需要将不同光谱的强度缩放到相同范围便于比较
 * - 保留原始数据的相对形状
 * - 对异常值敏感，建议先去除异常值
 *
 * @param points 光谱数据点
 * @param params 归一化参数（min和max）
 * @returns 归一化后的数据点
 */
export function normalizeMinMax(
  points: SpectrumPoint[],
  params: NormalizationParams = {}
): SpectrumPoint[] {
  const { min = 0, max = 1 } = params;
  const n = points.length;
  if (n === 0) return [];

  let yMin = Infinity;
  let yMax = -Infinity;
  for (const pt of points) {
    if (pt.y < yMin) yMin = pt.y;
    if (pt.y > yMax) yMax = pt.y;
  }

  const range = yMax - yMin;
  if (Math.abs(range) < 1e-12) {
    const mid = (min + max) / 2;
    return points.map((pt) => ({ x: pt.x, y: mid }));
  }

  const targetRange = max - min;
  return points.map((pt) => ({
    x: pt.x,
    y: min + ((pt.y - yMin) / range) * targetRange,
  }));
}

/**
 * 面积归一化（Area Normalization）
 * 将光谱曲线下的总面积标准化为1（或指定值）
 * 假设x轴是等间隔的，使用梯形法计算面积
 *
 * 算法原理：
 * 1. 使用梯形积分法计算光谱曲线下的总面积
 * 2. 将所有y值除以总面积
 * 3. 归一化后总面积 = 1
 *
 * 适用场景：
 * - 不同样品浓度或样品量差异导致的整体强度变化
 * - 色谱峰面积定量分析
 * - 比较相对丰度而非绝对强度
 *
 * @param points 光谱数据点
 * @param targetArea 目标面积（默认1.0）
 * @returns 归一化后的数据点
 */
export function normalizeArea(
  points: SpectrumPoint[],
  targetArea: number = 1.0
): SpectrumPoint[] {
  const n = points.length;
  if (n === 0) return [];
  if (n < 2) {
    if (points[0].y === 0) return points.map((pt) => ({ ...pt }));
    return points.map((pt) => ({ x: pt.x, y: targetArea }));
  }

  const area = trapezoidalIntegration(points);

  if (Math.abs(area) < 1e-12) {
    return points.map((pt) => ({ ...pt }));
  }

  const scaleFactor = targetArea / area;
  return points.map((pt) => ({
    x: pt.x,
    y: pt.y * scaleFactor,
  }));
}

/**
 * 向量归一化（Vector Normalization / L2 Normalization）
 * 将光谱视为向量，归一化使其欧几里得范数（L2范数）为1
 *
 * 算法原理：
 * 1. 计算所有y值的平方和
 * 2. 计算L2范数 = sqrt(平方和)
 * 3. 将所有y值除以L2范数
 *
 * 适用场景：
 * - 基于向量相似度的光谱匹配（如余弦相似度）
 * - 机器学习特征预处理
 * - 不考虑绝对强度，只考虑相对模式
 *
 * @param points 光谱数据点
 * @returns 归一化后的数据点
 */
export function normalizeVector(
  points: SpectrumPoint[]
): SpectrumPoint[] {
  const n = points.length;
  if (n === 0) return [];

  let sumSquares = 0;
  for (const pt of points) {
    sumSquares += pt.y * pt.y;
  }

  const norm = Math.sqrt(sumSquares);
  if (norm < 1e-12) {
    return points.map((pt) => ({ ...pt }));
  }

  return points.map((pt) => ({
    x: pt.x,
    y: pt.y / norm,
  }));
}

/**
 * 标准正态变量变换（Standard Normal Variate, SNV）
 * 每行独立进行均值中心化和标准差标准化
 *
 * 算法原理：
 * y_snv = (y - mean(y)) / std(y)
 *
 * 适用场景：
 * - 消除固体颗粒大小差异导致的散射影响（近红外光谱）
 * - 不同样品间的基线偏移和缩放差异
 *
 * @param points 光谱数据点
 * @returns SNV变换后的数据点
 */
export function normalizeSNV(points: SpectrumPoint[]): SpectrumPoint[] {
  const n = points.length;
  if (n === 0) return [];

  let sum = 0;
  for (const pt of points) {
    sum += pt.y;
  }
  const mean = sum / n;

  let sumSquaredDiff = 0;
  for (const pt of points) {
    const diff = pt.y - mean;
    sumSquaredDiff += diff * diff;
  }
  const std = Math.sqrt(sumSquaredDiff / (n - 1));

  if (std < 1e-12) {
    return points.map((pt) => ({ x: pt.x, y: 0 }));
  }

  return points.map((pt) => ({
    x: pt.x,
    y: (pt.y - mean) / std,
  }));
}

/**
 * 梯形积分法计算曲线下面积
 *
 * @param points 数据点
 * @returns 积分值（面积）
 */
function trapezoidalIntegration(points: SpectrumPoint[]): number {
  let area = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const avgY = (points[i].y + points[i - 1].y) / 2;
    area += dx * avgY;
  }
  return Math.abs(area);
}

/**
 * 自动选择并执行归一化
 *
 * @param points 光谱数据点
 * @param method 归一化方法：'MIN_MAX' | 'AREA' | 'VECTOR' | 'SNV'
 * @param params 归一化参数（仅MIN_MAX需要）
 * @returns 归一化后的数据点
 */
export function normalize(
  points: SpectrumPoint[],
  method: 'MIN_MAX' | 'AREA' | 'VECTOR' | 'SNV' = 'MIN_MAX',
  params?: NormalizationParams
): SpectrumPoint[] {
  switch (method) {
    case 'AREA':
      return normalizeArea(points, params?.max ?? 1.0);
    case 'VECTOR':
      return normalizeVector(points);
    case 'SNV':
      return normalizeSNV(points);
    case 'MIN_MAX':
    default:
      return normalizeMinMax(points, params);
  }
}
