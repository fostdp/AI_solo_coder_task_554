import { useEffect, useRef } from 'react';
import { IcePoint } from '../../shared/types';
import { useSimulationStore } from '../store/useSimulationStore';

interface AirfoilCanvasProps {
  width?: number;
  height?: number;
}

export default function AirfoilCanvas({ width = 800, height = 400 }: AirfoilCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { airfoilPoints, iceShapePoints, performance, iceThickness } = useSimulationStore();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawAirfoil(ctx, airfoilPoints, iceShapePoints, performance.iceType, iceThickness);
  }, [airfoilPoints, iceShapePoints, performance.iceType, iceThickness]);

  const drawAirfoil = (
    ctx: CanvasRenderingContext2D,
    airfoil: IcePoint[],
    ice: IcePoint[],
    iceType: string,
    thickness: number
  ) => {
    const canvas = ctx.canvas;
    const padding = 50;
    const scaleX = (canvas.width - 2 * padding);
    const scaleY = (canvas.height - 2 * padding) * 2;
    const offsetY = canvas.height / 2;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawGrid(ctx, canvas.width, canvas.height);

    drawFlowArrows(ctx, canvas.width, canvas.height);

    if (thickness > 0.001) {
      ctx.beginPath();
      ice.forEach((point, i) => {
        const x = padding + point.x * scaleX;
        const y = offsetY - point.y * scaleY;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.closePath();

      const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
      if (iceType === 'rime') {
        gradient.addColorStop(0, 'rgba(147, 197, 253, 0.9)');
        gradient.addColorStop(0.5, 'rgba(191, 219, 254, 0.8)');
        gradient.addColorStop(1, 'rgba(226, 232, 240, 0.7)');
      } else {
        gradient.addColorStop(0, 'rgba(56, 189, 248, 0.8)');
        gradient.addColorStop(0.5, 'rgba(125, 211, 252, 0.7)');
        gradient.addColorStop(1, 'rgba(186, 230, 253, 0.6)');
      }
      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.strokeStyle = iceType === 'rime' ? '#93c5fd' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.beginPath();
    airfoil.forEach((point, i) => {
      const x = padding + point.x * scaleX;
      const y = offsetY - point.y * scaleY;
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.closePath();

    const airfoilGradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
    airfoilGradient.addColorStop(0, '#475569');
    airfoilGradient.addColorStop(0.5, '#64748b');
    airfoilGradient.addColorStop(1, '#334155');
    ctx.fillStyle = airfoilGradient;
    ctx.fill();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawLeadingEdgeHighlight(ctx, padding, scaleX, offsetY);
  };

  const drawGrid = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.3)';
    ctx.lineWidth = 1;

    const gridSize = 40;

    for (let x = 0; x <= width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    for (let y = 0; y <= height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  };

  const drawFlowArrows = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1;

    const arrowSpacing = 80;
    const arrowLength = 30;

    for (let y = 60; y < height - 30; y += arrowSpacing) {
      for (let x = 100; x < width - 50; x += arrowSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + arrowLength, y);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x + arrowLength, y);
        ctx.lineTo(x + arrowLength - 6, y - 4);
        ctx.lineTo(x + arrowLength - 6, y + 4);
        ctx.closePath();
        ctx.fill();
      }
    }
  };

  const drawLeadingEdgeHighlight = (
    ctx: CanvasRenderingContext2D,
    padding: number,
    scaleX: number,
    offsetY: number
  ) => {
    const leX = padding;
    const leY = offsetY;

    ctx.beginPath();
    ctx.arc(leX, leY, 8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.6)';
    ctx.fill();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('前缘', leX - 12, leY + 25);
  };

  return (
    <div className="relative rounded-xl overflow-hidden shadow-2xl border border-slate-700">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="block"
      />
      <div className="absolute top-4 left-4 flex items-center gap-2">
        <span className="px-3 py-1 bg-slate-800/80 rounded-lg text-sm text-slate-300 font-medium">
          NACA 2412 翼型
        </span>
      </div>
      <div className="absolute bottom-4 left-4 flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-blue-400 rounded opacity-80"></div>
          <span className="text-xs text-slate-400">明冰 (Glaze Ice)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-blue-200 rounded opacity-80"></div>
          <span className="text-xs text-slate-400">霜冰 (Rime Ice)</span>
        </div>
      </div>
    </div>
  );
}
