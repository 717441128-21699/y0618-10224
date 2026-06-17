import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RotateCcw,
  Save,
  Search,
  ArrowLeft,
  FlaskConical,
  Sparkles,
} from 'lucide-react';
import BaselinePanel from '@/components/preprocess/BaselinePanel';
import SmoothingPanel from '@/components/preprocess/SmoothingPanel';
import NormalizationPanel from '@/components/preprocess/NormalizationPanel';
import PeakPanel from '@/components/preprocess/PeakPanel';
import HistoryPanel from '@/components/preprocess/HistoryPanel';
import SpectrumCanvas from '@/components/spectrum/SpectrumCanvas';
import SpectrumToolbar from '@/components/spectrum/SpectrumToolbar';
import { useSpectrumStore } from '@/store/useSpectrumStore';
import Layout from '@/components/layout/Layout';
import type { SpectrumData, SpectrumPoint } from '@/types/spectrum';
import { correctBaseline } from '@/utils/spectrum/baseline';
import { smooth } from '@/utils/spectrum/smoothing';
import { normalize } from '@/utils/spectrum/normalization';
import { detectPeaks } from '@/utils/spectrum/peakDetection';
import { searchSpectrumLibrary } from '@/utils/spectrum/matching';
import { cn } from '@/lib/utils';
import type { SpectrumType } from '@/components/ui/SpectrumTypeBadge';

export default function PreprocessPage() {
  const navigate = useNavigate();
  const spectra = useSpectrumStore((s) => s.spectra);
  const preprocessConfig = useSpectrumStore((s) => s.preprocessConfig);
  const setBaselineConfig = useSpectrumStore((s) => s.setBaselineConfig);
  const setSmoothingConfig = useSpectrumStore((s) => s.setSmoothingConfig);
  const setNormalizationConfig = useSpectrumStore((s) => s.setNormalizationConfig);
  const setPeakConfig = useSpectrumStore((s) => s.setPeakConfig);
  const setSearchResults = useSpectrumStore((s) => s.setSearchResults);
  const savePipeline = useSpectrumStore((s) => s.savePipeline);
  const undo = useSpectrumStore((s) => s.undo);
  const redo = useSpectrumStore((s) => s.redo);
  const canUndo = useSpectrumStore((s) => s.canUndo());
  const canRedo = useSpectrumStore((s) => s.canRedo());

  const [showPeaksOriginal, setShowPeaksOriginal] = useState(false);
  const [showPeaksProcessed, setShowPeaksProcessed] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [pipelineName, setPipelineName] = useState('');

  const selectedSpectrum = spectra[0];

  const originalPoints = useMemo<SpectrumPoint[]>(() => {
    if (!selectedSpectrum) return [];
    return selectedSpectrum.wavelength.map((x, i) => ({
      x,
      y: selectedSpectrum.intensity[i],
    }));
  }, [selectedSpectrum]);

  const processedPoints = useMemo<SpectrumPoint[]>(() => {
    if (!selectedSpectrum) return [];

    let points: SpectrumPoint[] = selectedSpectrum.wavelength.map((x, i) => ({
      x,
      y: selectedSpectrum.intensity[i],
    }));

    if (preprocessConfig.baseline.enabled) {
      const result = correctBaseline(
        points,
        preprocessConfig.baseline.method,
        preprocessConfig.baseline.method === 'ALS'
          ? preprocessConfig.baseline.alsParams
          : preprocessConfig.baseline.polynomialParams
      );
      points = result.corrected;
    }

    if (preprocessConfig.smoothing.enabled) {
      points = smooth(
        points,
        preprocessConfig.smoothing.method,
        preprocessConfig.smoothing.method === 'SAVITZKY_GOLAY'
          ? preprocessConfig.smoothing.sgParams
          : preprocessConfig.smoothing.maParams
      );
    }

    if (preprocessConfig.normalization.enabled) {
      points = normalize(points, preprocessConfig.normalization.method as never);
    }

    return points;
  }, [selectedSpectrum, preprocessConfig]);

  const originalSpectrumData: SpectrumData[] = useMemo(
    () =>
      selectedSpectrum
        ? [
            {
              id: selectedSpectrum.id + '-original',
              name: selectedSpectrum.name + ' (原始)',
              points: originalPoints,
              metadata: {},
            },
          ]
        : [],
    [selectedSpectrum, originalPoints]
  );

  const processedSpectrumData: SpectrumData[] = useMemo(
    () =>
      selectedSpectrum
        ? [
            {
              id: selectedSpectrum.id + '-processed',
              name: selectedSpectrum.name + ' (处理后)',
              points: processedPoints,
              metadata: {},
            },
          ]
        : [],
    [selectedSpectrum, processedPoints]
  );

  const handleResetAll = useCallback(() => {
    setBaselineConfig({ enabled: false });
    setSmoothingConfig({ enabled: false });
    setNormalizationConfig({ enabled: false });
    setPeakConfig({ enabled: false });
  }, [setBaselineConfig, setSmoothingConfig, setNormalizationConfig, setPeakConfig]);

  const handleSavePipeline = useCallback(() => {
    if (pipelineName.trim()) {
      savePipeline(pipelineName.trim());
      setPipelineName('');
      setShowSaveModal(false);
    }
  }, [pipelineName, savePipeline]);

  const handleSearch = useCallback(async () => {
    if (!selectedSpectrum || processedPoints.length === 0) return;
    setIsSearching(true);

    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const mockLibrary: SpectrumData[] = [
        {
          id: 'acetone_ir',
          name: '丙酮 (Acetone)',
          points: Array.from({ length: 100 }, (_, i) => ({
            x: 400 + i * 36,
            y: Math.sin(i * 0.1) * 0.5 + 0.5,
          })),
          metadata: { casNumber: '67-64-1', formula: 'C3H6O', spectrumType: 'IR' },
        },
        {
          id: 'ethanol_ir',
          name: '乙醇 (Ethanol)',
          points: Array.from({ length: 100 }, (_, i) => ({
            x: 400 + i * 36,
            y: Math.sin(i * 0.12 + 1) * 0.5 + 0.5,
          })),
          metadata: { casNumber: '64-17-5', formula: 'C2H6O', spectrumType: 'IR' },
        },
        {
          id: 'methanol_ir',
          name: '甲醇 (Methanol)',
          points: Array.from({ length: 100 }, (_, i) => ({
            x: 400 + i * 36,
            y: Math.sin(i * 0.08 + 2) * 0.5 + 0.5,
          })),
          metadata: { casNumber: '67-56-1', formula: 'CH4O', spectrumType: 'IR' },
        },
        {
          id: 'benzene_ir',
          name: '苯 (Benzene)',
          points: Array.from({ length: 100 }, (_, i) => ({
            x: 400 + i * 36,
            y: Math.sin(i * 0.15 + 0.5) * 0.5 + 0.5,
          })),
          metadata: { casNumber: '71-43-2', formula: 'C6H6', spectrumType: 'IR' },
        },
        {
          id: 'caffeine_ir',
          name: '咖啡因 (Caffeine)',
          points: Array.from({ length: 100 }, (_, i) => ({
            x: 400 + i * 36,
            y: Math.sin(i * 0.11 + 3) * 0.5 + 0.5,
          })),
          metadata: { casNumber: '58-08-2', formula: 'C8H10N4O2', spectrumType: 'IR' },
        },
      ];

      const results = searchSpectrumLibrary(processedPoints, mockLibrary, 'COSINE', 10);

      setSearchResults(
        results.map((r) => ({
          id: r.spectrum.id,
          spectrumId: r.spectrum.id,
          name: r.spectrum.name,
          similarity: r.match.score,
          metadata: {
            casNumber: r.spectrum.metadata.casNumber,
            formula: r.spectrum.metadata.formula,
            spectrumType: r.spectrum.metadata.spectrumType as SpectrumType,
            wavelength: r.spectrum.points.map((p) => p.x),
            intensity: r.spectrum.points.map((p) => p.y),
            rank: r.rank,
          },
        }))
      );

      navigate('/results');
    } finally {
      setIsSearching(false);
    }
  }, [selectedSpectrum, processedPoints, setSearchResults, navigate]);

  const peakCount = useMemo(() => {
    if (!preprocessConfig.peak.enabled || processedPoints.length === 0) return 0;
    return detectPeaks(processedPoints, preprocessConfig.peak.params).length;
  }, [processedPoints, preprocessConfig.peak]);

  const activeSteps = useMemo(() => {
    const steps: string[] = [];
    if (preprocessConfig.baseline.enabled) steps.push('基线校正');
    if (preprocessConfig.smoothing.enabled) steps.push('平滑滤波');
    if (preprocessConfig.normalization.enabled) steps.push('归一化');
    if (preprocessConfig.peak.enabled) steps.push('峰检测');
    return steps;
  }, [preprocessConfig]);

  if (!selectedSpectrum) {
    return (
      <Layout title="预处理工作台" subtitle="对上传的谱图进行基线校正、平滑、归一化等预处理操作">
        <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
          <FlaskConical size={48} className="text-slate-600 mb-4" />
          <p className="text-slate-400 mb-2">暂无谱图数据</p>
          <p className="text-sm text-slate-500 mb-6">请先在检索页面上传谱图文件</p>
          <button onClick={() => navigate('/search')} className="btn-primary">
            <ArrowLeft size={18} />
            <span>返回检索页面</span>
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="预处理工作台" subtitle="对上传的谱图进行基线校正、平滑、归一化等预处理操作">
      <div className="flex flex-col h-[calc(100vh-160px)] min-h-[600px] gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Sparkles size={14} className="text-brand-400" />
          <span>当前谱图:</span>
          <span className="text-slate-300 font-medium">{selectedSpectrum.name}</span>
          <span className="mx-1">·</span>
          <span>{selectedSpectrum.wavelength.length} 个数据点</span>
          {activeSteps.length > 0 && (
            <>
              <span className="mx-1">·</span>
              <span className="text-brand-400">
                已启用: {activeSteps.join(' → ')}
              </span>
            </>
          )}
          {peakCount > 0 && (
            <>
              <span className="mx-1">·</span>
              <span className="text-emerald-400">检测到 {peakCount} 个峰</span>
            </>
          )}
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 min-h-0">
          <div className="space-y-3 overflow-y-auto pr-1">
            <BaselinePanel />
            <SmoothingPanel />
            <NormalizationPanel />
            <PeakPanel />
            <HistoryPanel />
          </div>

          <div className="flex flex-col gap-4 min-h-0">
            <div className="flex-1 flex flex-col gap-2 min-h-0">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-slate-200">原始谱图</h4>
                  <p className="text-xs text-slate-500">未经过任何处理的原始数据</p>
                </div>
                <SpectrumToolbar
                  showPeaks={showPeaksOriginal}
                  onTogglePeaks={() => setShowPeaksOriginal(!showPeaksOriginal)}
                  onZoomIn={() => {}}
                  onZoomOut={() => {}}
                  onReset={() => {}}
                />
              </div>
              <div className="flex-1 min-h-0">
                <SpectrumCanvas
                  spectrumData={originalSpectrumData}
                  showPeaks={showPeaksOriginal}
                  xLabel="波数 (cm⁻¹)"
                  yLabel="吸光度"
                  height={0}
                  className="h-full"
                />
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-2 min-h-0">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-slate-200">处理后谱图</h4>
                  <p className="text-xs text-slate-500">
                    根据左侧参数实时更新处理结果
                  </p>
                </div>
                <SpectrumToolbar
                  showPeaks={showPeaksProcessed}
                  onTogglePeaks={() => setShowPeaksProcessed(!showPeaksProcessed)}
                  onZoomIn={() => {}}
                  onZoomOut={() => {}}
                  onReset={() => {}}
                />
              </div>
              <div className="flex-1 min-h-0">
                <SpectrumCanvas
                  spectrumData={processedSpectrumData}
                  showPeaks={showPeaksProcessed && preprocessConfig.peak.enabled}
                  xLabel="波数 (cm⁻¹)"
                  yLabel="吸光度"
                  height={0}
                  className="h-full"
                  peakDetectionParams={preprocessConfig.peak.params}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="card p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="btn-secondary disabled:opacity-50 disabled:pointer-events-none"
              title="撤销"
            >
              <RotateCcw size={16} />
              <span>撤销</span>
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              className="btn-secondary disabled:opacity-50 disabled:pointer-events-none"
              title="重做"
            >
              <RotateCcw size={16} className="rotate-180" />
              <span>重做</span>
            </button>
            <div className="w-px h-6 bg-slate-700 mx-2" />
            <button
              onClick={handleResetAll}
              className="btn-secondary"
              title="重置所有参数"
            >
              <RotateCcw size={16} />
              <span>重置所有参数</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSaveModal(true)}
              className="btn-secondary"
              title="保存当前处理方案"
            >
              <Save size={16} />
              <span>保存处理方案</span>
            </button>
            <button
              onClick={handleSearch}
              disabled={isSearching}
              className="btn-primary disabled:opacity-50 disabled:pointer-events-none"
            >
              {isSearching ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>检索中...</span>
                </>
              ) : (
                <>
                  <Search size={16} />
                  <span>执行检索</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {showSaveModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-sm p-5">
            <h4 className="text-base font-semibold text-slate-200 mb-4">
              保存处理方案
            </h4>
            <div className="space-y-4">
              <div>
                <label className="label">方案名称</label>
                <input
                  type="text"
                  value={pipelineName}
                  onChange={(e) => setPipelineName(e.target.value)}
                  placeholder="输入方案名称..."
                  className="input"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSavePipeline();
                  }}
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowSaveModal(false)}
                  className="flex-1 btn-secondary"
                >
                  取消
                </button>
                <button
                  onClick={handleSavePipeline}
                  disabled={!pipelineName.trim()}
                  className={cn(
                    'flex-1 btn-primary',
                    !pipelineName.trim() && 'opacity-50 pointer-events-none'
                  )}
                >
                  <Save size={16} />
                  <span>保存</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
