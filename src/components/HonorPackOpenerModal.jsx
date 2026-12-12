import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, CheckCircle2, Award, X, FastForward, ArrowRight } from 'lucide-react';
import HonorBadgeIcon from './HonorBadgeIcon';
import { getBadgeById, getHonorPackTheme } from '../utils/honorsData';
import {
  playPackChargeSound,
  playPackWalkoutDropSound,
  playPackRevealFanfare,
} from '../utils/honorPackAudio';

// Deterministic particle configurations for burst confetti and rising sparks
const CONFETTI_PARTICLES = Array.from({ length: 34 }, (_, i) => {
  const angle = (i / 34) * Math.PI * 2 + (i % 3) * 0.14;
  const dist = 135 + (i % 5) * 46;
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist - 18,
    rotate: (i % 2 === 0 ? 1 : -1) * (140 + (i % 7) * 55),
    size: 6 + (i % 4) * 3,
    delay: (i % 6) * 0.025,
    isCircle: i % 4 === 0,
  };
});

const RISING_SPARKS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: 12 + ((i * 19) % 76),
  delay: (i % 6) * 0.15,
  duration: 0.9 + (i % 4) * 0.22,
  size: 4 + (i % 3) * 2,
}));

export default function HonorPackOpenerModal({
  pack,
  remainingCount = 1,
  onClaim,
  onClose,
}) {
  // Stages: 'charging' -> 'walkout' -> 'revealed' -> 'claiming'
  const [stage, setStage] = useState('charging');
  const [walkoutStep, setWalkoutStep] = useState(0); // 0: issuer/tier, 1: category/silhouette

  const badge = getBadgeById(pack?.badgeId);
  const theme = getHonorPackTheme(badge);

  useEffect(() => {
    if (!pack || !badge) return undefined;

    playPackChargeSound();

    const t1 = setTimeout(() => {
      setStage('walkout');
      setWalkoutStep(0);
      playPackWalkoutDropSound();
    }, 1150);

    const t2 = setTimeout(() => {
      setWalkoutStep(1);
    }, 1900);

    const t3 = setTimeout(() => {
      setStage('revealed');
      playPackRevealFanfare();
    }, 2750);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [pack, badge]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (stage === 'revealed') {
          onClaim?.(pack, false);
        } else if (stage !== 'claiming') {
          onClose?.();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, pack, onClaim, onClose]);

  if (!pack || !badge) return null;

  const handleSkip = () => {
    if (stage === 'charging' || stage === 'walkout') {
      setStage('revealed');
      playPackRevealFanfare();
    }
  };

  const handleClaim = (openNext = false) => {
    if (stage === 'claiming') return;
    setStage('claiming');
    setTimeout(() => {
      onClaim?.(pack, openNext);
    }, 520);
  };

  const handleCloseAction = () => {
    if (stage === 'revealed') {
      handleClaim(false);
    } else if (stage !== 'claiming') {
      onClose?.();
    }
  };

  const confettiPalette = [
    theme.primary,
    theme.secondary,
    badge.strokeColor || '#38bdf8',
    '#ffffff',
    '#fbbf24',
  ];

  return createPortal(
    <div
      style={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget && stage === 'revealed') {
          handleClaim(false);
        }
      }}
    >
      {/* Animated Stadium / Vault Volumetric Rays */}
      <div style={styles.stageGlowWrapper} aria-hidden="true">
        <motion.div
          animate={{
            opacity: stage === 'walkout' ? [0.45, 0.95, 0.65] : stage === 'revealed' ? 0.85 : [0.35, 0.65, 0.35],
            scale: stage === 'walkout' ? [1, 1.18, 1.05] : 1,
          }}
          transition={{ duration: 1.4, repeat: stage === 'charging' ? Infinity : 0, ease: 'easeInOut' }}
          style={{
            ...styles.ambientRadial,
            background: `radial-gradient(circle at 50% 48%, ${theme.glow} 0%, rgba(15, 23, 42, 0.25) 45%, rgba(2, 6, 23, 0.96) 80%)`,
          }}
        />
        <div
          style={{
            ...styles.lightBeamLeft,
            background: `linear-gradient(125deg, transparent 20%, ${theme.glow} 50%, transparent 80%)`,
          }}
        />
        <div
          style={{
            ...styles.lightBeamRight,
            background: `linear-gradient(235deg, transparent 20%, ${theme.glow} 50%, transparent 80%)`,
          }}
        />
      </div>

      {/* Top Controls (Skip during intro, Close when ready/revealed) */}
      <div style={styles.topBar}>
        <div style={styles.topPill}>
          <Sparkles size={14} color={theme.secondary} />
          <span>LUMA AIRWAYS &bull; HONOR PACK</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {(stage === 'charging' || stage === 'walkout') && (
            <button type="button" onClick={handleSkip} style={styles.skipBtn}>
              <FastForward size={14} /> Skip
            </button>
          )}
          <button
            type="button"
            onClick={handleCloseAction}
            style={styles.closeBtn}
            aria-label="Close pack opening"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Main Stage */}
      <div style={styles.centerStage}>
        <AnimatePresence mode="wait">
          {/* STAGE 1: CHARGING FOIL PACK (FC27 Pack Shake & Glow) */}
          {stage === 'charging' && (
            <motion.div
              key="stage-charging"
              initial={{ opacity: 0, scale: 0.72, y: 26 }}
              animate={{
                opacity: 1,
                scale: [0.92, 1.03, 0.98, 1.06],
                y: 0,
                rotate: [0, -2.5, 2.5, -3.5, 3.5, -2, 2, 0],
              }}
              exit={{
                opacity: 0,
                scale: 1.55,
                filter: 'brightness(2.4)',
                transition: { duration: 0.28, ease: 'easeOut' },
              }}
              transition={{
                opacity: { duration: 0.28 },
                scale: { duration: 1.05, ease: 'easeInOut' },
                rotate: { duration: 0.9, repeat: Infinity, ease: 'easeInOut' },
              }}
              style={styles.packStageWrap}
            >
              {/* Rising Energy Sparks */}
              <div style={styles.sparksContainer} aria-hidden="true">
                {RISING_SPARKS.map((sp) => (
                  <motion.span
                    key={sp.id}
                    initial={{ opacity: 0, y: 80, scale: 0.4 }}
                    animate={{ opacity: [0, 1, 0], y: -150, scale: [0.5, 1.2, 0.3] }}
                    transition={{
                      duration: sp.duration,
                      delay: sp.delay,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    style={{
                      position: 'absolute',
                      left: `${sp.left}%`,
                      bottom: '10%',
                      width: sp.size,
                      height: sp.size,
                      borderRadius: '50%',
                      background: theme.secondary,
                      boxShadow: `0 0 12px ${theme.primary}`,
                    }}
                  />
                ))}
              </div>

              {/* 3D Metallic Foil Pack Card */}
              <div
                style={{
                  ...styles.foilPackCard,
                  background: theme.gradient,
                  boxShadow: `0 0 60px ${theme.glow}, 0 24px 60px rgba(0,0,0,0.75), inset 0 0 24px rgba(255,255,255,0.22)`,
                  borderColor: theme.secondary,
                }}
              >
                {/* Foil crimp top & bottom */}
                <div style={styles.packCrimpTop} />
                <div style={styles.packCrimpBottom} />

                {/* Diagonal Holographic Sheen */}
                <motion.div
                  animate={{ x: ['-140%', '220%'] }}
                  transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
                  style={styles.packSheen}
                />

                {/* Center Pack Emblem */}
                <div style={styles.packInnerFrame}>
                  <span style={{ ...styles.packTag, color: theme.secondary }}>
                    OFFICIAL RECOGNITION
                  </span>
                  <motion.div
                    animate={{ scale: [1, 1.12, 1] }}
                    transition={{ duration: 0.65, repeat: Infinity }}
                    style={{
                      ...styles.packCrestCircle,
                      borderColor: theme.secondary,
                      boxShadow: `0 0 28px ${theme.glow}`,
                    }}
                  >
                    <Award size={52} color="#fff" strokeWidth={2.2} />
                  </motion.div>
                  <div style={styles.packTitleText}>HONOR PACK</div>
                  <div style={styles.packSubText}>LUMA AIRWAYS</div>
                </div>
              </div>

              <motion.p
                animate={{ opacity: [0.65, 1, 0.65] }}
                transition={{ duration: 0.8, repeat: Infinity }}
                style={styles.chargingCaption}
              >
                Unlocking your Honor Pack...
              </motion.p>
            </motion.div>
          )}

          {/* STAGE 2: FC27 WALKOUT TUNNEL & TEASER CARDS */}
          {stage === 'walkout' && (
            <motion.div
              key="stage-walkout"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.12, transition: { duration: 0.22 } }}
              style={styles.walkoutContainer}
            >
              {/* Expanding Shockwave Rings */}
              <motion.div
                initial={{ scale: 0.2, opacity: 0.95 }}
                animate={{ scale: 3.4, opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
                style={{
                  ...styles.shockwaveRing,
                  borderColor: theme.secondary,
                  boxShadow: `0 0 36px ${theme.primary}`,
                }}
              />
              <motion.div
                initial={{ scale: 0.15, opacity: 0.85 }}
                animate={{ scale: 2.8, opacity: 0 }}
                transition={{ duration: 0.85, delay: 0.16, ease: 'easeOut' }}
                style={{
                  ...styles.shockwaveRing,
                  borderColor: '#ffffff',
                }}
              />

              <AnimatePresence mode="wait">
                {walkoutStep === 0 ? (
                  <motion.div
                    key="walkout-tier"
                    initial={{ opacity: 0, scale: 0.55, y: 24 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 1.28, y: -18 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                    style={styles.teaserCard}
                  >
                    <span style={{ ...styles.teaserEyebrow, color: theme.secondary }}>
                      WALKOUT SIGNAL DETECTED
                    </span>
                    <div
                      style={{
                        ...styles.teaserBigTitle,
                        textShadow: `0 0 30px ${theme.glow}`,
                      }}
                    >
                      {theme.tierLabel}
                    </div>
                    <div style={styles.teaserDivider} />
                    <div style={styles.teaserMeta}>
                      AWARDED BY &bull; {(pack.awardedByName || 'LUMA MANAGEMENT').toUpperCase()}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="walkout-category"
                    initial={{ opacity: 0, scale: 0.55, y: 24 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 1.35 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                    style={styles.teaserCard}
                  >
                    <span style={{ ...styles.teaserEyebrow, color: theme.secondary }}>
                      HONOR CATEGORY
                    </span>
                    <div
                      style={{
                        ...styles.teaserBigTitle,
                        fontSize: 'clamp(1.5rem, 4vw, 2.35rem)',
                        textShadow: `0 0 30px ${theme.glow}`,
                      }}
                    >
                      {badge.category.toUpperCase()}
                    </div>
                    {/* Glowing Silhouette Preview */}
                    <motion.div
                      animate={{ scale: [0.95, 1.08, 0.95], opacity: [0.7, 1, 0.7] }}
                      transition={{ duration: 0.5, repeat: Infinity }}
                      style={{
                        marginTop: '14px',
                        width: 78,
                        height: 78,
                        borderRadius: '20px',
                        background: theme.gradient,
                        border: `2px solid ${theme.secondary}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: `0 0 40px ${theme.glow}`,
                      }}
                    >
                      <Sparkles size={34} color="#fff" />
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* STAGE 3: REVEALED (Bloxburg-style "Congratulations!" + FC27 Badge Card Reveal) */}
          {(stage === 'revealed' || stage === 'claiming') && (
            <motion.div
              key="stage-revealed"
              initial={{ opacity: 0 }}
              animate={
                stage === 'claiming'
                  ? { opacity: 0, scale: 0.78, y: -42, transition: { duration: 0.45, ease: 'easeIn' } }
                  : { opacity: 1, scale: 1, y: 0 }
              }
              style={styles.revealWrapper}
            >
              {/* Confetti Burst */}
              <div style={styles.confettiOrigin} aria-hidden="true">
                {CONFETTI_PARTICLES.map((p) => (
                  <motion.span
                    key={p.id}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                    animate={{
                      x: p.x,
                      y: p.y,
                      scale: [0, 1.15, 0.85],
                      opacity: [1, 1, 0],
                      rotate: p.rotate,
                    }}
                    transition={{
                      duration: 1.45,
                      delay: p.delay,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      position: 'absolute',
                      width: p.size,
                      height: p.isCircle ? p.size : p.size * 0.58,
                      borderRadius: p.isCircle ? '50%' : '2px',
                      background: confettiPalette[p.id % confettiPalette.length],
                      boxShadow: `0 0 8px ${confettiPalette[p.id % confettiPalette.length]}`,
                    }}
                  />
                ))}
              </div>

              {/* Top Headline (matching the Bloxburg screenshot style) */}
              <motion.h2
                initial={{ opacity: 0, y: -22, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 240, damping: 18, delay: 0.06 }}
                style={styles.revealTopHeading}
              >
                You&apos;ve earned a new Honor!
              </motion.h2>

              {/* Centerpiece Hero Crest with Rotating Sunburst & Float */}
              <div style={styles.heroBadgeStage}>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                  style={{
                    ...styles.sunburstRing,
                    background: `conic-gradient(from 0deg, transparent 0deg 20deg, ${theme.glow} 25deg 40deg, transparent 45deg 75deg, ${theme.glow} 80deg 95deg, transparent 100deg 135deg, ${theme.glow} 140deg 155deg, transparent 160deg 200deg, ${theme.glow} 205deg 220deg, transparent 225deg 265deg, ${theme.glow} 270deg 285deg, transparent 290deg 330deg, ${theme.glow} 335deg 350deg, transparent 355deg 360deg)`,
                  }}
                />
                <motion.div
                  initial={{ scale: 0.15, rotateY: 180, opacity: 0 }}
                  animate={{
                    scale: [0.15, 1.14, 1],
                    rotateY: 0,
                    opacity: 1,
                  }}
                  transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
                  style={styles.heroBadgeBounce}
                >
                  <motion.div
                    animate={{ y: [0, -7, 0] }}
                    transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                    style={{
                      filter: `drop-shadow(0 0 28px ${theme.glow}) drop-shadow(0 12px 24px rgba(0,0,0,0.55))`,
                    }}
                  >
                    <HonorBadgeIcon badge={badge} size={156} />
                  </motion.div>
                </motion.div>
              </div>

              {/* Bold "Congratulations!" right below icon (matching screenshot) */}
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.85 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.18 }}
                style={styles.congratsText}
              >
                Congratulations!
              </motion.div>

              {/* FC-Style Walkout Details Plate */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.3, ease: 'easeOut' }}
                style={{
                  ...styles.detailsPlate,
                  borderColor: `${theme.primary}66`,
                  boxShadow: `0 16px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.14)`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      ...styles.categoryBadgePill,
                      background: `${theme.primary}26`,
                      borderColor: `${theme.primary}66`,
                      color: theme.secondary,
                    }}
                  >
                    {badge.category}
                  </span>
                </div>

                <h3 style={styles.badgeNameHeading}>{badge.name}</h3>
                <p style={styles.badgeShortDesc}>{badge.shortDesc}</p>

                {pack.note && (
                  <div style={styles.citationBox}>
                    &ldquo;{pack.note}&rdquo;
                  </div>
                )}

                <div style={styles.awardedByLine}>
                  Awarded by <strong>{pack.awardedByName || 'Luma Administration'}</strong>
                  {pack.awardedAt ? ` • ${new Date(pack.awardedAt).toLocaleDateString()}` : ''}
                </div>

                {/* Claim / Add to Profile Buttons */}
                <div style={styles.actionsRow}>
                  {stage === 'claiming' ? (
                    <div style={styles.claimedPill}>
                      <CheckCircle2 size={18} /> Added to your Profile!
                    </div>
                  ) : (
                    <>
                      {remainingCount > 1 && (
                        <button
                          type="button"
                          onClick={() => handleClaim(true)}
                          className="btn-primary"
                          style={{
                            ...styles.primaryClaimBtn,
                            background: theme.gradient,
                            boxShadow: `0 8px 24px ${theme.glow}`,
                          }}
                        >
                          <span>Add to Profile &amp; Open Next ({remainingCount - 1})</span>
                          <ArrowRight size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleClaim(false)}
                        className={remainingCount > 1 ? 'btn-secondary' : 'btn-primary'}
                        style={
                          remainingCount > 1
                            ? styles.secondaryClaimBtn
                            : {
                                ...styles.primaryClaimBtn,
                                background: theme.gradient,
                                boxShadow: `0 8px 24px ${theme.glow}`,
                              }
                        }
                      >
                        <CheckCircle2 size={16} />
                        <span>Add to Profile</span>
                      </button>
                    </>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>,
    document.body
  );
}

const styles = {
  backdrop: {
    position: 'fixed',
    inset: 0,
    zIndex: 10050,
    background: 'rgba(2, 6, 23, 0.9)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    userSelect: 'none',
  },
  stageGlowWrapper: {
    position: 'absolute',
    inset: 0,
    pointerEvents: 'none',
    overflow: 'hidden',
  },
  ambientRadial: {
    position: 'absolute',
    inset: '-15%',
  },
  lightBeamLeft: {
    position: 'absolute',
    top: '-25%',
    left: '-10%',
    width: '55%',
    height: '150%',
    opacity: 0.22,
    transform: 'rotate(-16deg)',
    filter: 'blur(28px)',
  },
  lightBeamRight: {
    position: 'absolute',
    top: '-25%',
    right: '-10%',
    width: '55%',
    height: '150%',
    opacity: 0.22,
    transform: 'rotate(16deg)',
    filter: 'blur(28px)',
  },
  topBar: {
    position: 'relative',
    zIndex: 3,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '18px 24px',
  },
  topPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '7px 14px',
    borderRadius: '999px',
    background: 'rgba(15, 23, 42, 0.7)',
    border: '1px solid rgba(255, 255, 255, 0.14)',
    color: '#e2e8f0',
    fontSize: '0.75rem',
    fontWeight: 700,
    letterSpacing: '0.08em',
  },
  skipBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '7px 13px',
    borderRadius: '999px',
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    color: '#f8fafc',
    fontSize: '0.78rem',
    fontWeight: 700,
    cursor: 'pointer',
  },
  closeBtn: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    color: '#f8fafc',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  centerStage: {
    position: 'relative',
    zIndex: 2,
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px 20px 28px',
    overflowY: 'auto',
  },
  packStageWrap: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '22px',
  },
  sparksContainer: {
    position: 'absolute',
    inset: '-60px',
    pointerEvents: 'none',
  },
  foilPackCard: {
    position: 'relative',
    width: '230px',
    height: '330px',
    borderRadius: '22px',
    border: '2px solid',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '18px',
  },
  packCrimpTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '16px',
    background: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0 4px, rgba(0,0,0,0.22) 4px 8px)',
    borderBottom: '1px solid rgba(255,255,255,0.25)',
  },
  packCrimpBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '16px',
    background: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.22) 0 4px, rgba(0,0,0,0.22) 4px 8px)',
    borderTop: '1px solid rgba(255,255,255,0.25)',
  },
  packSheen: {
    position: 'absolute',
    top: '-20%',
    width: '45%',
    height: '140%',
    background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.38), transparent)',
    transform: 'skewX(-22deg)',
    pointerEvents: 'none',
  },
  packInnerFrame: {
    width: '100%',
    height: '100%',
    borderRadius: '14px',
    border: '1px solid rgba(255, 255, 255, 0.25)',
    background: 'rgba(2, 6, 23, 0.24)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '14px',
    padding: '16px',
    textAlign: 'center',
  },
  packTag: {
    fontSize: '0.68rem',
    fontWeight: 800,
    letterSpacing: '0.12em',
  },
  packCrestCircle: {
    width: '104px',
    height: '104px',
    borderRadius: '50%',
    border: '2px solid',
    background: 'rgba(255, 255, 255, 0.08)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  packTitleText: {
    fontSize: '1.35rem',
    fontWeight: 900,
    color: '#ffffff',
    letterSpacing: '0.06em',
    textShadow: '0 2px 10px rgba(0,0,0,0.5)',
  },
  packSubText: {
    fontSize: '0.72rem',
    fontWeight: 700,
    color: 'rgba(255,255,255,0.75)',
    letterSpacing: '0.16em',
  },
  chargingCaption: {
    margin: 0,
    fontSize: '1rem',
    fontWeight: 700,
    color: '#f8fafc',
    letterSpacing: '0.04em',
  },
  walkoutContainer: {
    position: 'relative',
    width: '100%',
    maxWidth: '640px',
    minHeight: '300px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shockwaveRing: {
    position: 'absolute',
    width: '180px',
    height: '180px',
    borderRadius: '50%',
    border: '3px solid',
    pointerEvents: 'none',
  },
  teaserCard: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    gap: '10px',
    padding: '24px 28px',
  },
  teaserEyebrow: {
    fontSize: '0.82rem',
    fontWeight: 800,
    letterSpacing: '0.18em',
  },
  teaserBigTitle: {
    fontSize: 'clamp(1.85rem, 5vw, 3rem)',
    fontWeight: 900,
    color: '#ffffff',
    letterSpacing: '0.06em',
    lineHeight: 1.1,
  },
  teaserDivider: {
    width: '84px',
    height: '3px',
    borderRadius: '999px',
    background: 'rgba(255,255,255,0.35)',
    margin: '4px 0',
  },
  teaserMeta: {
    fontSize: '0.88rem',
    fontWeight: 700,
    color: 'rgba(226, 232, 240, 0.85)',
    letterSpacing: '0.12em',
  },
  revealWrapper: {
    position: 'relative',
    width: '100%',
    maxWidth: '520px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    gap: '14px',
  },
  confettiOrigin: {
    position: 'absolute',
    top: '34%',
    left: '50%',
    width: 0,
    height: 0,
    pointerEvents: 'none',
    zIndex: 5,
  },
  revealTopHeading: {
    margin: 0,
    fontSize: 'clamp(1.35rem, 3.6vw, 1.85rem)',
    fontWeight: 800,
    color: '#ffffff',
    textShadow: '0 4px 18px rgba(0, 0, 0, 0.75)',
    letterSpacing: '-0.01em',
  },
  heroBadgeStage: {
    position: 'relative',
    width: '220px',
    height: '200px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sunburstRing: {
    position: 'absolute',
    width: '230px',
    height: '230px',
    borderRadius: '50%',
    opacity: 0.45,
    filter: 'blur(6px)',
    maskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
    WebkitMaskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
    pointerEvents: 'none',
  },
  heroBadgeBounce: {
    position: 'relative',
    zIndex: 2,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  congratsText: {
    fontSize: 'clamp(1.75rem, 4.4vw, 2.45rem)',
    fontWeight: 900,
    color: '#ffffff',
    textShadow: '0 4px 20px rgba(0, 0, 0, 0.75)',
    letterSpacing: '-0.02em',
    marginTop: '-6px',
  },
  detailsPlate: {
    width: '100%',
    padding: '18px 20px',
    borderRadius: '18px',
    background: 'rgba(15, 23, 42, 0.82)',
    border: '1px solid',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  categoryBadgePill: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '3px 11px',
    borderRadius: '999px',
    border: '1px solid',
    fontSize: '0.7rem',
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
  },
  badgeNameHeading: {
    margin: 0,
    fontSize: '1.35rem',
    fontWeight: 800,
    color: '#f8fafc',
  },
  badgeShortDesc: {
    margin: 0,
    fontSize: '0.9rem',
    color: '#cbd5e1',
    lineHeight: 1.45,
  },
  citationBox: {
    padding: '9px 12px',
    borderRadius: '10px',
    background: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    fontSize: '0.84rem',
    fontStyle: 'italic',
    color: '#e2e8f0',
  },
  awardedByLine: {
    fontSize: '0.78rem',
    color: '#94a3b8',
  },
  actionsRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '10px',
    flexWrap: 'wrap',
    marginTop: '6px',
  },
  primaryClaimBtn: {
    padding: '11px 22px',
    borderRadius: '12px',
    fontSize: '0.92rem',
    fontWeight: 800,
    border: '1px solid rgba(255,255,255,0.28)',
    color: '#ffffff',
  },
  secondaryClaimBtn: {
    padding: '11px 16px',
    borderRadius: '12px',
    fontSize: '0.86rem',
    fontWeight: 700,
    background: 'rgba(255,255,255,0.08)',
    color: '#e2e8f0',
    border: '1px solid rgba(255,255,255,0.18)',
  },
  claimedPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 20px',
    borderRadius: '999px',
    background: 'rgba(16, 185, 129, 0.2)',
    border: '1px solid rgba(16, 185, 129, 0.5)',
    color: '#34d399',
    fontWeight: 800,
    fontSize: '0.92rem',
  },
};
