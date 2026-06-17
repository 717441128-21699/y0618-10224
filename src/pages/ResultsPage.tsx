import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Search,
  Trophy,
  Info,
  FlaskConical,
  Hash,
  Beaker,
  Download,
  ListChecks,
} from 'lucide-react';
import SpectrumCanvas from '@/components/spectrum/SpectrumCanvas';
import SpectrumLegend from '@/components/spectrum/SpectrumLegend';
import SpectrumToolbar from '@/components/spectrum/SpectrumToolbar';
import { SimilarityBar } from '@/components/ui/SimilarityBar';
import { ConfidenceBadge, type ConfidenceLevel } from '@/components/ui/ConfidenceBadge';
import { SpectrumTypeBadge, type SpectrumType } from '@/components/ui/SpectrumTypeBadge';
import { useSpectrumStore, type SearchResult } from '@/store/useSpectrumStore';
import Layout from '@/components/layout/Layout';
import type { SpectrumData, SpectrumPoint, DetectedPeak } from '@/types/spectrum';
import { detectPeaks } from '@/utils/spectrum/peakDetection';
import { matchSpectra } from '@/utils/spectrum/matching';
import { cn, formatNumber, downloadAsCsv } from '@/lib/utils';

function getConfidenceLevel(similarity: number): ConfidenceLevel {
  if (similarity >= 0.85) return 'high';
  if (similarity >= 0.6) return 'medium';
  return 'low';
}

interface CandidateResult extends SearchResult {
  casNumber: string;
  formula: string;
  spectrumType: SpectrumType;
  wavelength: number[];
  intensity: number[];
  rank: number;
}

export default function ResultsPage() {
  const navigate = useNavigate();
  const searchResults = useSpectrumStore((s) => s.searchResults);
  const spectra = useSpectrumStore((s) => s.spectra);
  const matchParams = useSpectrumStore((s) => s.matchParams);

  const [selectedResultId, setSelectedResultId] = useState<string | null>(null);
  const [showPeaks, setShowPeaks] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [visibleLines, setVisibleLines] = useState<Record<string, boolean>>({});
  const [isExporting, setIsExporting] = useState(false);

  const querySpectrum = spectra[0];

  const candidates: CandidateResult[] = useMemo(() => {
    return searchResults.map((r, idx) => ({
      ...r,
      casNumber: (r.metadata?.casNumber as string) || 'N/A',
      formula: (r.metadata?.formula as string) || 'N/A',
      spectrumType: (r.metadata?.spectrumType as SpectrumType) || 'IR',
      wavelength: (r.metadata?.wavelength as number[]) || [],
      intensity: (r.metadata?.intensity as number[]) || [],
      rank: ((r.metadata?.rank as number) || idx + 1),
    }));
  }, [searchResults]);

  const selectedCandidate = useMemo(
    () => candidates.find((c) => c.id === selectedResultId) || candidates[0] || null,
    [candidates, selectedResultId]
  );

  const queryPoints: SpectrumPoint[] = useMemo(() => {
    if (!querySpectrum) return [];
    return querySpectrum.wavelength.map((x, i) => ({
      x,
      y: querySpectrum.intensity[i],
    }));
  }, [querySpectrum]);

  const displaySpectra: SpectrumData[] = useMemo(() => {
    const result: SpectrumData[] = [];

    if (querySpectrum) {
      result.push({
        id: 'query-spectrum',
        name: querySpectrum.name + ' (未知谱图)',
        points: queryPoints,
        metadata: {},
      });
    }

    if (selectedCandidate && selectedCandidate.wavelength.length > 0) {
      const candidatePoints: SpectrumPoint[] = selectedCandidate.wavelength.map((x, i) => ({
        x,
        y: selectedCandidate.intensity[i],
      }));
      result.push({
        id: selectedCandidate.id,
        name: selectedCandidate.name,
        points: candidatePoints,
        metadata: {},
      });
    }

    return result;
  }, [querySpectrum, queryPoints, selectedCandidate]);

  const legendItems = useMemo(() => {
    return displaySpectra.map((s, idx) => ({
      id: s.id,
      name: s.name,
      color: ['#0EA5E9', '#10B981', '#F59E0B', '#EF4444'][idx % 4],
      visible: visibleLines[s.id] !== false,
      pointCount: s.points.length,
    }));
  }, [displaySpectra, visibleLines]);

  const toggleVisibility = (id: string) => {
    setVisibleLines((prev) => ({
      ...prev,
      [id]: prev[id] === false ? true : false,
    }));
  };

  const matchedPeaks = useMemo(() => {
    if (!selectedCandidate || queryPoints.length === 0) return [];

    const queryPeaks = detectPeaks(queryPoints, { minHeight: 0.1, minDistance: 5 });
    const candidatePoints: SpectrumPoint[] = selectedCandidate.wavelength.map((x, i) => ({
      x,
      y: selectedCandidate.intensity[i],
    }));
    const candidatePeaks = detectPeaks(candidatePoints, { minHeight: 0.1, minDistance: 5 });

    const matched: Array<{
      queryPeak: DetectedPeak;
      candidatePeak: DetectedPeak | null;
      distance: number;
      isMatch: boolean;
    }> = [];

    queryPeaks.forEach((qp) => {
      let bestMatch: DetectedPeak | null = null;
      let bestDist = Infinity;

      candidatePeaks.forEach((cp) => {
        const dist = Math.abs(qp.x - cp.x);
        if (dist < bestDist) {
          bestDist = dist;
          bestMatch = cp;
        }
      });

      matched.push({
        queryPeak: qp,
        candidatePeak: bestMatch,
        distance: bestDist,
        isMatch: bestDist < 20,
      });
    });

    return matched.slice(0, 15);
  }, [selectedCandidate, queryPoints]);

  const handleExportReport = async () => {
    if (candidates.length === 0) return;
    setIsExporting(true);
    try {
      const headers = [
        '排名',
        '化合物名称',
        'CAS号',
        '分子式',
        '光谱类型',
        '相似度',
        '置信度',
      ];
      const rows = candidates.map((c) => [
        c.rank,
        c.name,
        c.casNumber,
        c.formula,
        c.spectrumType,
        (c.similarity * 100).toFixed(2) + '%',
        getConfidenceLevel(c.similarity),
      ]);
      const ts = new Date()
        .toISOString()
        .replace(/[:T]/g, '-')
        .replace(/\..+/, '');
      downloadAsCsv(rows, `检索报告_${ts}.csv`, headers);
      await new Promise((resolve) => setTimeout(resolve, 300));
      navigate('/report');
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirm = () => {
    alert('鉴定结果已确认！');
  };

  if (candidates.length === 0) {
    return (
      <Layout title="检索结果" subtitle="查看谱库检索匹配结果">
        <div className="flex flex-col items-center justify-center h-full min-h-[400px]">
          <Search size={48} className="text-slate-600 mb-4" />
          <p className="text-slate-400 mb-2">暂无检索结果</p>
          <p className="text-sm text-slate-500 mb-6">请先在检索页面执行谱图检索</p>
          <button onClick={() => navigate('/search')} className="btn-primary">
            <ArrowLeft size={18} />
            <span>返回检索页面</span>
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="检索结果" subtitle={`共找到 ${candidates.length} 个匹配结果 · Top ${matchParams.topK}`}>
      <div className="flex flex-col h-[calc(100vh-160px)] min-h-[600px] gap-4">
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-4 min-h-0">
          <div className="flex flex-col gap-3 min-h-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-200">谱图叠加对比</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    未知谱图 vs 候选化合物谱图
                  </p>
                </div>
                {selectedCandidate && (
                  <div className="flex items-center gap-2">
                    <Trophy
                      size={16}
                      className={
                        selectedCandidate.rank === 1
                          ? 'text-amber-400'
                          : selectedCandidate.rank <= 3
                          ? 'text-slate-400'
                          : 'text-slate-600'
                      }
                    />
                    <span className="text-sm text-slate-300">
                      排名 #{selectedCandidate.rank}
                    </span>
                  </div>
                )}
              </div>
              <SpectrumToolbar
                showPeaks={showPeaks}
                onTogglePeaks={() => setShowPeaks(!showPeaks)}
                showGrid={showGrid}
                onToggleGrid={() => setShowGrid(!showGrid)}
                onZoomIn={() => {}}
                onZoomOut={() => {}}
                onReset={() => {}}
              />
            </div>

            <div className="flex-1 grid grid-rows-[1fr_auto] gap-3 min-h-0">
              <div className="min-h-0">
                <SpectrumCanvas
                  spectrumData={displaySpectra.map((s, idx) => ({
                    ...s,
                    visible: visibleLines[s.id] !== false,
                  }))}
                  showPeaks={showPeaks}
                  xLabel="波数 (cm⁻¹)"
                  yLabel="吸光度"
                  height={0}
                  className="h-full"
                />
              </div>

              <SpectrumLegend
                items={legendItems}
                onToggleVisibility={toggleVisibility}
                title="谱图列表"
              />
            </div>
          </div>

          <div className="flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-200">候选化合物</h3>
              <span className="text-xs text-slate-500">Top {candidates.length}</span>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-2">
              {candidates.map((candidate) => {
                const isSelected = selectedCandidate?.id === candidate.id;
                return (
                  <button
                    key={candidate.id}
                    onClick={() => setSelectedResultId(candidate.id)}
                    className={cn(
                      'w-full text-left p-4 rounded-xl border transition-all duration-200',
                      isSelected
                        ? 'bg-brand-500/10 border-brand-500/30 shadow-glow-sm'
                        : 'bg-slate-850 border-slate-700/50 hover:bg-slate-800/50 hover:border-slate-600/50'
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm font-bold',
                          candidate.rank === 1
                            ? 'bg-amber-500/20 text-amber-400'
                            : candidate.rank <= 3
                            ? 'bg-slate-700/50 text-slate-300'
                            : 'bg-slate-800 text-slate-500'
                        )}
                      >
                        {candidate.rank}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-sm font-semibold text-slate-200 truncate">
                            {candidate.name}
                          </span>
                          <SpectrumTypeBadge type={candidate.spectrumType} />
                          <ConfidenceBadge
                            level={getConfidenceLevel(candidate.similarity)}
                          />
                        </div>

                        <div className="flex items-center gap-3 text-xs text-slate-500 mb-2">
                          <span className="flex items-center gap-1">
                            <Hash size={12} />
                            CAS: {candidate.casNumber}
                          </span>
                          <span className="flex items-center gap-1">
                            <Beaker size={12} />
                            {candidate.formula}
                          </span>
                        </div>

                        <SimilarityBar
                          value={candidate.similarity * 100}
                          showLabel={false}
                          height="sm"
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_auto] gap-6">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Info size={16} className="text-brand-400" />
                <h4 className="text-sm font-semibold text-slate-200">化合物详情</h4>
              </div>

              {selectedCandidate ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Trophy
                      size={20}
                      className={
                        selectedCandidate.rank === 1
                          ? 'text-amber-400'
                          : 'text-slate-500'
                      }
                    />
                    <h5 className="text-lg font-bold text-slate-100">
                      {selectedCandidate.name}
                    </h5>
                    <ConfidenceBadge
                      level={getConfidenceLevel(selectedCandidate.similarity)}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-900/50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">CAS 号</p>
                      <p className="text-sm font-mono text-slate-200">
                        {selectedCandidate.casNumber}
                      </p>
                    </div>
                    <div className="bg-slate-900/50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">分子式</p>
                      <p className="text-sm font-mono text-slate-200">
                        {selectedCandidate.formula}
                      </p>
                    </div>
                    <div className="bg-slate-900/50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">光谱类型</p>
                      <SpectrumTypeBadge
                        type={selectedCandidate.spectrumType}
                        showFullName
                      />
                    </div>
                    <div className="bg-slate-900/50 rounded-lg p-3">
                      <p className="text-xs text-slate-500 mb-1">匹配排名</p>
                      <p className="text-sm font-semibold text-slate-200">
                        #{selectedCandidate.rank} / {candidates.length}
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-900/50 rounded-lg p-3">
                    <p className="text-xs text-slate-500 mb-2">整体相似度</p>
                    <SimilarityBar value={selectedCandidate.similarity * 100} height="lg" />
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">请选择候选化合物查看详情</p>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-4">
                <ListChecks size={16} className="text-emerald-400" />
                <h4 className="text-sm font-semibold text-slate-200">匹配峰位</h4>
                {matchedPeaks.length > 0 && (
                  <span className="text-xs text-slate-500">
                    {matchedPeaks.filter((m) => m.isMatch).length}/
                    {matchedPeaks.length} 匹配
                  </span>
                )}
              </div>

              <div className="bg-slate-900/50 rounded-lg p-3 max-h-[200px] overflow-y-auto">
                {matchedPeaks.length > 0 ? (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-slate-500 border-b border-slate-700/50">
                        <th className="text-left py-2 font-medium">未知峰位</th>
                        <th className="text-left py-2 font-medium">候选峰位</th>
                        <th className="text-left py-2 font-medium">偏差</th>
                        <th className="text-center py-2 font-medium">匹配</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matchedPeaks.map((m, idx) => (
                        <tr
                          key={idx}
                          className="border-b border-slate-800/50 last:border-0"
                        >
                          <td className="py-2 font-mono text-slate-300">
                            {formatNumber(m.queryPeak.x, 1)} cm⁻¹
                          </td>
                          <td className="py-2 font-mono text-slate-300">
                            {m.candidatePeak
                              ? `${formatNumber(m.candidatePeak.x, 1)} cm⁻¹`
                              : '-'}
                          </td>
                          <td className="py-2 font-mono">
                            {m.candidatePeak ? (
                              <span
                                className={
                                  m.isMatch ? 'text-emerald-400' : 'text-amber-400'
                                }
                              >
                                {m.distance > 0 ? '+' : ''}
                                {formatNumber(m.distance, 1)} cm⁻¹
                              </span>
                            ) : (
                              <span className="text-slate-600">-</span>
                            )}
                          </td>
                          <td className="py-2 text-center">
                            {m.isMatch ? (
                              <CheckCircle2
                                size={16}
                                className="text-emerald-400 mx-auto"
                              />
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-sm text-slate-500 text-center py-4">
                    暂无匹配峰位数据
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-end gap-3">
              <button
                onClick={() => navigate('/search')}
                className="btn-secondary w-full"
              >
                <ArrowLeft size={16} />
                <span>返回检索</span>
              </button>

              <button
                onClick={handleConfirm}
                disabled={!selectedCandidate}
                className="btn-primary w-full disabled:opacity-50 disabled:pointer-events-none"
              >
                <CheckCircle2 size={16} />
                <span>确认鉴定结果</span>
              </button>

              <button
                onClick={handleExportReport}
                disabled={!selectedCandidate || isExporting}
                className="btn-secondary w-full disabled:opacity-50 disabled:pointer-events-none"
              >
                {isExporting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-slate-400/30 border-t-slate-400 rounded-full animate-spin" />
                    <span>导出中...</span>
                  </>
                ) : (
                  <>
                    <FileText size={16} />
                    <span>导出报告</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
