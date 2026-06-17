import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Settings, Database, Activity, FlaskConical, Sparkles } from 'lucide-react';
import SpectrumUpload from '@/components/spectrum/SpectrumUpload';
import SpectrumCanvas from '@/components/spectrum/SpectrumCanvas';
import { useSpectrumStore, type SpectrumStoreData } from '@/store/useSpectrumStore';
import type { SpectrumType } from '@/components/ui/SpectrumTypeBadge';
import { SpectrumTypeBadge } from '@/components/ui/SpectrumTypeBadge';
import { cn, generateId } from '@/lib/utils';
import Layout from '@/components/layout/Layout';
import type { SpectrumData, SpectrumPoint } from '@/types/spectrum';

type MatchingMethodKey = 'cosine' | 'euclidean' | 'pearson' | 'dot_product';

const spectrumTypes: { value: SpectrumType; label: string; desc: string }[] = [
  { value: 'IR', label: '红外光谱', desc: 'Infrared' },
  { value: 'RAMAN', label: '拉曼光谱', desc: 'Raman' },
  { value: 'MS', label: '质谱', desc: 'Mass Spectrometry' },
];

const matchingMethods: { value: MatchingMethodKey; label: string; desc: string }[] = [
  { value: 'cosine', label: '余弦相似度', desc: 'Cosine Similarity' },
  { value: 'euclidean', label: '欧氏距离', desc: 'Euclidean Distance' },
  { value: 'pearson', label: '皮尔逊相关', desc: 'Pearson Correlation' },
  { value: 'dot_product', label: '点积', desc: 'Dot Product' },
];

const libraryStats = [
  { label: '谱库总数', value: '32,480', icon: Database, color: 'text-brand-400' },
  { label: '红外光谱', value: '18,256', icon: FlaskConical, color: 'text-cyan-400' },
  { label: '拉曼光谱', value: '8,934', icon: Activity, color: 'text-purple-400' },
  { label: '质谱数据', value: '5,290', icon: Sparkles, color: 'text-amber-400' },
];

export default function SearchPage() {
  const navigate = useNavigate();
  const spectra = useSpectrumStore((s) => s.spectra);
  const addSpectrum = useSpectrumStore((s) => s.addSpectrum);
  const setSelectedSpectrum = useSpectrumStore((s) => s.setSelectedSpectrum);
  const matchParams = useSpectrumStore((s) => s.matchParams);
  const setMatchParams = useSpectrumStore((s) => s.setMatchParams);
  const setSearchResults = useSpectrumStore((s) => s.setSearchResults);

  const [spectrumType, setSpectrumType] = useState<SpectrumType>('IR');
  const [topN, setTopN] = useState(10);
  const [isSearching, setIsSearching] = useState(false);

  const hasSpectra = spectra.length > 0;
  const selectedSpectrum = spectra[0];

  const handleFileSelect = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        let wavelength: number[] = [];
        let intensity: number[] = [];

        if (file.name.endsWith('.json')) {
          const data = JSON.parse(text);
          if (data.wavelength && data.intensity) {
            wavelength = data.wavelength;
            intensity = data.intensity;
          } else if (data.points) {
            wavelength = data.points.map((p: SpectrumPoint) => p.x);
            intensity = data.points.map((p: SpectrumPoint) => p.y);
          }
        } else {
          const lines = text.split('\n').filter((l) => l.trim());
          lines.forEach((line) => {
            const parts = line.split(/[,\t\s]+/).filter((p) => p.trim());
            if (parts.length >= 2) {
              const x = parseFloat(parts[0]);
              const y = parseFloat(parts[1]);
              if (!isNaN(x) && !isNaN(y)) {
                wavelength.push(x);
                intensity.push(y);
              }
            }
          });
        }

        if (wavelength.length > 0) {
          const newSpectrum: SpectrumStoreData = {
            id: generateId(),
            name: file.name.replace(/\.[^.]+$/, ''),
            wavelength,
            intensity,
            uploadedAt: new Date(),
          };
          addSpectrum(newSpectrum);
          setSelectedSpectrum(newSpectrum.id);
        }
      } catch {
        console.error('Failed to parse file');
      }
    };
    reader.readAsText(file);
  };

  const handleSearch = async () => {
    if (!hasSpectra) return;
    setIsSearching(true);

    try {
      await new Promise((resolve) => setTimeout(resolve, 1200));

      const mockResults = [
        {
          id: '1',
          spectrumId: 'acetone_ir',
          name: '丙酮 (Acetone)',
          casNumber: '67-64-1',
          formula: 'C3H6O',
          similarity: 0.9634,
          spectrumType: 'IR' as SpectrumType,
          wavelength: Array.from({ length: 100 }, (_, i) => 400 + i * 36),
          intensity: Array.from({ length: 100 }, (_, i) => Math.sin(i * 0.1) * 0.5 + 0.5),
        },
        {
          id: '2',
          spectrumId: 'ethanol_ir',
          name: '乙醇 (Ethanol)',
          casNumber: '64-17-5',
          formula: 'C2H6O',
          similarity: 0.8912,
          spectrumType: 'IR' as SpectrumType,
          wavelength: Array.from({ length: 100 }, (_, i) => 400 + i * 36),
          intensity: Array.from({ length: 100 }, (_, i) => Math.sin(i * 0.12 + 1) * 0.5 + 0.5),
        },
        {
          id: '3',
          spectrumId: 'methanol_ir',
          name: '甲醇 (Methanol)',
          casNumber: '67-56-1',
          formula: 'CH4O',
          similarity: 0.8245,
          spectrumType: 'IR' as SpectrumType,
          wavelength: Array.from({ length: 100 }, (_, i) => 400 + i * 36),
          intensity: Array.from({ length: 100 }, (_, i) => Math.sin(i * 0.08 + 2) * 0.5 + 0.5),
        },
        {
          id: '4',
          spectrumId: 'benzene_ir',
          name: '苯 (Benzene)',
          casNumber: '71-43-2',
          formula: 'C6H6',
          similarity: 0.7621,
          spectrumType: 'IR' as SpectrumType,
          wavelength: Array.from({ length: 100 }, (_, i) => 400 + i * 36),
          intensity: Array.from({ length: 100 }, (_, i) => Math.sin(i * 0.15 + 0.5) * 0.5 + 0.5),
        },
        {
          id: '5',
          spectrumId: 'caffeine_ir',
          name: '咖啡因 (Caffeine)',
          casNumber: '58-08-2',
          formula: 'C8H10N4O2',
          similarity: 0.7138,
          spectrumType: 'IR' as SpectrumType,
          wavelength: Array.from({ length: 100 }, (_, i) => 400 + i * 36),
          intensity: Array.from({ length: 100 }, (_, i) => Math.sin(i * 0.11 + 3) * 0.5 + 0.5),
        },
      ].slice(0, topN);

      setSearchResults(
        mockResults.map((r) => ({
          id: r.id,
          spectrumId: r.spectrumId,
          name: r.name,
          similarity: r.similarity,
          metadata: {
            casNumber: r.casNumber,
            formula: r.formula,
            spectrumType: r.spectrumType,
            wavelength: r.wavelength,
            intensity: r.intensity,
          },
        }))
      );

      navigate('/results');
    } finally {
      setIsSearching(false);
    }
  };

  const handleGoToPreprocess = () => {
    if (hasSpectra) {
      navigate('/preprocess');
    }
  };

  const canvasSpectra: SpectrumData[] = selectedSpectrum
    ? [
        {
          id: selectedSpectrum.id,
          name: selectedSpectrum.name,
          points: selectedSpectrum.wavelength.map((x, i) => ({
            x,
            y: selectedSpectrum.intensity[i],
          })),
          metadata: {},
        },
      ]
    : [];

  return (
    <Layout title="谱图检索" subtitle="上传未知谱图，在光谱库中进行相似度匹配检索">
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {libraryStats.map((stat) => (
            <div key={stat.label} className="card p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">{stat.label}</p>
                  <p className="text-2xl font-bold text-slate-100 mt-1 tabular-nums">
                    {stat.value}
                  </p>
                </div>
                <div className={cn('w-10 h-10 rounded-xl bg-slate-800/50 flex items-center justify-center', stat.color)}>
                  <stat.icon size={20} />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {!hasSpectra ? (
              <SpectrumUpload
                onFileSelect={handleFileSelect}
                multiple={false}
                height={400}
                className="w-full"
              />
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-200">谱图预览</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {selectedSpectrum?.name} · {selectedSpectrum?.wavelength.length} 个数据点
                    </p>
                  </div>
                  <SpectrumTypeBadge type={spectrumType} showFullName />
                </div>
                <SpectrumCanvas
                  spectrumData={canvasSpectra}
                  showPeaks={false}
                  xLabel="波数 (cm⁻¹)"
                  yLabel="吸光度"
                  height={400}
                />
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      useSpectrumStore.getState().removeSpectrum(selectedSpectrum.id);
                    }}
                    className="btn-secondary text-sm"
                  >
                    重新上传
                  </button>
                  <span className="text-xs text-slate-500">
                    上传时间: {selectedSpectrum?.uploadedAt.toLocaleString()}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-5">
            <div className="card p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
                  <Settings size={16} className="text-brand-400" />
                  检索参数
                </h3>
              </div>

              <div>
                <label className="label">光谱类型</label>
                <div className="grid grid-cols-3 gap-2">
                  {spectrumTypes.map((type) => (
                    <button
                      key={type.value}
                      onClick={() => setSpectrumType(type.value)}
                      className={cn(
                        'px-2 py-2.5 rounded-lg text-left transition-all border',
                        spectrumType === type.value
                          ? 'bg-brand-500/15 text-brand-300 border-brand-500/30'
                          : 'bg-slate-800/50 text-slate-400 border-slate-700/50 hover:bg-slate-700/50 hover:text-slate-200'
                      )}
                    >
                      <div className="text-xs font-semibold">{type.value}</div>
                      <div className="text-[10px] opacity-75 mt-0.5">{type.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">匹配算法</label>
                <div className="space-y-1.5">
                  {matchingMethods.map((method) => (
                    <button
                      key={method.value}
                      onClick={() =>
                        setMatchParams({
                          method: method.value === 'dot_product' ? 'cosine' : method.value,
                        })
                      }
                      className={cn(
                        'w-full px-3 py-2 rounded-lg text-left transition-all border flex items-center justify-between',
                        matchParams.method ===
                          (method.value === 'dot_product' ? 'cosine' : method.value) &&
                        method.value !== 'dot_product'
                          ? 'bg-brand-500/10 text-brand-300 border-brand-500/20'
                          : matchParams.method === 'cosine' && method.value === 'dot_product'
                          ? 'bg-brand-500/10 text-brand-300 border-brand-500/20'
                          : 'bg-slate-800/50 text-slate-400 border-slate-700/50 hover:bg-slate-700/50 hover:text-slate-200'
                      )}
                    >
                      <span className="text-sm font-medium">{method.label}</span>
                      <span className="text-[10px] text-slate-500 font-mono">{method.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="label mb-0">返回结果数量 TopN</label>
                  <span className="text-sm font-bold text-brand-400 tabular-nums">{topN}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={50}
                  step={5}
                  value={topN}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setTopN(val);
                    setMatchParams({ topK: val });
                  }}
                  className="slider w-full"
                />
                <div className="flex justify-between mt-1.5 text-[10px] text-slate-500">
                  <span>5</span>
                  <span>25</span>
                  <span>50</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={handleGoToPreprocess}
                disabled={!hasSpectra}
                className="w-full btn-secondary disabled:opacity-50 disabled:pointer-events-none"
              >
                <Settings size={18} />
                <span>进入预处理</span>
              </button>

              <button
                onClick={handleSearch}
                disabled={!hasSpectra || isSearching}
                className="w-full btn-primary disabled:opacity-50 disabled:pointer-events-none relative overflow-hidden"
              >
                {isSearching ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>检索中...</span>
                  </>
                ) : (
                  <>
                    <Search size={18} />
                    <span>立即检索</span>
                  </>
                )}
              </button>
            </div>

            {!hasSpectra && (
              <div className="text-center p-4 rounded-xl bg-amber-500/5 border border-amber-500/20">
                <p className="text-xs text-amber-400/80">
                  请先上传谱图文件后再进行检索
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
