/**
 * 光谱数据类型定义模块
 * 提供光谱处理所需的核心数据结构和类型
 */

/** 光谱数据点 */
export interface SpectrumPoint {
  /** x轴值（波长、波数、质量等） */
  x: number;
  /** y轴值（强度、吸光度等） */
  y: number;
}

/** 光谱元数据 */
export interface SpectrumMetadata {
  /** 光谱标题 */
  title?: string;
  /** 数据类型：红外、拉曼、质谱等 */
  dataType?: string;
  /** x轴单位 */
  xUnits?: string;
  /** y轴单位 */
  yUnits?: string;
  /** 最大x值 */
  xMax?: number;
  /** 最小x值 */
  xMin?: number;
  /** 最大y值 */
  yMax?: number;
  /** 最小y值 */
  yMin?: number;
  /** 数据点数 */
  nPoints?: number;
  /** 采样日期 */
  date?: string;
  /** 样品名称 */
  sampleName?: string;
  /** 仪器型号 */
  instrument?: string;
  /** 其他自定义元数据 */
  [key: string]: string | number | undefined;
}

/** 光谱数据结构 */
export interface SpectrumData {
  /** 唯一标识符 */
  id: string;
  /** 光谱名称 */
  name: string;
  /** 光谱数据点数组 */
  points: SpectrumPoint[];
  /** 元数据 */
  metadata: SpectrumMetadata;
  /** 文件格式来源 */
  sourceFormat?: SpectrumFormat;
  /** 创建时间戳 */
  createdAt?: number;
  /** 最后更新时间戳 */
  updatedAt?: number;
}

/** 支持的光谱文件格式 */
export type SpectrumFormat = 'JCAMP-DX' | 'CSV' | 'TXT' | 'MSP';

/** 文件解析结果 */
export interface ParseResult {
  /** 解析是否成功 */
  success: boolean;
  /** 解析出的光谱数据 */
  data?: SpectrumData;
  /** 错误信息 */
  error?: string;
  /** 警告信息 */
  warnings?: string[];
}

/** 基线校正方法 */
export type BaselineMethod = 'ALS' | 'POLYNOMIAL';

/** ALS基线校正参数 */
export interface ALSParams {
  /** 平滑参数 (默认1e6) */
  lambda?: number;
  /** 权重参数 (默认0.05) */
  p?: number;
  /** 最大迭代次数 (默认50) */
  maxIterations?: number;
  /** 收敛阈值 (默认1e-6) */
  tolerance?: number;
}

/** 多项式基线校正参数 */
export interface PolynomialParams {
  /** 多项式阶数 (默认3) */
  order?: number;
  /** 用于拟合的点的百分比 (默认0.1，即10%) */
  quantile?: number;
}

/** 基线校正参数 */
export type BaselineParams = ALSParams | PolynomialParams;

/** 基线校正结果 */
export interface BaselineResult {
  /** 校正后的数据点 */
  corrected: SpectrumPoint[];
  /** 估计的基线 */
  baseline: SpectrumPoint[];
}

/** 平滑方法 */
export type SmoothingMethod = 'SAVITZKY_GOLAY' | 'MOVING_AVERAGE';

/** Savitzky-Golay平滑参数 */
export interface SavitzkyGolayParams {
  /** 窗口大小，必须为奇数 (默认5) */
  windowSize?: number;
  /** 多项式阶数 (默认2) */
  order?: number;
  /** 导数阶数 (默认0，即仅平滑) */
  derivativeOrder?: number;
}

/** 移动平均平滑参数 */
export interface MovingAverageParams {
  /** 窗口大小 (默认5) */
  windowSize?: number;
  /** 边缘处理方式 */
  mode?: 'reflect' | 'nearest' | 'zero' | 'trim';
}

/** 平滑参数 */
export type SmoothingParams = SavitzkyGolayParams | MovingAverageParams;

/** 归一化方法 */
export type NormalizationMethod = 'MIN_MAX' | 'AREA' | 'VECTOR';

/** 归一化参数 */
export interface NormalizationParams {
  /** 归一化后的最小值 (默认0) */
  min?: number;
  /** 归一化后的最大值 (默认1) */
  max?: number;
}

/** 峰检测参数 */
export interface PeakDetectionParams {
  /** 最小峰高 (默认0，即自动检测) */
  minHeight?: number;
  /** 最小峰间距 (默认1) */
  minDistance?: number;
  /** 最小峰宽 (默认1) */
  minWidth?: number;
  /** 最大峰宽 */
  maxWidth?: number;
  /** 最小峰突出度 */
  minProminence?: number;
  /** 阈值（相对于相邻点） */
  threshold?: number;
}

/** 检测到的峰 */
export interface DetectedPeak {
  /** 峰在points数组中的索引 */
  index: number;
  /** 峰的x轴位置 */
  x: number;
  /** 峰的y轴高度 */
  y: number;
  /** 峰宽度（半高宽） */
  width?: number;
  /** 峰突出度 */
  prominence?: number;
  /** 峰左边界索引 */
  leftIndex?: number;
  /** 峰右边界索引 */
  rightIndex?: number;
}

/** 相似度匹配方法 */
export type MatchingMethod = 'EUCLIDEAN' | 'COSINE' | 'PEARSON' | 'DOT_PRODUCT';

/** 匹配结果 */
export interface MatchResult {
  /** 匹配分数 (0-1，越高越相似) */
  score: number;
  /** 匹配距离（原始距离值） */
  distance: number;
  /** 使用的匹配方法 */
  method: MatchingMethod;
}

/** 光谱库搜索结果 */
export interface SpectrumSearchResult {
  /** 匹配的光谱数据 */
  spectrum: SpectrumData;
  /** 匹配结果详情 */
  match: MatchResult;
  /** 排名 */
  rank: number;
}

/** 处理管道步骤 */
export interface ProcessingStep {
  /** 步骤名称 */
  name: string;
  /** 处理类型 */
  type: 'baseline' | 'smoothing' | 'normalization' | 'custom';
  /** 使用的参数 */
  params: Record<string, unknown>;
  /** 执行时间戳 */
  timestamp: number;
}

/** 光谱处理历史 */
export interface ProcessingHistory {
  /** 原始光谱数据哈希 */
  originalHash: string;
  /** 处理步骤列表 */
  steps: ProcessingStep[];
}
