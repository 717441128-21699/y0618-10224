## 1. 架构设计

```mermaid
graph TD
    subgraph "前端 React + TypeScript"
        A["UI 组件层<br/>Pages / Components"]
        B["状态管理层<br/>Zustand Store"]
        C["服务层<br/>API Client / Services"]
        D["工具算法层<br/>Spectral Utils / Matching"]
        E["可视化层<br/>Canvas / Chart"]
    end
    subgraph "后端 Express + TypeScript"
        F["路由层<br/>REST API Routes"]
        G["服务层<br/>Spectral Services"]
        H["数据层<br/>LowDB / File Storage"]
        I["算法层<br/>Processing / Matching"]
    end
    subgraph "数据存储"
        J["谱图数据文件<br/>JSON / JCAMP / CSV"]
        K["化合物元数据<br/>LowDB JSON"]
        L["用户上传临时文件<br/>uploads/"]
    end
    A --> B
    A --> E
    B --> C
    C --> F
    D --> B
    F --> G
    G --> I
    G --> H
    H --> J
    H --> K
    F --> L
```

## 2. 技术说明
- 前端框架：React@18 + TypeScript + Vite@5
- 后端框架：Express@4 + TypeScript
- UI 样式：TailwindCSS@3
- 状态管理：Zustand
- 路由：React Router DOM@6
- 图表可视化：原生 Canvas API（高性能谱图渲染）+ 自定义封装组件
- 图标：Lucide React
- 后端数据库：LowDB（轻量级 JSON 数据库，无需额外服务）
- 文件格式支持：JCAMP-DX (.jdx), CSV, TXT, MSP（NIST 格式）
- 报告导出：jsPDF + jspdf-autotable（PDF），原生 CSV 导出

## 3. 路由定义

### 前端路由
| 路由 | 页面 | 用途 |
|------|------|------|
| / | SearchPage | 谱图检索主页，上传与快速检索入口 |
| /preprocess | PreprocessPage | 预处理工作台 |
| /results | ResultsPage | 检索结果与叠加对比 |
| /difference | DifferencePage | 差谱运算 |
| /compare | ComparePage | 多谱图横向对比 |
| /database | DatabasePage | 数据库管理与NIST导入 |
| /report | ReportPage | 报告预览与导出 |

### 后端 API 路由
| 方法 | 路由 | 用途 |
|------|------|------|
| POST | /api/spectra/upload | 上传谱图文件，解析并返回数据 |
| GET | /api/spectra | 获取谱库列表（分页、筛选） |
| GET | /api/spectra/:id | 获取单条谱图详情与数据 |
| POST | /api/spectra | 新增用户自建谱图 |
| PUT | /api/spectra/:id | 更新谱图元数据 |
| DELETE | /api/spectra/:id | 删除谱图 |
| POST | /api/spectra/import | 批量导入NIST/JCAMP谱库 |
| POST | /api/search | 相似度检索，返回候选列表 |
| POST | /api/preprocess | 后端批量预处理（可选，前端优先） |
| POST | /api/difference | 差谱运算 |
| POST | /api/report | 生成报告数据 |

## 4. API 类型定义

```typescript
// 光谱数据点
interface SpectrumPoint {
  x: number; // 波长/波数/质荷比
  y: number; // 强度/吸光度/丰度
}

// 谱图元数据
interface SpectrumMeta {
  id: string;
  name: string; // 化合物名称
  casNumber?: string; // CAS号
  formula?: string; // 分子式
  molecularWeight?: number;
  type: 'IR' | 'RAMAN' | 'MS'; // 光谱类型
  source: 'NIST' | 'USER' | 'IMPORTED'; // 数据来源
  instrument?: string; // 仪器型号
  conditions?: string; // 测试条件
  createdAt: string;
  updatedAt: string;
}

// 完整谱图数据
interface Spectrum extends SpectrumMeta {
  data: SpectrumPoint[];
  xUnit: string; // e.g. 'cm-1', 'nm', 'm/z'
  yUnit: string; // e.g. 'Absorbance', 'Intensity'
}

// 预处理参数
interface PreprocessParams {
  baselineCorrection?: {
    enabled: boolean;
    method: 'ALS' | 'POLYNOMIAL';
    order?: number;
    lambda?: number;
    p?: number;
  };
  smoothing?: {
    enabled: boolean;
    method: 'SG' | 'MOVING_AVERAGE';
    windowSize: number;
    polyOrder?: number;
  };
  normalization?: {
    enabled: boolean;
    method: 'MINMAX' | 'AREA' | 'VECTOR';
  };
  peakDetection?: {
    enabled: boolean;
    threshold: number;
    minDistance: number;
  };
}

// 匹配算法参数
interface SearchParams {
  querySpectrum: SpectrumPoint[];
  type: 'IR' | 'RAMAN' | 'MS';
  algorithm: 'EUCLIDEAN' | 'COSINE' | 'PEARSON' | 'DOT_PRODUCT';
  topN: number;
  preprocessParams?: PreprocessParams;
}

// 匹配结果
interface SearchResult {
  spectrum: SpectrumMeta;
  similarity: number; // 0-1
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  matchedPeaks?: { query: number; target: number; tolerance: number }[];
}

// 差谱参数
interface DifferenceParams {
  mixture: SpectrumPoint[];
  components: { spectrum: SpectrumPoint[]; coefficient: number }[];
  alignMethod?: 'SHIFT' | 'WARP';
}
```

## 5. 后端服务架构

```mermaid
graph LR
    A["Routes (API 入口)"] --> B["SpectrumController"]
    A --> C["SearchController"]
    A --> D["PreprocessController"]
    A --> E["DifferenceController"]
    B --> F["SpectrumService"]
    C --> G["SearchService"]
    D --> H["PreprocessService"]
    E --> I["DifferenceService"]
    F --> J["FileParser<br/>(JCAMP/CSV/MSP)"]
    F --> K["LowDB Repository"]
    G --> L["MatchingAlgorithms<br/>余弦/欧氏/皮尔逊"]
    H --> M["ProcessingAlgorithms<br/>基线/平滑/归一化/峰检测"]
    I --> M
    K --> N[("JSON 数据库")]
    F --> O[("谱图文件存储")]
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    SPECTRUM {
        string id PK
        string name
        string casNumber
        string formula
        float molecularWeight
        string type
        string source
        string instrument
        string conditions
        string xUnit
        string yUnit
        string dataFile
        datetime createdAt
        datetime updatedAt
    }
    SPECTRUM_LIBRARY {
        string id PK
        string name
        string description
        string sourceType
        int spectrumCount
        datetime importedAt
    }
    USER_UPLOAD {
        string id PK
        string originalName
        string storedName
        string fileType
        int size
        datetime uploadedAt
    }
```

### 6.2 数据文件结构
- `api/db/data.json` — LowDB 主数据库，存储谱图元数据
- `api/db/spectra/` — 谱图数据文件夹，每个谱图一个 JSON 文件
- `api/uploads/` — 临时上传文件存储

## 7. 前端目录结构
```
src/
├── components/
│   ├── spectrum/          # 谱图相关组件
│   │   ├── SpectrumCanvas.tsx      # 核心谱图画布
│   │   ├── SpectrumToolbar.tsx     # 工具栏（缩放/平移/峰标注）
│   │   ├── SpectrumLegend.tsx      # 图例
│   │   └── SpectrumUpload.tsx      # 上传组件
│   ├── preprocess/        # 预处理组件
│   │   ├── BaselinePanel.tsx
│   │   ├── SmoothingPanel.tsx
│   │   ├── NormalizationPanel.tsx
│   │   └── PeakPanel.tsx
│   ├── layout/            # 布局组件
│   │   ├── Sidebar.tsx
│   │   ├── Header.tsx
│   │   └── Layout.tsx
│   └── ui/                # 通用UI组件
├── pages/
│   ├── SearchPage.tsx
│   ├── PreprocessPage.tsx
│   ├── ResultsPage.tsx
│   ├── DifferencePage.tsx
│   ├── ComparePage.tsx
│   ├── DatabasePage.tsx
│   └── ReportPage.tsx
├── store/
│   └── useSpectrumStore.ts       # Zustand 全局状态
├── utils/
│   ├── spectrum/
│   │   ├── parser.ts             # 文件解析
│   │   ├── baseline.ts           # 基线校正算法
│   │   ├── smoothing.ts          # 平滑算法
│   │   ├── normalization.ts      # 归一化
│   │   ├── peakDetection.ts      # 峰检测
│   │   └── matching.ts           # 相似度匹配
│   └── file.ts
├── services/
│   ├── api.ts
│   ├── spectrumService.ts
│   └── searchService.ts
├── types/
│   └── spectrum.ts
├── App.tsx
├── main.tsx
└── index.css
```
