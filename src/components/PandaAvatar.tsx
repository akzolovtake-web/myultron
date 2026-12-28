import type { AssistantStatus } from '../types';

interface PandaAvatarProps {
  status: AssistantStatus;
  size?: 'sm' | 'md' | 'lg';
}

export function PandaAvatar({ status, size = 'lg' }: PandaAvatarProps) {
  const isListening = status === 'СЛУШАЮ...';
  const isBusy = status === 'ВЫПОЛНЯЮ...';
  const dim = size === 'sm' ? 28 : size === 'md' ? 40 : 112;
  const ringColor = isListening ? '#F59E0B' : isBusy ? '#EF4444' : '#DC2626';

  return (
    <svg
      width={dim}
      height={dim}
      viewBox="0 0 112 112"
      fill="none"
      aria-hidden="true"
      className="shrink-0 select-none"
    >
      {/* Crimson sun halo behind Panda */}
      <circle
        cx="56"
        cy="56"
        r="50"
        fill="#140D0E"
        fillOpacity="0.65"
        stroke={ringColor}
        strokeWidth={size === 'sm' ? 2.5 : 1.75}
        strokeOpacity={isListening || isBusy ? 0.95 : 0.65}
      />
      <circle
        cx="56"
        cy="56"
        r="43"
        fill="#DC2626"
        fillOpacity={isListening ? 0.22 : isBusy ? 0.3 : 0.14}
        className={isListening || isBusy ? 'panda-halo-fast' : 'panda-halo-calm'}
      />

      {/* Active spinning arc when listening or executing */}
      {(isListening || isBusy) && (
        <circle
          cx="56"
          cy="56"
          r="50"
          stroke={isListening ? '#FDE68A' : '#FCA5A5'}
          strokeWidth="2.25"
          strokeDasharray="24 44"
          strokeLinecap="round"
          className="ultron-ring-active"
        />
      )}

      <g className={isListening || isBusy ? 'panda-bob-active' : 'panda-bob-calm'}>
        {/* Left & Right round ink ears */}
        <circle cx="31" cy="34" r="13.5" fill="#171416" />
        <circle cx="31" cy="34" r="7.5" fill="#2A2427" />
        <circle cx="81" cy="34" r="13.5" fill="#171416" />
        <circle cx="81" cy="34" r="7.5" fill="#2A2427" />

        {/* Head silhouette (soft warm ivory) */}
        <ellipse cx="56" cy="60" rx="31" ry="27" fill="#F6F1EA" />

        {/* Subtle crimson Japanese headband ribbon when busy */}
        {isBusy && (
          <g>
            <path
              d="M27 49 Q56 41 85 49 L86 54 Q56 46 26 54 Z"
              fill="#DC2626"
            />
            <path
              d="M84 51 L95 57 L92 61 L83 54 Z"
              fill="#B91C1C"
            />
          </g>
        )}

        {/* Characteristic dark eye patches */}
        <ellipse
          cx="42.5"
          cy="59"
          rx="9.5"
          ry="11"
          transform="rotate(-14 42.5 59)"
          fill="#1A1618"
        />
        <ellipse
          cx="69.5"
          cy="59"
          rx="9.5"
          ry="11"
          transform="rotate(14 69.5 59)"
          fill="#1A1618"
        />

        {/* Expressive eyes with subtle blink animation */}
        <g className={isListening || isBusy ? '' : 'panda-blink'}>
          <circle cx="43.5" cy="58.5" r={isListening ? 4.1 : 3.5} fill="#FAF7F2" />
          <circle cx="68.5" cy="58.5" r={isListening ? 4.1 : 3.5} fill="#FAF7F2" />
          <circle cx="44.2" cy="58.5" r={isListening ? 2.1 : 1.9} fill="#141113" />
          <circle cx="69.2" cy="58.5" r={isListening ? 2.1 : 1.9} fill="#141113" />
          <circle cx="45" cy="57.2" r="0.9" fill="#FFFFFF" />
          <circle cx="70" cy="57.2" r="0.9" fill="#FFFFFF" />
        </g>

        {/* Soft rosy cheeks matching sakura tone */}
        <ellipse cx="32.5" cy="69.5" rx="4.5" ry="2.6" fill="#EF4444" fillOpacity="0.28" />
        <ellipse cx="79.5" cy="69.5" rx="4.5" ry="2.6" fill="#EF4444" fillOpacity="0.28" />

        {/* Nose */}
        <ellipse cx="56" cy="68.5" rx="5.2" ry="3.5" fill="#1A1618" />
        <ellipse cx="54.8" cy="67.5" rx="1.6" ry="0.9" fill="#52484D" />

        {/* Mouth expression reacting to live state */}
        {isListening ? (
          <ellipse cx="56" cy="76.5" rx="3.2" ry="2.8" fill="#1A1618" />
        ) : isBusy ? (
          <path
            d="M50.5 76.2 Q56 74.2 61.5 76.2"
            stroke="#1A1618"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M49 74.8 Q53 79 56 74.6 Q59 79 63 74.8"
            stroke="#1A1618"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </g>
    </svg>
  );
}
