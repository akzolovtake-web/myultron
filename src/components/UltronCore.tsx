import type { AssistantStatus } from '../types';

interface UltronCoreProps {
  status: AssistantStatus;
  size?: 'sm' | 'lg';
}

export function UltronCore({ status, size = 'lg' }: UltronCoreProps) {
  const isListening = status === 'СЛУШАЮ...';
  const isBusy = status === 'ВЫПОЛНЯЮ...';
  const strokeAccent = isListening ? '#F59E0B' : isBusy ? '#EF4444' : '#71717A';
  const coreFill = isListening ? '#F59E0B' : isBusy ? '#EF4444' : '#E4E4E7';
  const dim = size === 'sm' ? 24 : 84;

  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 84 84"
      fill="none"
      aria-hidden="true"
      className="shrink-0 select-none"
    >
      {/* Subtle outer calibrated ring */}
      <circle
        cx="42"
        cy="42"
        r="38"
        stroke="#1F242E"
        strokeWidth="1"
      />
      <circle
        cx="42"
        cy="42"
        r="38"
        stroke={strokeAccent}
        strokeWidth="1.25"
        strokeDasharray="18 28 6 24"
        strokeLinecap="round"
        opacity={isListening || isBusy ? 0.95 : 0.45}
        className={isListening || isBusy ? 'ultron-ring-active' : 'ultron-ring-outer'}
      />

      {/* Counter-rotating inner aperture */}
      <circle
        cx="42"
        cy="42"
        r="26"
        stroke="#2A303D"
        strokeWidth="1"
        strokeDasharray="36 16"
        strokeLinecap="round"
        className="ultron-ring-inner"
      />

      {/* Minimal center core */}
      <circle
        cx="42"
        cy="42"
        r="11"
        stroke={strokeAccent}
        strokeWidth="1.2"
        opacity="0.55"
      />
      <circle
        cx="42"
        cy="42"
        r={size === 'sm' ? 6 : 4.5}
        fill={coreFill}
        className={isListening || isBusy ? 'ultron-core-fast' : 'ultron-core-pulse'}
      />
    </svg>
  );
}
