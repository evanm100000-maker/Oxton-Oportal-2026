import { useEffect, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, X, CheckCircle2, Volume2, VolumeX, RotateCw, Navigation } from 'lucide-react';
import OlloAvatar from './OlloAvatar';
import { speakOlloText, stopOlloSpeech, isSpeechSupported } from '../utils/olloSpeech';

const BASE_TOUR_STEPS = [
  {
    id: 'intro',
    category: 'Meet Ollo',
    targetId: null,
    mood: 'excited',
    title: "Hi! I'm Ollo!",
    description:
      "I'm your Oxton Oportal & Luma Airways assistant. Since you've been approved as staff, let me fly around the portal and show you where everything is!",
    voiceLine: (name) =>
      `Hi! I'm Ollo! Welcome to Oxton Oportal, ${name}. Let me fly around and show you where everything is!`,
    points: [
      'Watch me point out each key page right on your screen.',
      'My voice is on for this tour — use the Mute button anytime if you prefer quiet mode.',
      'Press Start Tour when you are ready to explore!',
    ],
  },
  {
    id: 'welcome',
    category: 'Overview',
    targetId: 'tour-hero',
    mood: 'happy',
    title: 'Your Staff Dashboard',
    description:
      'This is your home base. Your live KPI strip tracks Upcoming Flights, Upcoming Sanctions, Unread Messages, and New Notices at a glance.',
    voiceLine: () =>
      'Here is your Staff Dashboard! Your home cards keep upcoming flights, sanctions, unread messages, and notices right in view.',
    points: [
      'Medals earned from performance or recognition appear right on your hero banner.',
      'You can replay this guided tour anytime from Settings or the Ask Ollo window.',
    ],
  },
  {
    id: 'ask-ollo',
    category: 'Top Navigation',
    targetId: 'tour-ollo-btn',
    mood: 'happy',
    title: 'Ask Ollo Anytime',
    description:
      'Ask me anytime about anything you need help with! Whenever you have a question about Oxton Oportal or Luma Airways, aren’t sure which page you need, or want a quick hand while working, just click Ask Ollo at the top of your screen and I’ll guide you right through it.',
    voiceLine: () =>
      'Up here at the top is Ask Ollo! Ask me anytime about anything you need help with. Whenever you have a question about Oxton Oportal or Luma Airways, or need a quick hand finding the right page while you work, just click Ask Ollo and I will jump right in to guide you!',
    points: [
      'Open Ask Ollo from the top navigation bar at any time while working.',
      'Get quick answers, helpful portal shortcuts, and live spoken replies whenever you need a hand.',
    ],
  },
  {
    id: 'quota',
    category: 'Progress Tracker',
    targetId: 'tour-quota',
    mood: 'talking',
    title: 'Flight Quota Progress',
    description:
      'Every active quota period requires 3 completed flights. This progress bar stays pinned in your top bar so you always know where you stand.',
    voiceLine: () =>
      'Here is your Flight Quota tracker! You need 3 completed flights per period, and approved logs count automatically.',
    points: [
      'Credits automatically when marked Present or Late on a submitted Flight Register.',
      'Click the quota strip anytime to jump straight into Allocation Requests.',
    ],
  },
  {
    id: 'allocation',
    category: 'Flight Operations',
    targetId: 'tour-card-allocation',
    mood: 'excited',
    title: 'Allocation Requests',
    description:
      'Your main hub for upcoming and previous Luma Airways flights, with times automatically converted to your local timezone.',
    voiceLine: () =>
      'Here is where you can allocate for flights! Browse scheduled Luma Airways flights, open the Roblox link, and let leadership know if you are attending.',
    points: [
      'Respond Attending, Not Yet Decided, or Absent (with a brief reason).',
      'Launch the Roblox server link directly and see fellow crew in Crew Allocation.',
    ],
  },
  {
    id: 'calendar',
    category: 'Planning',
    targetId: 'tour-card-calendar',
    mood: 'happy',
    title: 'Calendar, Events & Meetings',
    description:
      'View the full month or year overview of all Luma Airways activity in one place and click any date to inspect what is scheduled.',
    voiceLine: () =>
      'Over here is Calendar, Events, and Meetings, where you can check color-coded flight dates, special events, and blackout dates.',
    points: [
      'Color dots highlight Flights (blue), Special Events (green), and Meetings (purple).',
      'Striped red days show Unavailable blackout dates set by management.',
    ],
  },
  {
    id: 'infractions',
    category: 'Discipline & Appeals',
    targetId: 'tour-card-infractions',
    mood: 'idle',
    title: 'My Consequences & Appeals',
    description:
      'Review your complete disciplinary record, point breakdown (out of 35), and submit appeals if you believe a sanction should be reviewed.',
    voiceLine: () =>
      'Here is My Consequences and Appeals! Check any active points or detentions, and submit an appeal straight from a consequence card.',
    points: [
      'View C1–C3 warnings, C4A (20m) & C4B (40m) detentions, C5 suspensions, and C6 courses.',
      'Track live appeal status badges and admin replies right on each card.',
    ],
  },
  {
    id: 'tasks',
    category: 'Work & Growth',
    targetId: 'tour-card-tasks',
    mood: 'talking',
    title: 'Tasks, Homework & Performance',
    description:
      'Keep track of responsibilities assigned by admins alongside your personal flight stats and weekly Leaderboard standings.',
    voiceLine: () =>
      'Here are Tasks, Homework, and My Performance! Stay on top of assignments and climb the weekly Staff Leaderboard.',
    points: [
      'Complete Tasks & Assignments and Homework modules on time.',
      'Monitor your attendance rate and compete for Staff of the Week honors.',
    ],
  },
  {
    id: 'chat',
    category: 'Team & Chat',
    targetId: 'tour-card-staffChat',
    mood: 'happy',
    title: 'Messages, Voice Calls & Notices',
    description:
      'Coordinate with fellow staff in real time, jump into voice calls, and stay informed on management updates.',
    voiceLine: () =>
      'Here is Team Chat and Notices! Message channels or group chats, start voice calls, and read official Announcements.',
    points: [
      'Chat in #staff-chat, #security, Global, or private Group Chats with reactions & images.',
      'Start 1-on-1 or group voice calls directly from Messages or the top navbar.',
    ],
  },
  {
    id: 'loa',
    category: 'Support & Time Off',
    targetId: 'tour-card-loa',
    mood: 'talking',
    title: 'Leave of Absence & Support Tickets',
    description:
      'Request approved time off before missing flights or open private Support Tickets whenever you need help from administration.',
    voiceLine: () =>
      'Here is where you request a Leave of Absence or open a private Support Ticket with administration.',
    points: [
      'Submit an LOA with start and end dates before missing flights or quota periods.',
      'Open private Support Tickets for staff issues, questions, or follow-ups.',
    ],
  },
  {
    id: 'policies',
    category: 'Rules & Manuals',
    targetId: 'tour-card-policies',
    mood: 'excited',
    title: 'Policies, Documents & Reports',
    description:
      'Access official Luma Airways rulebooks, operational documents, and player reporting tools — you are all set to get started!',
    voiceLine: () =>
      'And finally, here are Policies, Documents, and Reports! Read Luma Airways rules, grab guides, or report issues. Welcome aboard!',
    points: [
      'Open Luma Airways Policies anytime for conduct, uniform, and confidentiality standards.',
      'Browse Documents for handbooks and use Reports for player rule-breaking.',
    ],
  },
];

const ROAMER_SIZE = 112;

function computeRoamerPosition(spotlightRect, placeCardTop, vw, vh) {
  if (!spotlightRect) {
    return {
      x: Math.round(vw / 2 - ROAMER_SIZE / 2),
      y: Math.round(vh / 2 - ROAMER_SIZE / 2),
    };
  }

  const margin = 14;
  const gap = 18;
  const cardSafeTop = placeCardTop ? Math.min(250, vh * 0.4) : margin;
  const cardSafeBottom = placeCardTop ? vh - margin : Math.max(vh - 255, vh * 0.6);

  const targetMidX = spotlightRect.left + spotlightRect.width / 2;
  const targetMidY = spotlightRect.top + spotlightRect.height / 2;

  const clampX = (x) => Math.max(margin, Math.min(vw - ROAMER_SIZE - margin, Math.round(x)));
  const clampY = (y) => Math.max(cardSafeTop, Math.min(cardSafeBottom - ROAMER_SIZE, Math.round(y)));

  // Prefer sitting cleanly beside the spotlighted element (right or left), or above/below on narrow screens
  const canFitRight = spotlightRect.left + spotlightRect.width + gap + ROAMER_SIZE + margin <= vw;
  const canFitLeft = spotlightRect.left - gap - ROAMER_SIZE >= margin;
  const canFitAbove = spotlightRect.top - gap - ROAMER_SIZE >= cardSafeTop;
  const canFitBelow = spotlightRect.top + spotlightRect.height + gap + ROAMER_SIZE <= cardSafeBottom;

  if (canFitLeft && targetMidX > vw * 0.45) {
    return {
      x: clampX(spotlightRect.left - ROAMER_SIZE - gap),
      y: clampY(targetMidY - ROAMER_SIZE / 2),
    };
  }
  if (canFitRight) {
    return {
      x: clampX(spotlightRect.left + spotlightRect.width + gap),
      y: clampY(targetMidY - ROAMER_SIZE / 2),
    };
  }
  if (canFitLeft) {
    return {
      x: clampX(spotlightRect.left - ROAMER_SIZE - gap),
      y: clampY(targetMidY - ROAMER_SIZE / 2),
    };
  }
  if (canFitAbove) {
    return {
      x: clampX(targetMidX - ROAMER_SIZE / 2),
      y: Math.max(margin, Math.round(spotlightRect.top - ROAMER_SIZE - 10)),
    };
  }
  if (canFitBelow) {
    return {
      x: clampX(targetMidX - ROAMER_SIZE / 2),
      y: Math.min(vh - ROAMER_SIZE - margin, Math.round(spotlightRect.top + spotlightRect.height + 10)),
    };
  }

  // Mobile fallback: dock neatly near top/bottom opposite the tour card near the spotlight X
  return {
    x: clampX(spotlightRect.left + spotlightRect.width - ROAMER_SIZE),
    y: clampY(targetMidY - ROAMER_SIZE / 2),
  };
}

export default function OlloTour({ isOpen, firstName = 'Staff', onComplete }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState(null);
  const [placeCardTop, setPlaceCardTop] = useState(false);
  const [viewport, setViewport] = useState({ vw: 1200, vh: 800 });
  const [isMuted, setIsMuted] = useState(false); // Voice ON by default for the tour demo
  const [isSpeaking, setIsSpeaking] = useState(false);
  const cancelSpeechRef = useRef(null);

  const step = BASE_TOUR_STEPS[stepIndex] || BASE_TOUR_STEPS[0];
  const targetId = step?.targetId;

  const speakCurrentStep = useCallback(
    (targetStep, muted) => {
      if (cancelSpeechRef.current) {
        cancelSpeechRef.current();
        cancelSpeechRef.current = null;
      }
      if (muted || !targetStep) {
        stopOlloSpeech();
        return;
      }
      const line = typeof targetStep.voiceLine === 'function'
        ? targetStep.voiceLine(firstName || 'there')
        : targetStep.description;

      cancelSpeechRef.current = speakOlloText(line, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [firstName]
  );

  const updateSpotlight = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ vw, vh });

    if (!isOpen || !targetId) {
      setSpotlightRect(null);
      setPlaceCardTop(false);
      return;
    }
    const el = document.querySelector(`[data-tour-id="${targetId}"]`);
    if (!el) {
      setSpotlightRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setSpotlightRect(null);
      return;
    }
    const pad = 8;
    const nextRect = {
      top: Math.max(8, rect.top - pad),
      left: Math.max(8, rect.left - pad),
      width: Math.min(vw - 16, rect.width + pad * 2),
      height: rect.height + pad * 2,
    };
    setSpotlightRect(nextRect);

    const targetCenterY = nextRect.top + nextRect.height / 2;
    setPlaceCardTop(targetCenterY > vh * 0.56);
  }, [isOpen, targetId]);

  useEffect(() => {
    if (!isOpen) return;
    const el = targetId ? document.querySelector(`[data-tour-id="${targetId}"]`) : null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    const raf = requestAnimationFrame(updateSpotlight);
    const t1 = setTimeout(updateSpotlight, 160);
    const t2 = setTimeout(updateSpotlight, 420);
    window.addEventListener('resize', updateSpotlight);
    window.addEventListener('scroll', updateSpotlight, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', updateSpotlight);
      window.removeEventListener('scroll', updateSpotlight);
    };
  }, [isOpen, stepIndex, targetId, updateSpotlight]);

  // Speak automatically on each step while tour is open and unmuted
  useEffect(() => {
    if (!isOpen || isMuted) {
      stopOlloSpeech();
      const t = setTimeout(() => setIsSpeaking(false), 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      speakCurrentStep(step, false);
    }, 180);
    return () => {
      clearTimeout(t);
      if (cancelSpeechRef.current) {
        cancelSpeechRef.current();
        cancelSpeechRef.current = null;
      }
      stopOlloSpeech();
    };
  }, [isOpen, isMuted, step, speakCurrentStep]);

  const handleToggleMute = () => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      if (nextMuted) {
        if (cancelSpeechRef.current) {
          cancelSpeechRef.current();
          cancelSpeechRef.current = null;
        }
        stopOlloSpeech();
        setIsSpeaking(false);
      } else {
        speakCurrentStep(step, false);
      }
      return nextMuted;
    });
  };

  const handleReplayVoice = () => {
    if (isMuted) {
      setIsMuted(false);
    }
    speakCurrentStep(step, false);
  };

  const handleCloseTour = () => {
    if (cancelSpeechRef.current) {
      cancelSpeechRef.current();
      cancelSpeechRef.current = null;
    }
    stopOlloSpeech();
    setIsSpeaking(false);
    setStepIndex(0);
    setIsMuted(false);
    onComplete?.();
  };

  if (!isOpen) return null;

  const isIntro = step.id === 'intro';
  const isLast = stepIndex >= BASE_TOUR_STEPS.length - 1;
  const isFirst = stepIndex === 0;
  const speechAvailable = isSpeechSupported();

  const { vw, vh } = viewport;
  const roamerPos = computeRoamerPosition(spotlightRect, placeCardTop, vw, vh);

  // Compute pointing angle & guide beam from Ollo's floating position right to the spotlighted card
  let pointAngle = 0;
  let pointerLine = null;
  if (!isIntro && spotlightRect) {
    const olloCenterX = roamerPos.x + ROAMER_SIZE / 2;
    const olloCenterY = roamerPos.y + ROAMER_SIZE / 2;
    const targetCenterX = spotlightRect.left + spotlightRect.width / 2;
    const targetCenterY = spotlightRect.top + spotlightRect.height / 2;

    const dx = targetCenterX - olloCenterX;
    const dy = targetCenterY - olloCenterY;
    pointAngle = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);

    // Closest point on spotlight edge along vector from Ollo center
    const rad = Math.atan2(dy, dx);
    const handTipX = olloCenterX + Math.cos(rad) * (ROAMER_SIZE * 0.56);
    const handTipY = olloCenterY + Math.sin(rad) * (ROAMER_SIZE * 0.56);

    const endX = Math.max(
      spotlightRect.left + 8,
      Math.min(spotlightRect.left + spotlightRect.width - 8, targetCenterX - Math.cos(rad) * Math.min(spotlightRect.width * 0.42, 60))
    );
    const endY = Math.max(
      spotlightRect.top + 8,
      Math.min(spotlightRect.top + spotlightRect.height - 8, targetCenterY - Math.sin(rad) * Math.min(spotlightRect.height * 0.42, 50))
    );

    pointerLine = {
      x1: handTipX,
      y1: handTipY,
      cx: (handTipX + endX) / 2,
      cy: Math.min(handTipY, endY) - 18,
      x2: endX,
      y2: endY,
    };
  }

  const activeMood = isSpeaking ? 'talking' : step.mood;

  return createPortal(
    <AnimatePresence>
      <div className="ollo-tour-root" role="dialog" aria-modal="true" aria-label="Oxton Oportal Guided Tour">
        {/* Backdrop */}
        <div
          className="ollo-tour-backdrop"
          style={{
            background: spotlightRect ? 'transparent' : 'rgba(2, 6, 23, 0.78)',
            backdropFilter: spotlightRect ? 'none' : 'blur(14px)',
            WebkitBackdropFilter: spotlightRect ? 'none' : 'blur(14px)',
          }}
        />

        {/* Illuminated Spotlight Frame */}
        {spotlightRect && (
          <motion.div
            key={`spot-${step.id}`}
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              top: spotlightRect.top,
              left: spotlightRect.left,
              width: spotlightRect.width,
              height: spotlightRect.height,
            }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="ollo-tour-spotlight"
          />
        )}

        {/* Dashed Pointing Beam from Ollo's Pointing Hand to Target */}
        {pointerLine && (
          <svg
            className="ollo-tour-pointer-svg"
            viewBox={`0 0 ${vw} ${vh}`}
            width={vw}
            height={vh}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ollo-beam-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#818cf8" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.95" />
              </linearGradient>
              <marker
                id="ollo-beam-arrow"
                markerWidth="10"
                markerHeight="10"
                refX="6"
                refY="5"
                orient="auto"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#38bdf8" />
              </marker>
            </defs>
            <motion.path
              key={`beam-${step.id}`}
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.92 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              d={`M ${pointerLine.x1} ${pointerLine.y1} Q ${pointerLine.cx} ${pointerLine.cy} ${pointerLine.x2} ${pointerLine.y2}`}
              stroke="url(#ollo-beam-grad)"
              strokeWidth="2.6"
              strokeDasharray="6 6"
              strokeLinecap="round"
              fill="none"
              markerEnd="url(#ollo-beam-arrow)"
            />
          </svg>
        )}

        {/* Center Intro Stage (Step 0: "Hi! I'm Ollo!" centered on screen) */}
        {isIntro ? (
          <div className="ollo-tour-center-wrap">
            <motion.div
              key="ollo-intro-center-card"
              initial={{ opacity: 0, scale: 0.9, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="glass-panel-glow ollo-tour-center-card"
            >
              {/* Top Controls inside Intro Card */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: '8px' }}>
                <span className="ollo-scope-badge">
                  Step 1 of {BASE_TOUR_STEPS.length} &bull; {step.category}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {speechAvailable && (
                    <>
                      <button
                        type="button"
                        onClick={handleReplayVoice}
                        className="btn-secondary ollo-icon-btn"
                        style={{ width: '30px', height: '30px' }}
                        title="Replay voice"
                      >
                        <RotateCw size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        className={`btn-secondary ollo-voice-pill ${isMuted ? 'is-muted' : 'is-on'}`}
                        title={isMuted ? 'Unmute Ollo voice' : 'Mute Ollo voice'}
                      >
                        {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                        <span>{isMuted ? 'Muted' : isSpeaking ? 'Speaking' : 'Voice On'}</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleCloseTour}
                    className="btn-secondary ollo-icon-btn"
                    style={{ width: '30px', height: '30px' }}
                    title="Skip tour"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Centered Waving Ollo Hero */}
              <motion.div
                initial={{ scale: 0.72, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                className="ollo-intro-avatar-ring"
              >
                <OlloAvatar size={138} mood={activeMood} gesture="wave" />
              </motion.div>

              <div style={{ textAlign: 'center', maxWidth: '460px' }}>
                <h2 style={{ margin: '0 0 8px 0', fontSize: '1.65rem', fontWeight: 800, color: 'var(--color-text-main)' }}>
                  Hi! I&apos;m Ollo!
                </h2>
                <p style={{ margin: '0 0 12px 0', fontSize: '0.94rem', lineHeight: 1.55, color: 'var(--color-text-muted)' }}>
                  Nice to meet you, <strong style={{ color: 'var(--color-text-main)' }}>{firstName}</strong>! {step.description}
                </p>
                <ul className="ollo-tour-points" style={{ textAlign: 'left', marginBottom: '16px' }}>
                  {step.points.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '12px', paddingTop: '12px', borderTop: '1px solid var(--color-border)' }}>
                <button
                  type="button"
                  onClick={handleCloseTour}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--color-text-muted)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: '6px 10px',
                  }}
                >
                  Skip Tour
                </button>
                <button
                  type="button"
                  onClick={() => setStepIndex(1)}
                  className="btn-primary"
                  style={{
                    padding: '10px 22px',
                    borderRadius: '11px',
                    fontSize: '0.92rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                  }}
                >
                  <Navigation size={15} />
                  Start Tour
                  <ChevronRight size={16} />
                </button>
              </div>
            </motion.div>
          </div>
        ) : (
          <>
            {/* Free-Moving Ollo Flying Around the Screen & Pointing with His Hand */}
            <motion.div
              className="ollo-floating-roamer"
              initial={{
                left: Math.round(vw / 2 - ROAMER_SIZE / 2),
                top: Math.round(vh / 2 - ROAMER_SIZE / 2),
                scale: 0.85,
                opacity: 0,
              }}
              animate={{
                left: roamerPos.x,
                top: roamerPos.y,
                scale: 1,
                opacity: 1,
              }}
              transition={{ type: 'spring', stiffness: 165, damping: 20 }}
              style={{ width: ROAMER_SIZE, height: ROAMER_SIZE }}
              aria-hidden="true"
            >
              <div className="ollo-roamer-halo" />
              <OlloAvatar
                size={ROAMER_SIZE}
                mood={activeMood}
                gesture="point"
                pointAngle={pointAngle}
              />
              <span className="ollo-roamer-speech-tag">
                {isSpeaking ? 'Speaking...' : 'Pointing here'}
              </span>
            </motion.div>

            {/* Compact Tour Explanation Card (Bottom or Top depending on highlighted element) */}
            <div className={`ollo-tour-card-wrap ${placeCardTop ? 'is-top' : 'is-bottom'}`}>
              <motion.div
                key={`card-${step.id}`}
                initial={{ opacity: 0, y: placeCardTop ? -14 : 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: placeCardTop ? -10 : 10, scale: 0.97 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="glass-panel-glow ollo-tour-card"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span className="ollo-scope-badge">
                      Step {stepIndex + 1} of {BASE_TOUR_STEPS.length}
                    </span>
                    <span className="ollo-tour-category-tag">{step.category}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {speechAvailable && (
                      <>
                        <button
                          type="button"
                          onClick={handleReplayVoice}
                          className="btn-secondary ollo-icon-btn"
                          style={{ width: '28px', height: '28px' }}
                          title="Replay Ollo voice"
                        >
                          <RotateCw size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleMute}
                          className={`btn-secondary ollo-voice-pill ${isMuted ? 'is-muted' : 'is-on'}`}
                          title={isMuted ? 'Unmute Ollo voice' : 'Mute Ollo voice'}
                        >
                          {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                          <span>{isMuted ? 'Muted' : isSpeaking ? 'Speaking' : 'Voice On'}</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={handleCloseTour}
                      className="btn-secondary ollo-icon-btn"
                      style={{ width: '28px', height: '28px' }}
                      title="Skip tour"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>

                <h3 style={{ margin: '8px 0 5px 0', fontSize: '1.16rem', fontWeight: 800, color: 'var(--color-text-main)' }}>
                  {step.title}
                </h3>
                <p style={{ margin: '0 0 9px 0', fontSize: '0.88rem', lineHeight: 1.48, color: 'var(--color-text-muted)' }}>
                  {step.description}
                </p>

                {Array.isArray(step.points) && step.points.length > 0 && (
                  <ul className="ollo-tour-points">
                    {step.points.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                )}

                {/* Progress Dots + Navigation */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--color-border)', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    {BASE_TOUR_STEPS.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStepIndex(idx)}
                        aria-label={`Go to step ${idx + 1}: ${s.title}`}
                        style={{
                          width: idx === stepIndex ? '18px' : '7px',
                          height: '7px',
                          borderRadius: '999px',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          background: idx === stepIndex ? '#60a5fa' : idx < stepIndex ? '#4f46e5' : 'rgba(148, 163, 184, 0.35)',
                          transition: 'all 0.2s ease',
                        }}
                      />
                    ))}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
                    <button
                      type="button"
                      onClick={handleCloseTour}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--color-text-muted)',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: '6px 8px',
                      }}
                    >
                      Skip
                    </button>

                    {!isFirst && (
                      <button
                        type="button"
                        onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                        className="btn-secondary"
                        style={{
                          padding: '8px 12px',
                          borderRadius: '9px',
                          fontSize: '0.84rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <ChevronLeft size={15} />
                        Back
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (isLast) {
                          handleCloseTour();
                        } else {
                          setStepIndex((prev) => Math.min(BASE_TOUR_STEPS.length - 1, prev + 1));
                        }
                      }}
                      className="btn-primary"
                      style={{
                        padding: '8px 16px',
                        borderRadius: '9px',
                        fontSize: '0.86rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      {isLast ? (
                        <>
                          <CheckCircle2 size={15} />
                          Finish Tour
                        </>
                      ) : (
                        <>
                          Next
                          <ChevronRight size={15} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          </>
        )}
      </div>
    </AnimatePresence>,
    document.body
  );
}
