import {
  CalendarCheck,
  ShieldPlus,
  Handshake,
  Target,
  Clock,
  Gauge,
  LifeBuoy,
  CheckCircle2,
  AlarmClock,
  Moon,
  Sun,
  Sparkles,
  HeartHandshake,
  Lock,
  Siren,
  KeyRound,
  FileCheck2,
  BookOpen,
  ShieldCheck,
  BadgeAlert,
  Scale,
  Shield,
  Coffee,
  Ticket,
  Wrench,
  PlaneLanding,
  Compass,
  Megaphone,
  Crown,
  PlaneTakeoff,
  Wind,
  ClipboardCheck,
  Globe,
  Gem,
  Luggage,
  MapPin,
  PenTool,
  Heart,
  Users,
  MessageCircle,
  GraduationCap,
  Ear,
  Terminal,
  Lightbulb,
  Award,
  Flag,
  Puzzle,
  PartyPopper,
  ScrollText,
  Rocket,
  CheckSquare,
  Eye,
  Star,
} from 'lucide-react';

const ICON_MAP = {
  calendarCheck: CalendarCheck,
  shieldPlus: ShieldPlus,
  handshake: Handshake,
  target: Target,
  clock: Clock,
  gauge: Gauge,
  lifeBuoy: LifeBuoy,
  checkCircle: CheckCircle2,
  alarmClock: AlarmClock,
  moon: Moon,
  sun: Sun,
  sparkles: Sparkles,
  heartHandshake: HeartHandshake,
  lock: Lock,
  siren: Siren,
  keyRound: KeyRound,
  fileShield: FileCheck2,
  bookOpen: BookOpen,
  shieldCheck: ShieldCheck,
  badgeAlert: BadgeAlert,
  scale: Scale,
  shield: Shield,
  coffee: Coffee,
  ticket: Ticket,
  wrench: Wrench,
  planeLanding: PlaneLanding,
  compass: Compass,
  megaphone: Megaphone,
  crown: Crown,
  planeTakeoff: PlaneTakeoff,
  wind: Wind,
  clipboardCheck: ClipboardCheck,
  globe: Globe,
  gem: Gem,
  luggage: Luggage,
  mapPin: MapPin,
  penTool: PenTool,
  heart: Heart,
  users: Users,
  messageCircle: MessageCircle,
  graduationCap: GraduationCap,
  ear: Ear,
  terminal: Terminal,
  lightbulb: Lightbulb,
  award: Award,
  flag: Flag,
  puzzle: Puzzle,
  partyPopper: PartyPopper,
  scrollText: ScrollText,
  rocket: Rocket,
  checkSquare: CheckSquare,
  eye: Eye,
  star: Star,
};

/**
 * Hexagonal crest Honor Badge logo matching the rounded-hex shield aesthetic.
 */
export default function HonorBadgeIcon({ badge, size = 40, muted = false, title }) {
  const fill = muted ? '#eef0f3' : (badge?.bgColor || '#e0e7ff');
  const outerStroke = muted ? '#e2e5ea' : (badge?.strokeColor || '#4f46e5');
  const iconColor = muted ? '#b4bac3' : (badge?.iconColor || badge?.strokeColor || '#4338ca');
  const iconKey = badge?.icon || 'award';
  const IconComp = ICON_MAP[iconKey] || Award;
  const iconSize = Math.max(11, Math.round(size * 0.44));

  return (
    <span
      title={title || badge?.name || 'Honor Badge'}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ display: 'block', width: '100%', height: '100%' }}
      >
        {/* Outer soft hexagon bevel */}
        <path
          d="M50 4.5 C53.2 4.5 56.2 5.4 58.8 7 L86.5 23 C91.2 25.7 94 30.6 94 36 L94 64 C94 69.4 91.2 74.3 86.5 77 L58.8 93 C56.2 94.6 53.2 95.5 50 95.5 C46.8 95.5 43.8 94.6 41.2 93 L13.5 77 C8.8 74.3 6 69.4 6 64 L6 36 C6 30.6 8.8 25.7 13.5 23 L41.2 7 C43.8 5.4 46.8 4.5 50 4.5 Z"
          fill={fill}
          stroke={outerStroke}
          strokeWidth="6"
          strokeLinejoin="round"
        />
        {/* Subtle inner shine split like vector crest badges */}
        <path
          d="M50 11 L85 31 L85 69 L50 89 Z"
          fill={muted ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.22)'}
        />
      </svg>

      {/* Centered Emblem */}
      <span
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        {iconKey === 'poppy' ? (
          <svg
            width={iconSize + 4}
            height={iconSize + 4}
            viewBox="0 0 40 40"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M13 11 L19 14 L15 21 Z" fill={muted ? '#9ca3af' : '#15803d'} />
            <circle cx="20" cy="14" r="7.2" fill={muted ? '#b4bac3' : '#b91c1c'} stroke={muted ? '#e2e5ea' : '#fff'} strokeWidth="1.2" />
            <circle cx="14.5" cy="22" r="7.2" fill={muted ? '#a8afb9' : '#dc2626'} stroke={muted ? '#e2e5ea' : '#fff'} strokeWidth="1.2" />
            <circle cx="25.5" cy="22" r="7.2" fill={muted ? '#a8afb9' : '#dc2626'} stroke={muted ? '#e2e5ea' : '#fff'} strokeWidth="1.2" />
            <circle cx="20" cy="25" r="6.8" fill={muted ? '#b4bac3' : '#991b1b'} stroke={muted ? '#e2e5ea' : '#fff'} strokeWidth="1.2" />
            <circle cx="20" cy="20" r="4" fill={muted ? '#6b7280' : '#1e293b'} />
          </svg>
        ) : (
          <IconComp size={iconSize} color={iconColor} strokeWidth={2.25} />
        )}
      </span>
    </span>
  );
}
