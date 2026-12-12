import React, { useEffect, useRef } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  type ChartConfiguration,
  type ChartEvent,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Tooltip,
} from 'chart.js';

Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Tooltip
);

interface ChartCanvasProps {
  config: ChartConfiguration;
  height?: number;
  onElementClick?: (index: number, datasetIndex: number) => void;
  chartRefOut?: React.MutableRefObject<Chart | null>;
}

export const ChartCanvas: React.FC<ChartCanvasProps> = ({
  config,
  height = 240,
  onElementClick,
  chartRefOut,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const instanceRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (instanceRef.current) {
      instanceRef.current.destroy();
    }

    const isDark = document.documentElement.classList.contains('dark');
    const tickColor = isDark ? '#94a3b8' : '#475569';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';

    const mergedConfig: ChartConfiguration = {
      ...config,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 220 },
        ...config.options,
        onClick: (_event: ChartEvent, elements) => {
          if (onElementClick && elements.length > 0) {
            onElementClick(elements[0].index, elements[0].datasetIndex);
          }
        },
        plugins: {
          ...config.options?.plugins,
          legend: {
            rtl: true,
            labels: {
              color: tickColor,
              font: { family: '"IBM Plex Sans Arabic", sans-serif', size: 12 },
              boxWidth: 12,
              padding: 14,
            },
            ...config.options?.plugins?.legend,
          },
          tooltip: {
            rtl: true,
            textDirection: 'rtl',
            titleFont: { family: '"IBM Plex Sans Arabic", sans-serif', size: 13 },
            bodyFont: { family: '"IBM Plex Sans Arabic", sans-serif', size: 12 },
            ...config.options?.plugins?.tooltip,
          },
        },
        scales:
          config.type === 'pie' || config.type === 'doughnut'
            ? undefined
            : {
                x: {
                  ticks: { color: tickColor, font: { family: '"IBM Plex Sans Arabic", sans-serif', size: 11 } },
                  grid: { color: gridColor },
                  ...(config.options?.scales?.x || {}),
                },
                y: {
                  ticks: { color: tickColor, font: { family: '"IBM Plex Sans Arabic", sans-serif', size: 11 } },
                  grid: { color: gridColor },
                  ...(config.options?.scales?.y || {}),
                },
              },
      },
    };

    const chart = new Chart(canvas, mergedConfig);
    instanceRef.current = chart;
    if (chartRefOut) chartRefOut.current = chart;

    return () => {
      chart.destroy();
      instanceRef.current = null;
      if (chartRefOut) chartRefOut.current = null;
    };
  }, [config, onElementClick, chartRefOut]);

  return (
    <div style={{ height }} className="relative w-full">
      <canvas ref={canvasRef} />
    </div>
  );
};
