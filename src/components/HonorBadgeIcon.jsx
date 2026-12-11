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
  Camera,
  Bug,
  ShieldAlert,
  Flame,
  Fuel,
  Headphones,
  Radio,
  Radar,
  Briefcase,
  Navigation,
  Sliders,
  Mic,
  Video,
  Zap,
  Layers,
  Package,
  BadgeCheck,
  TrendingUp,
  RefreshCw,
  ScanLine,
  DoorOpen,
  Plane,
  Feather,
  Bell,
  Laptop,
  FileText,
  Timer,
  Sunrise,
  UserCheck,
  UserPlus,
  Trophy,
  Medal,
  Key,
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
  camera: Camera,
  bug: Bug,
  shieldAlert: ShieldAlert,
  flame: Flame,
  fuel: Fuel,
  headphones: Headphones,
  radio: Radio,
  radar: Radar,
  briefcase: Briefcase,
  navigation: Navigation,
  sliders: Sliders,
  mic: Mic,
  video: Video,
  zap: Zap,
  layers: Layers,
  packageBox: Package,
  badgeCheck: BadgeCheck,
  trendingUp: TrendingUp,
  refreshCw: RefreshCw,
  scanLine: ScanLine,
  doorOpen: DoorOpen,
  plane: Plane,
  feather: Feather,
  bell: Bell,
  laptop: Laptop,
  fileText: FileText,
  timer: Timer,
  sunrise: Sunrise,
  userCheck: UserCheck,
  userPlus: UserPlus,
  trophy: Trophy,
  medal: Medal,
  key: Key,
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
            width={Math.round(iconSize * 1.28)}
            height={Math.round(iconSize * 1.28)}
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* 4 overlapping felt-style red poppy petals matching reference photo */}
            {/* Top-left large petal */}
            <path
              d="M31 31 C22 28 11 29 10 21 C9 15 16 12 20 9 C25 6 33 5 35 12 C37 18 35 26 31 31 Z"
              fill={muted ? '#b4bac3' : '#ef2323'}
              stroke={muted ? '#d1d5db' : '#b91c1c'}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Bottom-left petal */}
            <path
              d="M31 32 C25 27 14 23 9 28 C5 33 7 43 14 48 C21 53 29 53 33 44 C35 39 34 34 31 32 Z"
              fill={muted ? '#a8afb9' : '#e11d1d'}
              stroke={muted ? '#d1d5db' : '#991b1b'}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Top-right petal */}
            <path
              d="M33 31 C36 22 33 11 40 9 C47 7 54 15 56 22 C58 29 56 35 46 35 C40 35 36 33 33 31 Z"
              fill={muted ? '#b4bac3' : '#ef2323'}
              stroke={muted ? '#d1d5db' : '#b91c1c'}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Bottom-right overlapping front petal */}
            <path
              d="M32 32 C39 30 49 30 52 38 C55 45 48 53 40 56 C33 58 27 56 27 46 C27 40 29 35 32 32 Z"
              fill={muted ? '#9ca3af' : '#f02929'}
              stroke={muted ? '#d1d5db' : '#991b1b'}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Soft petal crease accents radiating from black center */}
            <path
              d="M32 32 C26 24 22 18 20 13 M32 32 C23 36 16 39 12 40 M32 32 C40 25 46 21 50 20 M32 32 C38 39 42 45 44 49"
              stroke={muted ? 'rgba(107,114,128,0.28)' : 'rgba(127, 29, 29, 0.35)'}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            {/* Jet-black round center button */}
            <circle
              cx="32"
              cy="32"
              r="7.4"
              fill={muted ? '#6b7280' : '#111111'}
              stroke={muted ? '#e5e7eb' : '#27272a'}
              strokeWidth="1"
            />
          </svg>
        ) : (
          <IconComp size={iconSize} color={iconColor} strokeWidth={2.25} />
        )}
      </span>
    </span>
  );
}
