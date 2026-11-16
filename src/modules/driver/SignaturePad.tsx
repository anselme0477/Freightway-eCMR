import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Eraser } from 'lucide-react';
import { useI18n } from '../../i18n/I18nProvider';
import type { SignaturePoint, SignatureStroke } from '../ecmr/types';

const LINE_WIDTH_PX = 3;
const INK_COLOR = '#0f172a';

type SignaturePadProps = {
  onChange: (strokes: SignatureStroke[]) => void;
};

export function SignaturePad({ onChange }: SignaturePadProps) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<SignatureStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<SignatureStroke | null>(null);
  const visibleStrokes = useMemo(
    () => (activeStroke ? [...strokes, activeStroke] : strokes),
    [strokes, activeStroke],
  );

  useEffect(() => {
    onChange(strokes);
  }, [strokes, onChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = LINE_WIDTH_PX;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK_COLOR;

    visibleStrokes.forEach((stroke) => drawStroke(ctx, stroke, width, height));
  }, [visibleStrokes]);

  const toPoint = (event: PointerEvent<HTMLCanvasElement>): SignaturePoint => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: normalize((event.clientX - rect.left) / rect.width),
      y: normalize((event.clientY - rect.top) / rect.height),
    };
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setActiveStroke([toPoint(event)]);
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!activeStroke) return;
    const point = toPoint(event);
    setActiveStroke((current) => (current ? [...current, point] : current));
  };

  const finishStroke = () => {
    if (!activeStroke) return;
    setStrokes((current) => [...current, activeStroke]);
    setActiveStroke(null);
  };

  const clear = () => {
    setStrokes([]);
    setActiveStroke(null);
  };

  return (
    <div className="space-y-3">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={t('sign.pad.label')}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className="block h-56 w-full touch-none cursor-crosshair rounded-xl border-2 border-dashed border-slate-400 bg-white dark:border-slate-500"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('sign.pad.hint')}</p>
        <button
          type="button"
          onClick={clear}
          disabled={strokes.length === 0 && activeStroke === null}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-ocean-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:text-slate-400 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus:ring-offset-slate-900 dark:disabled:text-slate-500"
        >
          <Eraser className="h-4 w-4" aria-hidden="true" />
          {t('sign.pad.clear')}
        </button>
      </div>
    </div>
  );
}

function normalize(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * 10000) / 10000;
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: SignatureStroke, width: number, height: number): void {
  const [first] = stroke;
  if (!first) return;
  ctx.beginPath();
  ctx.moveTo(first.x * width, first.y * height);
  if (stroke.length === 1) {
    ctx.lineTo(first.x * width + 0.1, first.y * height);
  }
  stroke.slice(1).forEach((point) => ctx.lineTo(point.x * width, point.y * height));
  ctx.stroke();
}
