import type { SignatureStroke } from './types';

type SignatureViewProps = {
  strokes: SignatureStroke[];
  label: string;
  className?: string;
};

export function SignatureView({ strokes, label, className }: SignatureViewProps) {
  return (
    <svg viewBox="0 0 1 1" preserveAspectRatio="xMidYMid meet" role="img" aria-label={label} className={className}>
      {strokes.map((stroke, index) => (
        <path
          key={index}
          d={toPath(stroke)}
          fill="none"
          stroke="#0f172a"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

function toPath(stroke: SignatureStroke): string {
  const [first] = stroke;
  if (!first) return '';
  if (stroke.length === 1) return `M ${first.x} ${first.y} L ${first.x + 0.001} ${first.y}`;
  return stroke.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
}
