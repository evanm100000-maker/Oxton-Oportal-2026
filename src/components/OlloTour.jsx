import { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, X, CheckCircle2, Sparkles } from 'lucide-react';
import OlloAvatar from './OlloAvatar';

const BASE_TOUR_STEPS = [
  {
    id: 'welcome',
    category: 'Overview',
    targetId: 'tour-hero',
    mood: 'excited',
    title: 'Welcome to Oxton Oportal!',
    description:
      "I'm Ollo, your Luma Airways & Oportal guide. Since this is your first sign-in after being approved as staff, let me walk you through every key area of the portal.",
    points: [
      'Home KPI strip shows your Upcoming Flights, Sanctions, Unread Messages, and New Notices.',
      'Medals earned from performance or recognition appear right on your hero banner.',
      'You can replay this tour anytime from Settings or the Ask Ollo window.',
    ],
  },
  {
    id: 'ask-ollo',
    category: 'Top Navigation',
    targetId: 'tour-ollo-btn',
    mood: 'happy',
    title: 'Ask Ollo Anytime',
    description:
      'Need quick answers while working? Click Ask Ollo right at the top of your screen whenever you need help with Luma Airways or Oxton Oportal.',
    points: [
      'Check when the next flight starts, its host, airport, and your current response.',
      'Ask step-by-step how to appeal a sanction like a C4B detention or check your points.',
      'Check live local, UTC, UK, or US Eastern times without leaving the portal.',
    ],
  },
  {
    id: 'quota',
    category: 'Progress Tracker',
    targetId: 'tour-quota',
    mood: 'talking',
    title: 'Flight Quota Progress',
    description:
      'Every active quota period requires 3 completed flights. This bar stays pinned in your top bar so you always know where you stand.',
    points: [
      'Credits automatically when marked Present or Late on a submitted Flight Register.',
      'Approved Flight Logs also count toward your 3-flight target.',
      'Click the bar anytime to jump straight into Allocation Requests.',
    ],
  },
  {
    id: 'allocation',
    category: 'Flight Operations',
    targetId: 'tour-card-allocation',
    mood: 'talking',
    title: 'Allocation Requests',
    description:
      'Your main hub for upcoming and previous Luma Airways flights. Every flight shows times automatically converted to your local timezone.',
    points: [
      'Respond Attending, Not Yet Decided, or Absent (providing an absence reason).',
      'Launch the Roblox server link directly and see who else is allocated in Crew Allocation.',
      'Join live Flight Voice Calls when a flight briefing or operation call is active.',
    ],
  },
  {
    id: 'calendar',
    category: 'Planning',
    targetId: 'tour-card-calendar',
    mood: 'happy',
    title: 'Calendar, Events & Meetings',
    description:
      'See the full month or year overview of all Luma Airways activity in one place and click any day to inspect what is scheduled.',
    points: [
      'Color-coded dots highlight Flights (blue), Special Events (green), and Meetings (purple).',
      'Striped red dates indicate Unavailable blackout dates set by management.',
      'Use Upcoming Events & Upcoming Meetings cards for full briefing details.',
    ],
  },
  {
    id: 'infractions',
    category: 'Discipline & Appeals',
    targetId: 'tour-card-infractions',
    mood: 'idle',
    title: 'My Consequences & Appeals',
    description:
      'Review your complete disciplinary record, point breakdown (out of 35), and any scheduled sanctions.',
    points: [
      'View C1–C3 warnings, C4A (20m) & C4B (40m) detentions, C5 suspensions, and C6 courses.',
      'Submit an Appeal directly on any eligible consequence card with your explanation.',
      'Track live appeal status badges (Pending, In Review, Escalated, Declined) and admin replies.',
    ],
  },
  {
    id: 'tasks',
    category: 'Work & Growth',
    targetId: 'tour-card-tasks',
    mood: 'talking',
    title: 'Tasks, Homework & Performance',
    description:
      'Keep track of responsibilities assigned by admins alongside your personal flight stats and weekly standings.',
    points: [
      'Complete Tasks & Assignments and Google Classroom Homework modules on time.',
      'Monitor your flight history, attendance percentages, and points in My Performance.',
      'Compete on the weekly points Leaderboard for Staff of the Week honors.',
    ],
  },
  {
    id: 'chat',
    category: 'Team & Chat',
    targetId: 'tour-card-staffChat',
    mood: 'happy',
    title: 'Messages, Voice Calls & Notices',
    description:
      'Coordinate with fellow staff in real time and stay informed on every management update.',
    points: [
      'Chat in #staff-chat, #security, Global, or create private Group Chats with reactions & images.',
      'Start 1-on-1 or group voice calls from Messages or the phone icon in the navbar.',
      'Check Announcements for important operational updates and All Staff for online status.',
    ],
  },
  {
    id: 'loa',
    category: 'Support & Time Off',
    targetId: 'tour-card-loa',
    mood: 'talking',
    title: 'Leave of Absence & Support Tickets',
    description:
      'Take approved breaks when you are away or open private threads with management whenever you need assistance.',
    points: [
      'Submit a Leave of Absence (LOA) with start/end dates before missing flights or quotas.',
      'Open a private Support Ticket to contact admins, report a staff issue, or follow up on sanctions.',
      'Track replies and ticket status changes directly inside each request.',
    ],
  },
  {
    id: 'policies',
    category: 'Rules & Manuals',
    targetId: 'tour-card-policies',
    mood: 'excited',
    title: 'Policies, Documents & Reports',
    description:
      'Everything you need to stay compliant with Luma Airways standards and keep operations safe.',
    points: [
      'Open Luma Airways Policies anytime for conduct, uniform, and confidentiality rules.',
      'Browse Documents for operational guides and protocols published by leadership.',
      'Use Reports to submit rule-breaking player reports — you are ready to get started!',
    ],
  },
];

export default function OlloTour({ isOpen, firstName = 'Staff', onComplete }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState(null);
  const [placeCardTop, setPlaceCardTop] = useState(false);

  const step = BASE_TOUR_STEPS[stepIndex] || BASE_TOUR_STEPS[0];
  const targetId = step?.targetId;

  const updateSpotlight = useCallback(() => {
    if (!isOpen || !targetId) {
      setSpotlightRect(null);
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
      width: Math.min(window.innerWidth - 16, rect.width + pad * 2),
      height: rect.height + pad * 2,
    };
    setSpotlightRect(nextRect);

    // Put the Ollo card at the top if the spotlighted element is in the lower half of the viewport
    const targetCenterY = nextRect.top + nextRect.height / 2;
    setPlaceCardTop(targetCenterY > window.innerHeight * 0.56);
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

  const handleCloseTour = () => {
    setStepIndex(0);
    onComplete?.();
  };

  if (!isOpen) return null;

  const isLast = stepIndex >= BASE_TOUR_STEPS.length - 1;
  const isFirst = stepIndex === 0;

  const titleText =
    stepIndex === 0 && firstName
      ? `Welcome to Oxton Oportal, ${firstName}!`
      : step.title;

  // Compute dynamic pointing coordinates from the Ollo card towards the highlighted page element
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  let pointerLine = null;
  let avatarTiltDeg = 0;

  if (spotlightRect) {
    const targetX = spotlightRect.left + spotlightRect.width / 2;
    const targetY = placeCardTop
      ? spotlightRect.top
      : spotlightRect.top + spotlightRect.height;

    const cardOriginX = Math.max(80, Math.min(vw - 80, vw / 2 - 195));
    const cardOriginY = placeCardTop ? 255 : vh - 255;

    const dx = targetX - cardOriginX;
    const dy = targetY - cardOriginY;
    avatarTiltDeg = Math.max(-12, Math.min(12, Math.round(dx / 45)));

    const ctrlX = cardOriginX + dx * 0.25;
    const ctrlY = cardOriginY + dy * 0.65;

    pointerLine = {
      x1: cardOriginX,
      y1: cardOriginY,
      cx: ctrlX,
      cy: ctrlY,
      x2: targetX,
      y2: targetY,
    };
  }

  return createPortal(
    <AnimatePresence>
      <div className="ollo-tour-root" role="dialog" aria-modal="true" aria-label="Oxton Oportal Guided Tour">
        {/* Backdrop */}
        <div
          className="ollo-tour-backdrop"
          style={{
            background: spotlightRect ? 'transparent' : 'rgba(2, 6, 23, 0.72)',
            backdropFilter: spotlightRect ? 'none' : 'blur(12px)',
            WebkitBackdropFilter: spotlightRect ? 'none' : 'blur(12px)',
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
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="ollo-tour-spotlight"
          />
        )}

        {/* Luminous SVG Pointing Beam from Expanded Ollo to Highlighted Page */}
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
              animate={{ pathLength: 1, opacity: 0.9 }}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
              d={`M ${pointerLine.x1} ${pointerLine.y1} Q ${pointerLine.cx} ${pointerLine.cy} ${pointerLine.x2} ${pointerLine.y2}`}
              stroke="url(#ollo-beam-grad)"
              strokeWidth="2.8"
              strokeDasharray="7 6"
              strokeLinecap="round"
              fill="none"
              markerEnd="url(#ollo-beam-arrow)"
            />
          </svg>
        )}

        {/* Ollo Guide Card Wrapper */}
        <div className={`ollo-tour-card-wrap ${placeCardTop ? 'is-top' : 'is-bottom'}`}>
          <motion.div
            key={`card-${step.id}`}
            initial={{ opacity: 0, y: placeCardTop ? -16 : 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: placeCardTop ? -12 : 12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel-glow ollo-tour-card"
          >
            <div className="ollo-tour-card-body">
              {/* Expanded Animated Ollo Avatar popping cleanly above/beside the card */}
              <motion.div
                key={`ollo-pop-${step.id}`}
                initial={{ scale: 0.72, y: 8 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                className="ollo-tour-avatar-stage"
              >
                <OlloAvatar size={104} mood={step.mood} tiltDeg={avatarTiltDeg} />
                <span className="ollo-pointing-pill">
                  <Sparkles size={10} />
                  Looking here
                </span>
              </motion.div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span className="ollo-scope-badge">
                      Step {stepIndex + 1} of {BASE_TOUR_STEPS.length}
                    </span>
                    <span className="ollo-tour-category-tag">{step.category}</span>
                  </div>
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

                <h3 style={{ margin: '8px 0 6px 0', fontSize: '1.18rem', fontWeight: 800, color: 'var(--color-text-main)' }}>
                  {titleText}
                </h3>
                <p style={{ margin: '0 0 10px 0', fontSize: '0.88rem', lineHeight: 1.5, color: 'var(--color-text-muted)' }}>
                  {step.description}
                </p>

                {Array.isArray(step.points) && step.points.length > 0 && (
                  <ul className="ollo-tour-points">
                    {step.points.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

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
                      width: idx === stepIndex ? '20px' : '7px',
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
      </div>
    </AnimatePresence>,
    document.body
  );
}
