/**
 * 基线校正算法模块
 * 提供 ALS（非对称最小二乘）和多项式拟合两种基线校正方法
 */
import type {
  SpectrumPoint,
  BaselineResult,
  ALSParams,
  PolynomialParams,
} from '../../types/spectrum';

/**
 * 使用 ALS（非对称最小二乘）算法进行基线校正
 * ALS 是一种迭代加权的平滑算法，对光谱中的峰信号具有鲁棒性
 *
 * 算法原理：
 * 1. 初始化权重向量为全1
 * 2. 使用加权最小二乘拟合基线
 * 3. 残差大于0的点（在基线之上）权重设为p，残差小于等于0的点权重设为1-p
 * 4. 重复迭代直到收敛或达到最大迭代次数
 *
 * @param points 光谱数据点
 * @param params ALS算法参数
 * @returns 基线校正结果（校正后数据和估计的基线）
 */
export function correctBaselineALS(
  points: SpectrumPoint[],
  params: ALSParams = {}
): BaselineResult {
  const {
    lambda = 1e6,
    p = 0.05,
    maxIterations = 50,
    tolerance = 1e-6,
  } = params;

  const n = points.length;
  if (n < 3) {
    return {
      corrected: points.map((pt) => ({ ...pt })),
      baseline: points.map((pt) => ({ ...pt, y: 0 })),
    };
  }

  const y = points.map((pt) => pt.y);
  let w = new Array(n).fill(1.0);
  let baseline = new Array(n).fill(0.0);

  for (let iter = 0; iter < maxIterations; iter++) {
    const newBaseline = weightedSmoothingSpline(y, w, lambda);
    let maxDiff = 0;
    for (let i = 0; i < n; i++) {
      maxDiff = Math.max(maxDiff, Math.abs(newBaseline[i] - baseline[i]));
    }
    baseline = newBaseline;

    if (maxDiff < tolerance) break;

    for (let i = 0; i < n; i++) {
      const residual = y[i] - baseline[i];
      w[i] = residual > 0 ? p : 1 - p;
    }
  }

  const corrected: SpectrumPoint[] = points.map((pt, i) => ({
    x: pt.x,
    y: pt.y - baseline[i],
  }));

  const baselinePoints: SpectrumPoint[] = points.map((pt, i) => ({
    x: pt.x,
    y: baseline[i],
  }));

  return { corrected, baseline: baselinePoints };
}

/**
 * 加权平滑样条（用于ALS算法内部）
 * 使用第二差分矩阵实现平滑惩罚
 *
 * @param y 观测值数组
 * @param w 权重数组
 * @param lambda 平滑参数
 * @returns 平滑后的基线值
 */
function weightedSmoothingSpline(y: number[], w: number[], lambda: number): number[] {
  const n = y.length;
  const result = new Array(n).fill(0);

  if (n <= 2) {
    return y.slice();
  }

  const diag = new Array(n).fill(0);
  const subDiag = new Array(n - 1).fill(0);
  const sub2Diag = new Array(n - 2).fill(0);
  const rhs = new Array(n).fill(0);

  for (let i = 0; i < n; i++) {
    diag[i] = w[i];
    rhs[i] = w[i] * y[i];
  }

  diag[0] += lambda;
  diag[1] += lambda * 5;
  for (let i = 2; i < n - 2; i++) {
    diag[i] += lambda * 6;
  }
  diag[n - 2] += lambda * 5;
  diag[n - 1] += lambda;

  subDiag[0] -= lambda * 2;
  for (let i = 1; i < n - 2; i++) {
    subDiag[i] -= lambda * 4;
  }
  subDiag[n - 2] -= lambda * 2;

  for (let i = 0; i < n - 2; i++) {
    sub2Diag[i] = lambda;
  }

  return solveTridiagonalSystem(diag, subDiag, sub2Diag, rhs);
}

/**
 * 求解三对角线性方程组（追赶法/Thomas算法）
 * 用于高效求解加权平滑样条中的线性系统
 *
 * @param diag 主对角线元素
 * @param subDiag 次对角线元素（下方）
 * @param sub2Diag 次次对角线元素（下方第二行）
 * @param rhs 右端项
 * @returns 方程组的解
 */
function solveTridiagonalSystem(
  diag: number[],
  subDiag: number[],
  sub2Diag: number[],
  rhs: number[]
): number[] {
  const n = diag.length;
  const a = diag.slice();
  const b = subDiag.slice();
  const c = sub2Diag.slice();
  const d = rhs.slice();

  for (let i = 1; i < n; i++) {
    const factor = b[i - 1] / a[i - 1];
    a[i] -= factor * b[i - 1];
    if (i < n - 1) {
      b[i] -= factor * c[i - 1];
    }
    d[i] -= factor * d[i - 1];
  }

  for (let i = 2; i < n; i++) {
    const factor = c[i - 2] / a[i - 2];
    a[i] -= factor * c[i - 2];
    d[i] -= factor * d[i - 2];
  }

  const x = new Array(n).fill(0);
  x[n - 1] = d[n - 1] / a[n - 1];
  x[n - 2] = (d[n - 2] - b[n - 2] * x[n - 1]) / a[n - 2];
  for (let i = n - 3; i >= 0; i--) {
    x[i] = (d[i] - b[i] * x[i + 1] - c[i] * x[i + 2]) / a[i];
  }

  return x;
}

/**
 * 使用多项式拟合进行基线校正
 * 首先识别低强度点（分位数筛选），然后用多项式拟合这些点作为基线
 *
 * 算法原理：
 * 1. 对光谱数据按y值排序，选取最低quantile比例的点
 * 2. 对这些点进行多项式最小二乘拟合
 * 3. 用拟合得到的多项式作为基线，从原始数据中减去
 *
 * @param points 光谱数据点
 * @param params 多项式拟合参数
 * @returns 基线校正结果（校正后数据和估计的基线）
 */
export function correctBaselinePolynomial(
  points: SpectrumPoint[],
  params: PolynomialParams = {}
): BaselineResult {
  const { order = 3, quantile = 0.1 } = params;

  const n = points.length;
  if (n < order + 1) {
    return {
      corrected: points.map((pt) => ({ ...pt })),
      baseline: points.map((pt) => ({ ...pt, y: 0 })),
    };
  }

  const sortedIndices = points
    .map((pt, idx) => ({ idx, y: pt.y }))
    .sort((a, b) => a.y - b.y);

  const nSelected = Math.max(order + 1, Math.floor(n * quantile));
  const selectedIndices = sortedIndices.slice(0, nSelected).map((s) => s.idx);

  const xs: number[] = [];
  const ys: number[] = [];
  for (const idx of selectedIndices) {
    xs.push(points[idx].x);
    ys.push(points[idx].y);
  }

  const coefficients = polynomialFit(xs, ys, order);

  const baseline: SpectrumPoint[] = points.map((pt) => ({
    x: pt.x,
    y: evaluatePolynomial(pt.x, coefficients),
  }));

  const corrected: SpectrumPoint[] = points.map((pt, i) => ({
    x: pt.x,
    y: pt.y - baseline[i].y,
  }));

  return { corrected, baseline };
}

/**
 * 多项式最小二乘拟合
 * 使用范德蒙德矩阵和最小二乘法求解多项式系数
 *
 * @param x x值数组
 * @param y y值数组
 * @param order 多项式阶数
 * @returns 多项式系数数组（从低次到高次）
 */
function polynomialFit(x: number[], y: number[], order: number): number[] {
  const n = x.length;
  const m = order + 1;

  const A: number[][] = [];
  const b: number[] = y.slice();

  for (let i = 0; i < n; i++) {
    const row: number[] = [];
    let power = 1;
    for (let j = 0; j < m; j++) {
      row.push(power);
      power *= x[i];
    }
    A.push(row);
  }

  const AtA: number[][] = [];
  const Atb: number[] = [];

  for (let i = 0; i < m; i++) {
    AtA.push(new Array(m).fill(0));
    Atb.push(0);
    for (let j = 0; j < m; j++) {
      for (let k = 0; k < n; k++) {
        AtA[i][j] += A[k][i] * A[k][j];
      }
    }
    for (let k = 0; k < n; k++) {
      Atb[i] += A[k][i] * b[k];
    }
  }

  return solveLinearSystem(AtA, Atb);
}

/**
 * 使用高斯消元法求解线性方程组 Ax = b
 *
 * @param A 系数矩阵
 * @param b 右端项
 * @returns 解向量
 */
function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = A.length;
  const augmented: number[][] = [];

  for (let i = 0; i < n; i++) {
    augmented.push([...A[i], b[i]]);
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
    if (Math.abs(pivot) < 1e-12) continue;

    for (let j = col; j <= n; j++) {
      augmented[col][j] /= pivot;
    }

    for (let row = 0; row < n; row++) {
      if (row !== col && Math.abs(augmented[row][col]) > 1e-12) {
        const factor = augmented[row][col];
        for (let j = col; j <= n; j++) {
          augmented[row][j] -= factor * augmented[col][j];
        }
      }
    }
  }

  const x: number[] = [];
  for (let i = 0; i < n; i++) {
    x.push(augmented[i][n]);
  }
  return x;
}

/**
 * 计算多项式在给定点的值
 *
 * @param x 输入x值
 * @param coefficients 多项式系数（从低次到高次）
 * @returns 多项式值
 */
function evaluatePolynomial(x: number, coefficients: number[]): number {
  let result = 0;
  let power = 1;
  for (const coef of coefficients) {
    result += coef * power;
    power *= x;
  }
  return result;
}

/**
 * 自动选择并执行基线校正
 * 当数据点少时使用多项式，否则使用ALS
 *
 * @param points 光谱数据点
 * @param method 方法类型：'ALS' 或 'POLYNOMIAL'
 * @param params 算法参数
 * @returns 基线校正结果
 */
export function correctBaseline(
  points: SpectrumPoint[],
  method: 'ALS' | 'POLYNOMIAL' = 'ALS',
  params?: ALSParams | PolynomialParams
): BaselineResult {
  if (method === 'POLYNOMIAL') {
    return correctBaselinePolynomial(points, params as PolynomialParams);
  }
  return correctBaselineALS(points, params as ALSParams);
}
