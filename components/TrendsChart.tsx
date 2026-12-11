// components/TrendsChart.tsx
'use client'

import React, { useRef } from 'react';
import { ImageDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useTheme } from '@/components/ThemeProvider';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ChartOptions
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { Chart } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);
Chart.register(ChartDataLabels);

export interface TrendData {
  date: string;
  "จำนวนผู้ป่วย": number;
}

export interface MultiSeriesTrendData {
  labels: string[];
  series: {
    key: string;
    label: string;
    data: number[];
    total?: number;
  }[];
}

interface TrendsChartProps {
  data?: TrendData[];
  multiSeries?: MultiSeriesTrendData | null;
  colorMap?: Record<string, string>;
  loading: boolean;
  exportFilename?: string;
  exportTitle?: string;
  chartId?: string;
}

const SERIES_COLORS = [
  '#0369a1',
  '#dc2626',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#db2777',
  '#0891b2',
  '#4f46e5',
  '#65a30d',
  '#ea580c',
];

const TrendsChart: React.FC<TrendsChartProps> = ({
  data = [],
  multiSeries,
  colorMap,
  loading,
  exportFilename = 'maekok-chart',
  exportTitle,
  chartId,
}) => {
  const chartRef = useRef<ChartJS<'line'> | null>(null);
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const handleExportImage = (format: 'png' | 'jpeg') => {
    const sourceCanvas = chartRef.current?.canvas;
    if (!sourceCanvas) return;

    const pad = 24;
    const titleHeight = exportTitle ? 36 : 0;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = sourceCanvas.width + pad * 2;
    exportCanvas.height = sourceCanvas.height + pad * 2 + titleHeight;

    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = isDark ? '#0f172a' : '#ffffff';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    if (exportTitle) {
      ctx.fillStyle = isDark ? '#f1f5f9' : '#0f172a';
      ctx.font = '600 18px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(exportTitle, pad, pad + titleHeight / 2 - 4);
    }

    ctx.drawImage(sourceCanvas, pad, pad + titleHeight);

    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpeg' ? 'jpg' : 'png';
    const dateStamp = new Date().toISOString().split('T')[0];
    const dataUrl = exportCanvas.toDataURL(mime, 0.95);

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${exportFilename}_${dateStamp}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  const isMulti = Boolean(multiSeries);
  const pointCount = isMulti ? (multiSeries?.labels.length ?? 0) : data.length;
  const isSparse = pointCount > 0 && pointCount <= 15;

  const textColor = isDark ? '#cbd5e1' : '#334155';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.22)';
  const pointBorderColor = isDark ? '#0f172a' : '#ffffff';
  const singleLineColor = isDark ? '#38bdf8' : '#0284c7';
  const singleFillColor = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(2, 132, 199, 0.08)';

  const chartData = isMulti && multiSeries
    ? {
        labels: multiSeries.labels,
        datasets: multiSeries.series.map((s, idx) => {
          const color = colorMap?.[s.key] ?? SERIES_COLORS[idx % SERIES_COLORS.length];
          return {
            label: s.label,
            data: s.data,
            borderColor: color,
            backgroundColor: `${color}22`,
            borderWidth: 2,
            pointBackgroundColor: color,
            pointBorderColor,
            pointBorderWidth: 1,
            pointRadius: isSparse ? 4 : 2,
            pointHoverRadius: 6,
            tension: 0.3,
            fill: false,
          };
        }),
      }
    : {
        labels: data.map(item => item.date),
        datasets: [
          {
            label: 'จำนวนผู้ป่วย',
            data: data.map(item => item["จำนวนผู้ป่วย"]),
            borderColor: singleLineColor,
            backgroundColor: singleFillColor,
            borderWidth: 2.5,
            pointBackgroundColor: singleLineColor,
            pointBorderColor,
            pointBorderWidth: 2,
            pointRadius: isSparse ? 5 : 3,
            pointHoverRadius: 7,
            tension: 0.35,
            fill: true,
          },
        ],
      };

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          padding: 14,
          color: textColor,
          font: { size: 12 },
        },
      },
      tooltip: {
        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.96)' : 'rgba(255, 255, 255, 0.96)',
        titleColor: isDark ? '#f1f5f9' : '#0f172a',
        bodyColor: isDark ? '#e2e8f0' : '#334155',
        borderColor: isDark ? '#334155' : '#cbd5e1',
        borderWidth: 1,
        cornerRadius: 10,
        displayColors: true,
        padding: 12,
      },
      datalabels: {
        display: false,
      },
    },
    scales: {
      x: {
        ticks: {
          color: textColor,
          font: { size: 11 },
          maxRotation: 45,
          minRotation: 0,
          autoSkip: true,
          maxTicksLimit: 18,
        },
        grid: {
          color: gridColor,
        },
        border: {
          display: false,
        },
      },
      y: {
        beginAtZero: true,
        grace: '20%',
        ticks: {
          precision: 0,
          color: textColor,
          font: { size: 12 },
        },
        grid: {
          color: gridColor,
        },
        border: {
          display: false,
        },
      },
    },
    interaction: {
      intersect: false,
      mode: 'index',
    },
  };

  if (loading) {
    return <Skeleton className="h-full w-full rounded-lg" />;
  }

  const hasData = isMulti
    ? Boolean(multiSeries && multiSeries.labels.length > 0 && multiSeries.series.length > 0)
    : data.length > 0;

  if (!hasData) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        <div className="text-center">
          <div className="text-base font-medium text-foreground">ไม่มีข้อมูลสำหรับแสดงกราฟ</div>
          <div className="text-sm mt-1">ลองเปลี่ยนเงื่อนไขการค้นหา</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full">
      <div className="flex justify-end gap-1.5 mb-2 shrink-0">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => handleExportImage('png')}
          className="h-7 px-2.5 text-xs gap-1"
        >
          <ImageDown className="h-3.5 w-3.5" />
          PNG
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => handleExportImage('jpeg')}
          className="h-7 px-2.5 text-xs gap-1"
        >
          <ImageDown className="h-3.5 w-3.5" />
          JPG
        </Button>
      </div>
      <div className="flex-1 min-h-0 w-full" data-chart-id={chartId}>
        <Line ref={chartRef} data={chartData} options={options} />
      </div>
    </div>
  );
};

export default TrendsChart;
