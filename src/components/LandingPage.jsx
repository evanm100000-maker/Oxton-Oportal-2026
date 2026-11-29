import { useState } from 'react';
import { Plane } from 'lucide-react';
import { motion } from 'framer-motion';
import { CURRENT_APP_VERSION } from '../utils/versionUtils';

export default function LandingPage({ onSelectPortal }) {
  const [selectedCard, setSelectedCard] = useState(null);

  const handleSelect = (portal) => {
    setSelectedCard(portal);
    setTimeout(() => {
      onSelectPortal(portal);
    }, 260);
  };

  return (
    <div style={styles.container}>
      {/* Background layer */}
      <div style={styles.background} />
      <div style={styles.horizonGlow} />
      <div style={styles.gridOverlay} />

      <div style={styles.contentWrapper}>
        <motion.div 
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: selectedCard ? 0 : 1, y: selectedCard ? -16 : 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          style={styles.header}
        >
          <div style={styles.logoContainer}>
            <img src="./logo.png" alt="Oxton Logo" style={styles.logoIcon} />
          </div>
          <h1 style={styles.title}>Oxton Oportal</h1>
          <p style={styles.subtitle}>Select your portal</p>
        </motion.div>

        <div style={styles.cardsContainer}>
          {/* Staff Card */}
          <motion.button
            initial={{ opacity: 0, y: 16 }}
            animate={
              selectedCard === 'staff' 
                ? { scale: 1.03, opacity: 0, y: -10 } 
                : selectedCard 
                  ? { opacity: 0, scale: 0.96 } 
                  : { opacity: 1, y: 0, scale: 1 }
            }
            whileHover={selectedCard ? {} : { y: -4, scale: 1.015 }}
            whileTap={selectedCard ? {} : { scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => handleSelect('staff')}
            style={{
              ...styles.card, 
              background: 'linear-gradient(180deg, rgba(99, 102, 241, 0.14) 0%, rgba(15, 23, 42, 0.85) 100%)', 
              borderColor: 'rgba(99, 102, 241, 0.38)'
            }}
          >
            <div style={styles.cardInner}>
              <div style={{...styles.iconWrapper, background: 'rgba(99, 102, 241, 0.18)', border: '1px solid rgba(129, 140, 248, 0.3)'}}>
                <Plane size={32} color="#a5b4fc" />
              </div>
              <div style={styles.textContainer}>
                <h2 style={styles.cardTitle}>Staff Portal</h2>
                <p style={styles.cardDesc}>Manage flights, tickets, and administration</p>
              </div>
            </div>
          </motion.button>
        </div>
      </div>

      <div style={styles.versionText}>V{CURRENT_APP_VERSION}</div>
    </div>
  );
}

const styles = {
  container: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    width: '100vw',
    overflow: 'hidden',
    background: '#040814',
    fontFamily: "'Outfit', 'Inter', sans-serif",
  },
  background: {
    position: 'absolute',
    inset: 0,
    background:
      'radial-gradient(ellipse 90% 55% at 50% -12%, rgba(79, 70, 229, 0.34), transparent 62%), radial-gradient(ellipse 65% 45% at 88% 18%, rgba(56, 189, 248, 0.2), transparent 58%), radial-gradient(ellipse 60% 45% at 12% 82%, rgba(99, 102, 241, 0.16), transparent 60%), linear-gradient(180deg, #060c1f 0%, #040814 55%, #02050d 100%)',
    zIndex: 0,
  },
  horizonGlow: {
    position: 'absolute',
    top: '-180px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: 'min(900px, 120vw)',
    height: '320px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(99, 102, 241, 0.22) 0%, rgba(56, 189, 248, 0.08) 45%, transparent 72%)',
    pointerEvents: 'none',
    zIndex: 1,
  },
  gridOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundImage: 'linear-gradient(rgba(148,163,184,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.045) 1px, transparent 1px)',
    backgroundSize: '44px 44px',
    WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 50% 45%, #000 30%, transparent 100%)',
    maskImage: 'radial-gradient(ellipse 80% 70% at 50% 45%, #000 30%, transparent 100%)',
    zIndex: 1,
  },
  contentWrapper: {
    position: 'relative',
    zIndex: 10,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    width: '100%',
    maxWidth: '520px',
    padding: '40px 20px',
  },
  header: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    marginBottom: '44px',
  },
  logoContainer: {
    width: '74px',
    height: '74px',
    borderRadius: '20px',
    background: 'linear-gradient(180deg, rgba(99, 102, 241, 0.16) 0%, rgba(15, 23, 42, 0.8) 100%)',
    border: '1px solid rgba(148, 163, 184, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '20px',
    boxShadow: '0 12px 32px rgba(2, 6, 23, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
  },
  logoIcon: {
    width: '46px',
    height: '46px',
    objectFit: 'contain',
  },
  title: {
    fontSize: '2.1rem',
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: '5px',
    margin: '0 0 8px 0',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: '0.95rem',
    color: '#94a3b8',
    margin: 0,
    letterSpacing: '1px',
    fontWeight: '400',
  },
  cardsContainer: {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: '24px',
    width: '100%',
  },
  card: {
    border: '1px solid',
    borderRadius: '18px',
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 18px 40px -14px rgba(2, 6, 23, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
    padding: 0,
    outline: 'none',
    cursor: 'pointer',
  },
  cardInner: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '40px 24px',
    textAlign: 'center',
  },
  iconWrapper: {
    width: '64px',
    height: '64px',
    borderRadius: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '24px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
  },
  textContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px',
  },
  cardTitle: {
    fontSize: '1.4rem',
    fontWeight: '600',
    color: '#ffffff',
    margin: 0,
    letterSpacing: '0.5px',
  },
  cardDesc: {
    fontSize: '0.9rem',
    color: '#94a3b8',
    margin: 0,
    lineHeight: '1.5',
  },
  versionText: {
    position: 'absolute',
    bottom: '24px',
    color: '#475569',
    fontSize: '0.8rem',
    fontWeight: '500',
    letterSpacing: '1px',
    zIndex: 10,
  }
};
