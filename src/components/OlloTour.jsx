import { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, X, CheckCircle2 } from 'lucide-react';
import OlloAvatar from './OlloAvatar';

const BASE_TOUR_STEPS = [
  {
    id: 'welcome',
    targetId: 'tour-hero',
    mood: 'excited',
    title: 'Welcome to Oxton Oportal!',
    description:
      "I'm Ollo, your Luma Airways & Oportal guide. Since this is your first sign-in after approval, let me give you a quick tour of the key pages you'll use every week.",
  },
  {
    id: 'ask-ollo',
    targetId: 'tour-ollo-btn',
    mood: 'happy',
    title: 'Ask Ollo Anytime',
    description:
      'Need quick help later? Click the Ask Ollo button at the top of the screen to check when the next flight is, how to appeal a sanction like a C4B, Luma policies, or the current time.',
  },
  {
    id: 'quota',
    targetId: 'tour-quota',
    mood: 'talking',
    title: 'Flight Quota Tracker',
    description:
      'Your weekly quota is 3 completed flights. This bar fills automatically as you are marked Present on flight registers or have flight logs approved.',
  },
  {
    id: 'allocation',
    targetId: 'tour-card-allocation',
    mood: 'talking',
    title: 'Allocation Requests',
    description:
      'Browse scheduled Luma Airways flights, open Roblox server links, and respond Attending, Not Yet Decided, or Absent (with a reason) before flights depart.',
  },
  {
    id: 'infractions',
    targetId: 'tour-card-infractions',
    mood: 'idle',
    title: 'My Consequences & Appeals',
    description:
      'View any warnings (C1–C3), scheduled detentions (C4A/C4B), suspensions (C5), or behavioral courses (C6). You can also submit appeals and track admin replies directly here.',
  },
  {
    id: 'chat',
    targetId: 'tour-card-staffChat',
    mood: 'happy',
    title: 'Messages & Group Calls',
    description:
      'Stay connected with the team across #staff-chat, #security, and private group chats — including live voice calls.',
  },
  {
    id: 'loa',
    targetId: 'tour-card-loa',
    mood: 'talking',
    title: 'Leave of Absence & Support Tickets',
    description:
      'Going away? Submit a Leave of Absence here so management knows in advance. Need private help? Open a Support Ticket from the dashboard.',
  },
  {
    id: 'policies',
    targetId: 'tour-card-policies',
    mood: 'excited',
    title: 'Luma Airways Policies & Docs',
    description:
      'Review official Luma Airways rules, uniform standards, and staff guidelines in Policies and Documents. You are all set — welcome to the crew!',
  },
];

export default function OlloTour({ isOpen, firstName = 'Staff', onComplete }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState(null);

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
    setSpotlightRect({
      top: Math.max(8, rect.top - pad),
      left: Math.max(8, rect.left - pad),
      width: Math.min(window.innerWidth - 16, rect.width + pad * 2),
      height: rect.height + pad * 2,
    });
  }, [isOpen, targetId]);

  useEffect(() => {
    if (!isOpen) return;
    const el = targetId ? document.querySelector(`[data-tour-id="${targetId}"]`) : null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    const raf = requestAnimationFrame(updateSpotlight);
    const t1 = setTimeout(updateSpotlight, 140);
    const t2 = setTimeout(updateSpotlight, 400);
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

  return createPortal(
    <AnimatePresence>
      <div className="ollo-tour-root" role="dialog" aria-modal="true" aria-label="Oxton Oportal Guided Tour">
        {/* Backdrop (absorbs clicks, uses full blur only when no element spotlight is active) */}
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

        {/* Ollo Guide Card Wrapper (keeps card centered independently of Framer Motion transform) */}
        <div className="ollo-tour-card-wrap">
          <motion.div
            key={`card-${step.id}`}
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel-glow ollo-tour-card"
          >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
            <div style={{ flexShrink: 0, marginTop: '-6px' }}>
              <OlloAvatar size={72} mood={step.mood} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span className="ollo-scope-badge">
                  Step {stepIndex + 1} of {BASE_TOUR_STEPS.length} • Ollo Tour
                </span>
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

              <h3 style={{ margin: '8px 0 6px 0', fontSize: '1.14rem', fontWeight: 800, color: 'var(--color-text-main)' }}>
                {titleText}
              </h3>
              <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.5, color: 'var(--color-text-muted)' }}>
                {step.description}
              </p>
            </div>
          </div>

          {/* Progress Dots + Navigation */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginTop: '16px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              {BASE_TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  aria-label={`Go to step ${idx + 1}`}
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
                  padding: '8px 15px',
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
