import { useId } from 'react';

/**
 * Animated faceted-crystal Ollo assistant mascot.
 * Matches the geometric glowing blue sapphire head, floating wing shards,
 * tilted orbital halo ring, sparkles, and dark visor with moving face features.
 *
 * @param {object} props
 * @param {number} [props.size=64] Pixel size of the avatar box
 * @param {'happy'|'idle'|'thinking'|'talking'|'excited'|'strict'|'sleeping'} [props.mood='happy'] Current expression mood
 * @param {boolean} [props.animate=true] Enable floating, blink, and sparkle animations
 * @param {number} [props.tiltDeg=0] Subtle body rotation in degrees
 * @param {'none'|'wave'|'point'} [props.gesture='none'] Optional crystal hand gesture
 * @param {number} [props.pointAngle=0] Direction angle (deg from +X) when gesture='point'
 */
export default function OlloAvatar({
  size = 64,
  mood = 'happy',
  animate = true,
  tiltDeg = 0,
  gesture = 'none',
  pointAngle = 0,
}) {
  const uid = useId().replace(/:/g, '');

  const isTalking = mood === 'talking';
  const isThinking = mood === 'thinking';
  const isExcited = mood === 'excited';
  const isStrict = mood === 'strict';
  const isSleeping = mood === 'sleeping';
  const isHappy = mood === 'happy' || isExcited;
  const flipPointHand = Math.cos((pointAngle * Math.PI) / 180) < 0;

  const glowColor = isSleeping
    ? 'rgba(99, 102, 241, 0.35)'
    : isStrict
      ? 'rgba(245, 158, 11, 0.55)'
      : isExcited
        ? 'rgba(56, 189, 248, 0.7)'
        : 'rgba(99, 102, 241, 0.65)';

  return (
    <div
      className={`ollo-avatar-root ${animate ? 'is-animated' : ''} mood-${mood}`}
      style={{
        width: size,
        height: size,
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        userSelect: 'none',
        transform: tiltDeg ? `rotate(${tiltDeg}deg)` : undefined,
        transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        filter: `drop-shadow(0 0 ${Math.max(4, Math.round(size * 0.14))}px ${glowColor})`,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 220 220"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ overflow: 'visible' }}
      >
        <defs>
          <radialGradient id={`ollo-bg-glow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isStrict ? '#f59e0b' : '#60a5fa'} stopOpacity="0.4" />
            <stop offset="55%" stopColor="#4f46e5" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={`ollo-crystal-top-${uid}`} x1="60" y1="30" x2="155" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e0e7ff" />
            <stop offset="45%" stopColor="#93c5fd" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>

          <linearGradient id={`ollo-crystal-mid-${uid}`} x1="45" y1="60" x2="175" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="50%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>

          <linearGradient id={`ollo-crystal-deep-${uid}`} x1="70" y1="110" x2="150" y2="180" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="60%" stopColor="#312e81" />
            <stop offset="100%" stopColor="#1e1b4b" />
          </linearGradient>

          <linearGradient id={`ollo-shard-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#dbeafe" />
            <stop offset="50%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#3730a3" />
          </linearGradient>

          <linearGradient id={`ollo-visor-${uid}`} x1="70" y1="78" x2="150" y2="145" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#070d1f" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>

          <linearGradient id={`ollo-orbit-${uid}`} x1="15" y1="80" x2="205" y2="135" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.1" />
            <stop offset="35%" stopColor="#e0f2fe" stopOpacity="0.95" />
            <stop offset="70%" stopColor="#818cf8" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.08" />
          </linearGradient>

          <filter id={`ollo-eye-glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Soft ambient aura behind Ollo */}
        <circle cx="110" cy="110" r="88" fill={`url(#ollo-bg-glow-${uid})`} />

        {/* Ground levitation halo */}
        <ellipse
          cx="110"
          cy="192"
          rx="42"
          ry="7"
          stroke="#60a5fa"
          strokeOpacity="0.45"
          strokeWidth="2"
          fill="#3b82f6"
          fillOpacity="0.1"
          className={animate ? 'ollo-ground-ring' : ''}
        />

        {/* Back arc of tilted orbital ring */}
        <path
          d="M 24 85 C 18 58, 92 48, 178 82"
          stroke={`url(#ollo-orbit-${uid})`}
          strokeWidth="2.8"
          strokeLinecap="round"
          opacity="0.5"
        />

        {/* Sparkle Stars */}
        <g className={animate ? 'ollo-sparkle-group' : ''}>
          <path d="M174 36 L177 44 L185 47 L177 50 L174 58 L171 50 L163 47 L171 44 Z" fill="#bfdbfe" opacity="0.9" />
          <path d="M174 146 L176 151 L181 153 L176 155 L174 160 L172 155 L167 153 L172 151 Z" fill="#93c5fd" opacity="0.85" />
          <path d="M36 144 L38 148 L42 150 L38 152 L36 156 L34 152 L30 150 L34 148 Z" fill="#93c5fd" opacity="0.8" />
        </g>

        {/* Main Floating Crystal Body Group */}
        <g className={animate ? 'ollo-body-float' : ''}>
          {/* Left Floating Crystal Ear/Wing Shard */}
          <g className={animate ? 'ollo-shard-left' : ''}>
            <polygon
              points="26,56 46,48 52,88 38,112 24,84"
              fill={`url(#ollo-shard-${uid})`}
              fillOpacity="0.88"
              stroke="#dbeafe"
              strokeOpacity="0.7"
              strokeWidth="1.2"
            />
            <polyline points="46,48 36,80 38,112" stroke="#eff6ff" strokeOpacity="0.55" strokeWidth="1" />
            <line x1="24" y1="84" x2="52" y2="88" stroke="#bfdbfe" strokeOpacity="0.45" strokeWidth="1" />
          </g>

          {/* Right Floating Crystal Ear/Wing Shard */}
          <g className={animate ? 'ollo-shard-right' : ''}>
            <polygon
              points="174,66 196,72 190,114 172,130 164,96"
              fill={`url(#ollo-shard-${uid})`}
              fillOpacity="0.88"
              stroke="#dbeafe"
              strokeOpacity="0.7"
              strokeWidth="1.2"
            />
            <polyline points="174,66 181,98 172,130" stroke="#eff6ff" strokeOpacity="0.55" strokeWidth="1" />
            <line x1="164" y1="96" x2="190" y2="114" stroke="#bfdbfe" strokeOpacity="0.45" strokeWidth="1" />
          </g>

          {/* Central Faceted Sapphire Crystal Head */}
          <g>
            {/* Outer diamond-hexagon crystal base */}
            <polygon
              points="110,32 158,58 172,102 150,152 110,174 68,150 48,100 66,54"
              fill={`url(#ollo-crystal-mid-${uid})`}
              stroke="#dbeafe"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Top bright crystal crown facets */}
            <polygon
              points="110,32 158,58 134,74 86,74 66,54"
              fill={`url(#ollo-crystal-top-${uid})`}
              fillOpacity="0.85"
            />
            <polygon
              points="110,32 134,74 86,74"
              fill="#e0f2fe"
              fillOpacity="0.52"
            />
            {/* Left & Right side highlights */}
            <polygon points="66,54 86,74 62,102 48,100" fill="#a5b4fc" fillOpacity="0.45" />
            <polygon points="158,58 172,102 156,104 134,74" fill="#93c5fd" fillOpacity="0.4" />
            {/* Deep lower chin crystal facets */}
            <polygon
              points="62,102 68,150 110,174 150,152 156,104 110,148"
              fill={`url(#ollo-crystal-deep-${uid})`}
              fillOpacity="0.75"
            />
            <polygon points="110,148 150,152 110,174" fill="#3b82f6" fillOpacity="0.4" />

            {/* Crisp specular facet wireframe ridges */}
            <polyline points="66,54 86,74 110,32 134,74 158,58" stroke="#eff6ff" strokeOpacity="0.65" strokeWidth="1.1" />
            <polyline points="48,100 62,102 68,150 110,174 150,152 156,104 172,102" stroke="#bfdbfe" strokeOpacity="0.55" strokeWidth="1.1" />
            <line x1="110" y1="146" x2="110" y2="174" stroke="#93c5fd" strokeOpacity="0.6" strokeWidth="1.2" />
          </g>

          {/* Dark Visor Screen Recessed Faceplate */}
          <rect
            x="64"
            y="72"
            width="92"
            height="70"
            rx="30"
            fill={`url(#ollo-visor-${uid})`}
            stroke="#93c5fd"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          {/* Subtle glass reflection streak on visor */}
          <path
            d="M 76 84 Q 110 75 142 82"
            stroke="#ffffff"
            strokeOpacity="0.16"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Moving Expressive Face Features */}
          <g
            className={animate ? 'ollo-face-gaze' : ''}
            filter={`url(#ollo-eye-glow-${uid})`}
          >
            {isHappy && (
              /* Signature happy curved ^ ^ eyes from reference + subtle blink */
              <g className={animate ? 'ollo-eyes-blink' : ''} style={{ transformOrigin: '110px 104px' }}>
                <path
                  d="M 79 110 Q 90 93 101 110"
                  stroke="#f8fafc"
                  strokeWidth="6.2"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M 119 110 Q 130 93 141 110"
                  stroke="#f8fafc"
                  strokeWidth="6.2"
                  strokeLinecap="round"
                  fill="none"
                />
                {isExcited && (
                  <path
                    d="M 101 122 Q 110 130 119 122"
                    stroke="#7dd3fc"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
              </g>
            )}

            {mood === 'idle' && (
              /* Curious glowing oval eyes that blink & look around */
              <g className={animate ? 'ollo-eyes-blink' : ''} style={{ transformOrigin: '110px 105px' }}>
                <rect x="83" y="94" width="14" height="22" rx="7" fill="#f8fafc" />
                <rect x="123" y="94" width="14" height="22" rx="7" fill="#f8fafc" />
                <circle cx="88" cy="100" r="2.6" fill="#38bdf8" />
                <circle cx="128" cy="100" r="2.6" fill="#38bdf8" />
              </g>
            )}

            {isTalking && (
              /* Bright expressive eyes + animated pulsing speech bars/smile */
              <g>
                <g className={animate ? 'ollo-eyes-blink' : ''} style={{ transformOrigin: '110px 100px' }}>
                  <path
                    d="M 79 104 Q 90 90 101 104"
                    stroke="#f8fafc"
                    strokeWidth="5.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M 119 104 Q 130 90 141 104"
                    stroke="#f8fafc"
                    strokeWidth="5.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>
                <g className={animate ? 'ollo-mouth-talk' : ''} style={{ transformOrigin: '110px 123px' }}>
                  <rect x="102" y="117" width="16" height="10" rx="5" fill="#7dd3fc" />
                </g>
              </g>
            )}

            {isThinking && (
              /* Animated thinking dots + tilted curious eyes */
              <g>
                <circle cx="89" cy="100" r="6.5" fill="#e0f2fe" />
                <circle cx="131" cy="100" r="6.5" fill="#e0f2fe" />
                <circle cx="98" cy="123" r="3" fill="#7dd3fc" className="ollo-think-dot-1" />
                <circle cx="110" cy="123" r="3" fill="#7dd3fc" className="ollo-think-dot-2" />
                <circle cx="122" cy="123" r="3" fill="#7dd3fc" className="ollo-think-dot-3" />
              </g>
            )}

            {isStrict && (
              /* Polite boundary / guardrail angled brow eyes + flat dash mouth */
              <g>
                <line x1="80" y1="96" x2="100" y2="103" stroke="#fde68a" strokeWidth="5.2" strokeLinecap="round" />
                <line x1="140" y1="96" x2="120" y2="103" stroke="#fde68a" strokeWidth="5.2" strokeLinecap="round" />
                <circle cx="91" cy="108" r="4.5" fill="#fef3c7" />
                <circle cx="129" cy="108" r="4.5" fill="#fef3c7" />
                <line x1="102" y1="125" x2="118" y2="125" stroke="#fcd34d" strokeWidth="3.5" strokeLinecap="round" />
              </g>
            )}

            {isSleeping && (
              /* Peaceful closed crescent eyes & tiny sleepy breath bubble */
              <g>
                <path
                  d="M 80 105 Q 90 115 100 105"
                  stroke="#bfdbfe"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M 120 105 Q 130 115 140 105"
                  stroke="#bfdbfe"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="110" cy="123" r="3.4" fill="#93c5fd" opacity="0.7" className={animate ? 'ollo-sleep-breath' : ''} />
              </g>
            )}
          </g>
        </g>

        {/* Floating Z Z Z rising from Ollo while asleep */}
        {isSleeping && (
          <g aria-hidden="true">
            <text
              x="150"
              y="62"
              fill="#e0e7ff"
              fontSize="20"
              fontWeight="800"
              fontFamily="Outfit, sans-serif"
              className={animate ? 'ollo-zzz-1' : ''}
            >
              Z
            </text>
            <text
              x="166"
              y="42"
              fill="#bfdbfe"
              fontSize="16"
              fontWeight="800"
              fontFamily="Outfit, sans-serif"
              className={animate ? 'ollo-zzz-2' : ''}
            >
              z
            </text>
            <text
              x="180"
              y="26"
              fill="#93c5fd"
              fontSize="13"
              fontWeight="800"
              fontFamily="Outfit, sans-serif"
              className={animate ? 'ollo-zzz-3' : ''}
            >
              z
            </text>
          </g>
        )}

        {/* Front arc of tilted orbital ring crossing in front of chin */}
        <path
          d="M 24 85 C 12 128, 125 162, 198 118 C 206 112, 200 94, 178 82"
          stroke={`url(#ollo-orbit-${uid})`}
          strokeWidth="3.2"
          strokeLinecap="round"
          className={animate ? 'ollo-orbit-pulse' : ''}
        />

        {/* Expressive Floating Crystal Hands (wave for intro, pointing hand for tour targets) */}
        {gesture === 'wave' && (
          <g aria-hidden="true">
            {/* Resting Left Crystal Hand */}
            <g className={animate ? 'ollo-hand-rest' : ''}>
              <ellipse
                cx="48"
                cy="144"
                rx="13"
                ry="10"
                transform="rotate(-18 48 144)"
                fill={`url(#ollo-shard-${uid})`}
                stroke="#e0f2fe"
                strokeWidth="1.4"
              />
            </g>

            {/* Waving Right Crystal Hand */}
            <g className={animate ? 'ollo-hand-wave' : ''}>
              <g filter={`url(#ollo-eye-glow-${uid})`}>
                {/* Palm + 4 crystal fingers raised cheerfully */}
                <path
                  d="M 164 114 C 160 100, 166 86, 174 78 C 177 75, 181 77, 180 83 L 177 96 L 184 74 C 186 70, 191 72, 190 78 L 185 97 L 194 78 C 196 74, 201 77, 198 83 L 191 101 L 199 88 C 202 85, 206 88, 203 94 L 191 116 C 186 125, 171 127, 165 120 Z"
                  fill={`url(#ollo-crystal-top-${uid})`}
                  stroke="#e0f2fe"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path
                  d="M 169 113 L 180 102 L 189 112"
                  stroke="#eff6ff"
                  strokeOpacity="0.65"
                  strokeWidth="1.2"
                  fill="none"
                />
              </g>
            </g>
          </g>
        )}

        {gesture === 'point' && (
          <g aria-hidden="true">
            {/* Resting Opposite Hand */}
            <g className={animate ? 'ollo-hand-rest' : ''}>
              <ellipse
                cx={flipPointHand ? '164' : '54'}
                cy="152"
                rx="12"
                ry="9.5"
                transform={`rotate(${flipPointHand ? 18 : -18} ${flipPointHand ? 164 : 54} 152)`}
                fill={`url(#ollo-shard-${uid})`}
                stroke="#dbeafe"
                strokeWidth="1.4"
              />
            </g>

            {/* Articulated Pointing Crystal Hand rotating cleanly toward target */}
            <g
              transform={`rotate(${pointAngle} 110 110)`}
              style={{ transition: 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)' }}
            >
              <g transform={flipPointHand ? 'translate(0, 220) scale(1, -1)' : undefined}>
                <g className={animate ? 'ollo-hand-point-nudge' : ''} filter={`url(#ollo-eye-glow-${uid})`}>
                  {/* Faceted palm + curled fingers + extended glowing index finger pointing out along +X */}
                  <path
                    d="M 172 103 C 175 94, 184 91, 192 94 L 195 96 L 222 96 C 228 96, 230 104, 222 106 L 199 107 C 204 109, 205 115, 198 116 L 193 116 C 198 118, 198 124, 191 124 L 182 124 C 174 123, 169 114, 172 103 Z"
                    fill={`url(#ollo-crystal-top-${uid})`}
                    stroke="#e0f2fe"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                  {/* Crystal facet ridge & bright fingertip beacon */}
                  <polyline
                    points="177,104 190,101 220,101"
                    stroke="#eff6ff"
                    strokeOpacity="0.7"
                    strokeWidth="1.2"
                    fill="none"
                  />
                  <circle cx="224" cy="101" r="4.2" fill="#7dd3fc" opacity="0.95" />
                </g>
              </g>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}
