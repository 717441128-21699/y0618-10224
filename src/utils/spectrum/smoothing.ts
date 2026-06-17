/**
 * 光谱平滑算法模块
 * 提供 Savitzky-Golay 滤波和移动平均两种平滑方法
 */
import type {
  SpectrumPoint,
  SavitzkyGolayParams,
  MovingAverageParams,
} from '../../types/spectrum';

/**
 * Savitzky-Golay 平滑滤波
 * 基于局部多项式最小二乘拟合的平滑方法，能较好地保留峰形和峰高
 *
 * 算法原理：
 * 1. 在每个数据点周围取一个窗口
 * 2. 用指定阶数的多项式对窗口内的数据进行最小二乘拟合
 * 3. 用拟合多项式在该点的值作为平滑后的值
 * 4. 支持同时计算导数（derivativeOrder > 0 时）
 *
 * @param points 光谱数据点
 * @param params Savitzky-Golay 参数
 * @returns 平滑后的数据点
 */
export function smoothSavitzkyGolay(
  points: SpectrumPoint[],
  params: SavitzkyGolayParams = {}
): SpectrumPoint[] {
  const {
    windowSize = 5,
    order = 2,
    derivativeOrder = 0,
  } = params;

  const n = points.length;
  if (n === 0) return [];
  if (n < windowSize) {
    return points.map((pt) => ({ ...pt }));
  }

  let adjustedWindowSize = windowSize;
  if (adjustedWindowSize % 2 === 0) {
    adjustedWindowSize++;
  }
  if (adjustedWindowSize < order + 2) {
    adjustedWindowSize = order + 2;
    if (adjustedWindowSize % 2 === 0) adjustedWindowSize++;
  }
  if (adjustedWindowSize > n) {
    adjustedWindowSize = n % 2 === 1 ? n : n - 1;
  }

  const halfWindow = Math.floor(adjustedWindowSize / 2);
  const coefficients = computeSavitzkyGolayCoefficients(
    adjustedWindowSize,
    order,
    derivativeOrder
  );

  const y = points.map((pt) => pt.y);
  const smoothedY = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = -halfWindow; j <= halfWindow; j++) {
      let idx = i + j;
      if (idx < 0) idx = -idx;
      if (idx >= n) idx = 2 * (n - 1) - idx;
      sum += coefficients[j + halfWindow] * y[idx];
    }
    smoothedY[i] = sum;
  }

  return points.map((pt, i) => ({
    x: pt.x,
    y: smoothedY[i],
  }));
}

/**
 * 计算 Savitzky-Golay 滤波系数
 * 通过构造卷积矩阵并求解最小二乘问题得到系数
 *
 * @param windowSize 窗口大小（必须为奇数）
 * @param polynomialOrder 多项式阶数
 * @param derivativeOrder 导数阶数
 * @returns 滤波系数数组
 */
function computeSavitzkyGolayCoefficients(
  windowSize: number,
  polynomialOrder: number,
  derivativeOrder: number
): number[] {
  const halfWindow = Math.floor(windowSize / 2);
  const A: number[][] = [];

  for (let i = -halfWindow; i <= halfWindow; i++) {
    const row: number[] = [];
    for (let j = 0; j <= polynomialOrder; j++) {
      row.push(Math.pow(i, j));
    }
    A.push(row);
  }

  const AtA: number[][] = [];
  for (let i = 0; i <= polynomialOrder; i++) {
    AtA.push(new Array(polynomialOrder + 1).fill(0));
    for (let j = 0; j <= polynomialOrder; j++) {
      for (let k = 0; k < windowSize; k++) {
        AtA[i][j] += A[k][i] * A[k][j];
      }
    }
  }

  const invAtA = invertMatrix(AtA);

  const coefficients: number[] = [];
  for (let k = 0; k < windowSize; k++) {
    let c = 0;
    for (let i = 0; i <= polynomialOrder; i++) {
      c += invAtA[derivativeOrder][i] * A[k][i];
    }
    if (derivativeOrder > 0) {
      c *= factorial(derivativeOrder);
    }
    coefficients.push(c);
  }

  return coefficients;
}

/**
 * 矩阵求逆（使用高斯-约旦消元法）
 *
 * @param matrix 输入方阵
 * @returns 逆矩阵
 */
function invertMatrix(matrix: number[][]): number[][] {
  const n = matrix.length;
  const augmented: number[][] = [];

  for (let i = 0; i < n; i++) {
    augmented.push([...matrix[i]]);
    for (let j = 0; j < n; j++) {
      augmented[i].push(i === j ? 1 : 0);
    }
  }

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(augmented[row][col]) > Math.abs(augmented[maxRow][col])) {
        maxRow = row;
      }
    }
    [augmented[col], augmented[maxRow]] = [augmented[maxRow], augmented[col]];

    const pivot = augmented[col][col];
    if (Math.abs(pivot) < 1e-12) {
      throw new Error('矩阵奇异，无法求逆');
    }
    for (let j = 0; j < 2 * n; j++) {
      augmented[col][j] /= pivot;
    }

    for (let row = 0; row < n; row++) {
      if (row !== col && Math.abs(augmented[row][col]) > 1e-12) {
        const factor = augmented[row][col];
        for (let j = 0; j < 2 * n; j++) {
          augmented[row][j] -= factor * augmented[col][j];
        }
      }
    }
  }

  const result: number[][] = [];
  for (let i = 0; i < n; i++) {
    result.push(augmented[i].slice(n));
  }
  return result;
}

/**
 * 计算阶乘
 *
 * @param n 非负整数
 * @returns n的阶乘
 */
function factorial(n: number): number {
  let result = 1;
  for (let i = 2; i <= n; i++) {
    result *= i;
  }
  return result;
}

/**
 * 移动平均平滑
 * 使用滑动窗口计算平均值，简单高效但可能导致峰展宽
 *
 * 算法原理：
 * 1. 在每个数据点周围取一个窗口
 * 2. 计算窗口内所有点的算术平均值
 * 3. 用平均值作为该点平滑后的值
 * 4. 支持多种边缘处理模式
 *
 * @param points 光谱数据点
 * @param params 移动平均参数
 * @returns 平滑后的数据点
 */
export function smoothMovingAverage(
  points: SpectrumPoint[],
  params: MovingAverageParams = {}
): SpectrumPoint[] {
  const {
    windowSize = 5,
    mode = 'reflect',
  } = params;

  const n = points.length;
  if (n === 0) return [];
  if (n < windowSize) {
    return points.map((pt) => ({ ...pt }));
  }

  const halfWindow = Math.floor(windowSize / 2);
  const y = points.map((pt) => pt.y);
  const smoothedY = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    let sum = 0;
    let count = 0;
    for (let j = -halfWindow; j <= halfWindow; j++) {
      const idx = getIndex(i + j, n, mode);
      if (idx >= 0 && idx < n) {
        sum += y[idx];
        count++;
      }
    }
    smoothedY[i] = count > 0 ? sum / count : y[i];
  }

  return points.map((pt, i) => ({
    x: pt.x,
    y: smoothedY[i],
  }));
}

/**
 * 根据边缘处理模式获取索引
 *
 * @param rawIndex 原始索引（可能越界）
 * @param length 数组长度
 * @param mode 边缘处理模式
 * @returns 处理后的有效索引
 */
function getIndex(
  rawIndex: number,
  length: number,
  mode: 'reflect' | 'nearest' | 'zero' | 'trim'
): number {
  if (length === 0) return -1;

  if (rawIndex >= 0 && rawIndex < length) {
    return rawIndex;
  }

  switch (mode) {
    case 'reflect':
      if (rawIndex < 0) {
        return -rawIndex;
      }
      return 2 * (length - 1) - rawIndex;

    case 'nearest':
      if (rawIndex < 0) return 0;
      return length - 1;

    case 'zero':
      return -1;

    case 'trim':
      if (rawIndex < 0 || rawIndex >= length) {
        return -1;
      }
      return rawIndex;

    default:
      return rawIndex;
  }
}

/**
 * 自动选择并执行平滑
 * 默认使用 Savitzky-Golay 方法，因为它能更好地保留峰形
 *
 * @param points 光谱数据点
 * @param method 平滑方法：'SAVITZKY_GOLAY' 或 'MOVING_AVERAGE'
 * @param params 算法参数
 * @returns 平滑后的数据点
 */
export function smooth(
  points: SpectrumPoint[],
  method: 'SAVITZKY_GOLAY' | 'MOVING_AVERAGE' = 'SAVITZKY_GOLAY',
  params?: SavitzkyGolayParams | MovingAverageParams
): SpectrumPoint[] {
  if (method === 'MOVING_AVERAGE') {
    return smoothMovingAverage(points, params as MovingAverageParams);
  }
  return smoothSavitzkyGolay(points, params as SavitzkyGolayParams);
}
