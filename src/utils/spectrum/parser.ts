/**
 * 光谱文件解析器模块
 * 支持 JCAMP-DX、CSV、TXT、MSP 四种常见光谱格式
 */
import type {
  SpectrumData,
  SpectrumPoint,
  SpectrumMetadata,
  SpectrumFormat,
  ParseResult,
} from '../../types/spectrum';

/**
 * 生成唯一标识符
 * @returns UUID字符串
 */
function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * 检测文件格式
 * @param content 文件内容
 * @param filename 文件名（可选）
 * @returns 检测到的文件格式
 */
export function detectFormat(content: string, filename?: string): SpectrumFormat {
  if (filename) {
    const ext = filename.toLowerCase().split('.').pop();
    if (ext === 'jdx' || ext === 'dx') return 'JCAMP-DX';
    if (ext === 'csv') return 'CSV';
    if (ext === 'msp') return 'MSP';
    if (ext === 'txt') return 'TXT';
  }

  const firstLines = content.split('\n').slice(0, 20).join('\n').toUpperCase();

  if (firstLines.includes('##TITLE') || firstLines.includes('JCAMP-DX')) {
    return 'JCAMP-DX';
  }
  if (firstLines.includes('NAME:') && firstLines.includes('NUM PEAKS:')) {
    return 'MSP';
  }
  if (content.includes(',') && /^\s*[^,\n]+,[^,\n]+(\n|$)/m.test(content)) {
    return 'CSV';
  }
  return 'TXT';
}

/**
 * 解析光谱文件
 * @param content 文件内容
 * @param filename 文件名
 * @returns 解析结果
 */
export function parseSpectrum(content: string, filename: string = 'spectrum'): ParseResult {
  const warnings: string[] = [];
  try {
    const format = detectFormat(content, filename);
    let data: SpectrumData;

    switch (format) {
      case 'JCAMP-DX':
        data = parseJCAMP(content);
        break;
      case 'CSV':
        data = parseCSV(content);
        break;
      case 'MSP':
        data = parseMSP(content);
        break;
      case 'TXT':
      default:
        data = parseTXT(content);
    }

    data.name = filename.replace(/\.[^.]+$/, '');
    data.sourceFormat = format;
    data.id = generateId();
    data.createdAt = Date.now();
    data.updatedAt = Date.now();

    if (data.points.length === 0) {
      warnings.push('未解析到任何数据点');
    }

    return {
      success: true,
      data,
      warnings,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '未知解析错误',
      warnings,
    };
  }
}

/**
 * 解析 JCAMP-DX 格式
 * JCAMP-DX 是光谱数据交换的标准格式
 * @param content 文件内容
 * @returns 光谱数据
 */
function parseJCAMP(content: string): SpectrumData {
  const lines = content.split(/\r?\n/);
  const metadata: SpectrumMetadata = {};
  const points: SpectrumPoint[] = [];
  let xFactor = 1;
  let yFactor = 1;
  let xFirst = 0;
  let xLast = 0;
  let nPoints = 0;
  let xDelta = 0;
  let dataMode: 'XY' | 'XYY' | 'PEAK' | null = null;
  let inDataBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (!line) continue;

    if (line.startsWith('##')) {
      inDataBlock = false;
      const eqIndex = line.indexOf('=');
      if (eqIndex === -1) continue;

      const key = line.slice(2, eqIndex).trim().toUpperCase();
      const value = line.slice(eqIndex + 1).trim();

      switch (key) {
        case 'TITLE':
          metadata.title = value;
          break;
        case 'DATATYPE':
          metadata.dataType = value;
          break;
        case 'XUNITS':
          metadata.xUnits = value;
          break;
        case 'YUNITS':
          metadata.yUnits = value;
          break;
        case 'XFACTOR':
          xFactor = parseFloat(value) || 1;
          break;
        case 'YFACTOR':
          yFactor = parseFloat(value) || 1;
          break;
        case 'FIRSTX':
          xFirst = parseFloat(value) || 0;
          break;
        case 'LASTX':
          xLast = parseFloat(value) || 0;
          break;
        case 'NPOINTS':
          nPoints = parseInt(value, 10) || 0;
          metadata.nPoints = nPoints;
          break;
        case 'DELTAX':
          xDelta = parseFloat(value) || 0;
          break;
        case 'SPECTROMETER/DATA SYSTEM':
        case 'INSTRUMENT':
          metadata.instrument = value;
          break;
        case 'DATE':
          metadata.date = value;
          break;
        case 'SAMPLE NAME':
          metadata.sampleName = value;
          break;
        case 'XYPOINTS':
        case 'PEAK TABLE':
          dataMode = key.includes('PEAK') ? 'PEAK' : 'XY';
          inDataBlock = true;
          break;
        default:
          if (!metadata[key.toLowerCase()]) {
            metadata[key.toLowerCase()] = isNaN(Number(value)) ? value : Number(value);
          }
      }
      continue;
    }

    if (line.startsWith('$$')) continue;

    if (inDataBlock || dataMode) {
      if (line.includes('##END') || line.includes('##')) {
        inDataBlock = false;
        continue;
      }

      const tokens = line.split(/[\s,;]+/).filter(Boolean);

      if (dataMode === 'PEAK') {
        for (let j = 0; j < tokens.length - 1; j += 2) {
          const x = parseFloat(tokens[j]);
          const y = parseFloat(tokens[j + 1]);
          if (!isNaN(x) && !isNaN(y)) {
            points.push({ x: x * xFactor, y: y * yFactor });
          }
        }
      } else {
        for (const token of tokens) {
          const y = parseFloat(token);
          if (!isNaN(y)) {
            points.push({ x: 0, y: y * yFactor });
          }
        }
      }
    }
  }

  if (points.length > 0 && points[0].x === 0 && xDelta !== 0) {
    let currentX = xFirst;
    for (const point of points) {
      point.x = currentX * xFactor;
      currentX += xDelta;
    }
  }

  if (points.length > 0 && points[0].x === 0 && xLast !== xFirst && nPoints > 1) {
    const step = (xLast - xFirst) / (nPoints - 1);
    for (let i = 0; i < points.length; i++) {
      points[i].x = (xFirst + i * step) * xFactor;
    }
  }

  if (points.length > 0) {
    metadata.xMin = Math.min(...points.map((p) => p.x));
    metadata.xMax = Math.max(...points.map((p) => p.x));
    metadata.yMin = Math.min(...points.map((p) => p.y));
    metadata.yMax = Math.max(...points.map((p) => p.y));
  }

  return {
    id: '',
    name: metadata.title || 'Spectrum',
    points,
    metadata,
  };
}

/**
 * 解析 CSV 格式
 * 支持带/不带表头，逗号/制表符分隔
 * @param content 文件内容
 * @returns 光谱数据
 */
function parseCSV(content: string): SpectrumData {
  const lines = content.split(/\r?\n/).filter((l) => l.trim());
  const points: SpectrumPoint[] = [];
  const metadata: SpectrumMetadata = {};
  let startIndex = 0;

  if (lines.length > 0) {
    const firstLine = lines[0].split(/[,;\t]/);
    const hasHeader = firstLine.some((v) => isNaN(parseFloat(v.trim())));
    if (hasHeader) {
      startIndex = 1;
      if (firstLine.length >= 2) {
        metadata.xUnits = firstLine[0].trim();
        metadata.yUnits = firstLine[1].trim();
      }
    }
  }

  for (let i = startIndex; i < lines.length; i++) {
    const values = lines[i].split(/[,;\t]/).map((v) => v.trim());
    if (values.length >= 2) {
      const x = parseFloat(values[0]);
      const y = parseFloat(values[1]);
      if (!isNaN(x) && !isNaN(y)) {
        points.push({ x, y });
      }
    }
  }

  metadata.nPoints = points.length;
  if (points.length > 0) {
    metadata.xMin = Math.min(...points.map((p) => p.x));
    metadata.xMax = Math.max(...points.map((p) => p.x));
    metadata.yMin = Math.min(...points.map((p) => p.y));
    metadata.yMax = Math.max(...points.map((p) => p.y));
  }

  return {
    id: '',
    name: 'CSV Spectrum',
    points,
    metadata,
  };
}

/**
 * 解析 TXT 格式（空格分隔的简单文本格式）
 * @param content 文件内容
 * @returns 光谱数据
 */
function parseTXT(content: string): SpectrumData {
  const lines = content.split(/\r?\n/).filter((l) => l.trim());
  const points: SpectrumPoint[] = [];
  const metadata: SpectrumMetadata = {};

  for (const line of lines) {
    if (line.startsWith('#') || line.startsWith('//')) {
      const match = line.match(/^[#/]+(.+?):\s*(.+)$/);
      if (match) {
        const key = match[1].trim().toLowerCase();
        const value = match[2].trim();
        metadata[key] = isNaN(Number(value)) ? value : Number(value);
      }
      continue;
    }

    const values = line.split(/\s+/).filter(Boolean);
    if (values.length >= 2) {
      const x = parseFloat(values[0]);
      const y = parseFloat(values[1]);
      if (!isNaN(x) && !isNaN(y)) {
        points.push({ x, y });
      }
    }
  }

  metadata.nPoints = points.length;
  if (points.length > 0) {
    metadata.xMin = Math.min(...points.map((p) => p.x));
    metadata.xMax = Math.max(...points.map((p) => p.x));
    metadata.yMin = Math.min(...points.map((p) => p.y));
    metadata.yMax = Math.max(...points.map((p) => p.y));
  }

  return {
    id: '',
    name: 'TXT Spectrum',
    points,
    metadata,
  };
}

/**
 * 解析 MSP 格式（质谱库格式）
 * @param content 文件内容
 * @returns 光谱数据
 */
function parseMSP(content: string): SpectrumData {
  const blocks = content.split(/\n\s*\n/);
  const points: SpectrumPoint[] = [];
  const metadata: SpectrumMetadata = {};
  let name = 'MSP Spectrum';

  if (blocks.length > 0) {
    const lines = blocks[0].split(/\r?\n/);
    let inPeaks = false;
    let numPeaks = 0;
    let peakCount = 0;

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      if (!inPeaks && trimmed.includes(':')) {
        const colonIndex = trimmed.indexOf(':');
        const key = trimmed.slice(0, colonIndex).trim().toUpperCase();
        const value = trimmed.slice(colonIndex + 1).trim();

        switch (key) {
          case 'NAME':
            name = value;
            metadata.title = value;
            break;
          case 'FORMULA':
            metadata.formula = value;
            break;
          case 'MW':
          case 'MASS':
            metadata.mass = parseFloat(value) || 0;
            break;
          case 'CASNO':
          case 'CAS':
            metadata.cas = value;
            break;
          case 'NUM PEAKS':
          case 'NUMBER OF PEAKS':
            numPeaks = parseInt(value, 10) || 0;
            metadata.nPoints = numPeaks;
            inPeaks = true;
            break;
          case 'INCHIKEY':
            metadata.inchikey = value;
            break;
          case 'INSTRUMENT':
            metadata.instrument = value;
            break;
          case 'COMMENT':
            metadata.comment = value;
            break;
          default:
            metadata[key.toLowerCase()] = isNaN(Number(value)) ? value : Number(value);
        }
      } else if (inPeaks) {
        const tokens = trimmed.split(/[\s,;]+/).filter(Boolean);
        for (let i = 0; i < tokens.length - 1; i += 2) {
          const x = parseFloat(tokens[i]);
          const y = parseFloat(tokens[i + 1]);
          if (!isNaN(x) && !isNaN(y)) {
            points.push({ x, y });
            peakCount++;
          }
        }
        if (numPeaks > 0 && peakCount >= numPeaks) {
          break;
        }
      }
    }
  }

  if (points.length > 0) {
    metadata.xMin = Math.min(...points.map((p) => p.x));
    metadata.xMax = Math.max(...points.map((p) => p.x));
    metadata.yMin = Math.min(...points.map((p) => p.y));
    metadata.yMax = Math.max(...points.map((p) => p.y));
  }
  metadata.xUnits = 'm/z';
  metadata.yUnits = 'Intensity';

  return {
    id: '',
    name,
    points,
    metadata,
  };
}

/**
 * 导出光谱为 CSV 格式
 * @param data 光谱数据
 * @param includeHeader 是否包含表头
 * @returns CSV字符串
 */
export function exportToCSV(data: SpectrumData, includeHeader: boolean = true): string {
  let csv = '';
  if (includeHeader) {
    const xHeader = data.metadata.xUnits || 'x';
    const yHeader = data.metadata.yUnits || 'y';
    csv += `${xHeader},${yHeader}\n`;
  }
  for (const point of data.points) {
    csv += `${point.x},${point.y}\n`;
  }
  return csv;
}

/**
 * 导出光谱为简单 TXT 格式
 * @param data 光谱数据
 * @returns TXT字符串
 */
export function exportToTXT(data: SpectrumData): string {
  let txt = '';
  for (const point of data.points) {
    txt += `${point.x}\t${point.y}\n`;
  }
  return txt;
}
