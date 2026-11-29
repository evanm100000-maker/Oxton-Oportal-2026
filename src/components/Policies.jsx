import { useState } from 'react';
import {
  ShieldCheck,
  ExternalLink,
  BookOpen,
  CheckCircle,
  Copy,
  Check,
  FileText,
  Scale,
  HelpCircle
} from 'lucide-react';

const POLICIES_URL = 'https://luma-airways-policies.vercel.app/';

export default function Policies() {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(POLICIES_URL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div style={styles.container}>
      {/* Top Banner */}
      <div className="glass-panel" style={styles.headerCard}>
        <div style={styles.headerInfo}>
          <div style={styles.headerIconWrapper}>
            <ShieldCheck size={32} color="#818cf8" />
          </div>
          <div>
            <h2 style={styles.headerTitle}>Luma Airways Policies</h2>
            <p style={styles.headerDesc}>
              Official airline rules, staff conduct standards, operational procedures, and policy handbook.
            </p>
          </div>
        </div>
      </div>

      {/* Main Policies Hero Card */}
      <div className="glass-panel" style={styles.heroCard}>
        <div style={styles.heroBadgeRow}>
          <div style={styles.portalBadge}>
            <Scale size={15} color="#818cf8" />
            <span>Luma Airways</span>
          </div>
          <span style={styles.officialBadge}>Official Policy Portal</span>
        </div>

        <div style={styles.heroBody}>
          <div style={styles.heroTextCol}>
            <h3 style={styles.heroTitle}>Staff Policy &amp; Compliance Hub</h3>
            <p style={styles.heroSubtitle}>
              All official Luma Airways staff policies, code of conduct rules, flight operations standards, and confidentiality guidelines are maintained on our dedicated policy website.
            </p>

            <div style={styles.urlBox}>
              <span style={styles.urlLabel}>Policy Site:</span>
              <a
                href={POLICIES_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={styles.urlLink}
              >
                {POLICIES_URL}
              </a>
              <button
                type="button"
                onClick={handleCopyUrl}
                style={styles.copyBtn}
                title="Copy policies URL"
              >
                {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} color="#9ca3af" />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div style={styles.heroActionCol}>
            <a
              href={POLICIES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary"
              style={styles.launchBtn}
            >
              <BookOpen size={20} />
              <span>Open Policies Portal</span>
              <ExternalLink size={18} />
            </a>
            <span style={styles.launchNote}>Opens in a secure new tab</span>
          </div>
        </div>
      </div>

      {/* Policy Guide Cards Grid */}
      <div style={styles.cardsGrid}>
        <div className="glass-panel" style={styles.guideCard}>
          <div style={styles.cardHeader}>
            <div style={{ ...styles.iconCircle, background: 'rgba(99, 102, 241, 0.15)', borderColor: 'rgba(99, 102, 241, 0.3)' }}>
              <FileText size={20} color="#818cf8" />
            </div>
            <h4 style={styles.cardTitle}>Key Policy Areas</h4>
          </div>
          <ul style={styles.checkList}>
            <li style={styles.checkItem}>
              <CheckCircle size={15} color="#818cf8" style={{ flexShrink: 0 }} />
              <span>Staff Code of Conduct &amp; Zero-Tolerance Rules</span>
            </li>
            <li style={styles.checkItem}>
              <CheckCircle size={15} color="#818cf8" style={{ flexShrink: 0 }} />
              <span>Flight Operations, Quotas &amp; Attendance</span>
            </li>
            <li style={styles.checkItem}>
              <CheckCircle size={15} color="#818cf8" style={{ flexShrink: 0 }} />
              <span>Confidentiality &amp; Information Security</span>
            </li>
            <li style={styles.checkItem}>
              <CheckCircle size={15} color="#818cf8" style={{ flexShrink: 0 }} />
              <span>Disciplinary Actions &amp; Appeals Process</span>
            </li>
          </ul>
        </div>

        <div className="glass-panel" style={styles.guideCard}>
          <div style={styles.cardHeader}>
            <div style={{ ...styles.iconCircle, background: 'rgba(16, 185, 129, 0.15)', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
              <ShieldCheck size={20} color="#34d399" />
            </div>
            <h4 style={styles.cardTitle}>Staff Compliance</h4>
          </div>
          <p style={styles.cardText}>
            Every member of the Luma Airways team is responsible for reading, understanding, and following the latest published policies at all times during flights, trainings, and staff communications.
          </p>
        </div>

        <div className="glass-panel" style={styles.guideCard}>
          <div style={styles.cardHeader}>
            <div style={{ ...styles.iconCircle, background: 'rgba(59, 130, 246, 0.15)', borderColor: 'rgba(59, 130, 246, 0.3)' }}>
              <HelpCircle size={20} color="#60a5fa" />
            </div>
            <h4 style={styles.cardTitle}>Questions &amp; Updates</h4>
          </div>
          <p style={styles.cardText}>
            Policies may be updated by management as operations evolve. If you need clarification on a specific rule or want to dispute an infraction, please open a Support Ticket from the dashboard.
          </p>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
    width: '100%',
    boxSizing: 'border-box'
  },
  headerCard: {
    padding: '24px 28px',
    borderRadius: '16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '20px',
    flexWrap: 'wrap',
    border: '1px solid var(--color-border)'
  },
  headerInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    flex: 1,
    minWidth: '280px'
  },
  headerIconWrapper: {
    width: '56px',
    height: '56px',
    borderRadius: '14px',
    background: 'rgba(99, 102, 241, 0.15)',
    border: '1px solid rgba(99, 102, 241, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  headerTitle: {
    margin: 0,
    fontSize: '1.5rem',
    fontWeight: '800',
    color: 'var(--color-text-main)',
    letterSpacing: '-0.3px'
  },
  headerDesc: {
    margin: '4px 0 0 0',
    fontSize: '0.9rem',
    color: 'var(--color-text-muted)',
    lineHeight: '1.4'
  },
  heroCard: {
    padding: '32px',
    borderRadius: '18px',
    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.12) 0%, var(--color-bg-card) 100%)',
    border: '1px solid rgba(99, 102, 241, 0.3)',
    boxShadow: '0 12px 36px rgba(0, 0, 0, 0.2)'
  },
  heroBadgeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px',
    flexWrap: 'wrap'
  },
  portalBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '6px 14px',
    borderRadius: '20px',
    background: 'rgba(99, 102, 241, 0.1)',
    border: '1px solid var(--color-border)',
    color: 'var(--color-text-main)',
    fontSize: '0.88rem',
    fontWeight: '700'
  },
  officialBadge: {
    padding: '4px 10px',
    borderRadius: '6px',
    fontSize: '0.75rem',
    fontWeight: '700',
    background: 'rgba(99, 102, 241, 0.18)',
    color: '#818cf8',
    border: '1px solid rgba(99, 102, 241, 0.35)',
    textTransform: 'uppercase'
  },
  heroBody: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '32px',
    flexWrap: 'wrap'
  },
  heroTextCol: {
    flex: 1,
    minWidth: 'min(300px, 100%)'
  },
  heroTitle: {
    margin: '0 0 10px 0',
    fontSize: '1.6rem',
    fontWeight: '800',
    color: 'var(--color-text-main)',
    letterSpacing: '-0.3px'
  },
  heroSubtitle: {
    margin: 0,
    fontSize: '0.95rem',
    color: 'var(--color-text-muted)',
    lineHeight: '1.6'
  },
  urlBox: {
    display: 'inline-flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    marginTop: '16px',
    padding: '8px 14px',
    borderRadius: '10px',
    background: 'rgba(99, 102, 241, 0.08)',
    border: '1px solid var(--color-border)',
    maxWidth: '100%'
  },
  urlLabel: {
    fontSize: '0.82rem',
    color: 'var(--color-text-muted)',
    fontWeight: '600'
  },
  urlLink: {
    fontSize: '0.9rem',
    fontWeight: '600',
    color: '#818cf8',
    textDecoration: 'underline',
    textUnderlineOffset: '3px',
    wordBreak: 'break-all'
  },
  copyBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    padding: '4px 8px',
    borderRadius: '6px',
    background: 'rgba(255, 255, 255, 0.08)',
    border: '1px solid var(--color-border)',
    color: 'var(--color-text-main)',
    fontSize: '0.78rem',
    cursor: 'pointer'
  },
  heroActionCol: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px'
  },
  launchBtn: {
    padding: '16px 28px',
    borderRadius: '12px',
    fontSize: '1.05rem',
    fontWeight: '700',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '12px',
    textDecoration: 'none',
    background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
    boxShadow: '0 8px 24px rgba(99, 102, 241, 0.4)',
    cursor: 'pointer'
  },
  launchNote: {
    fontSize: '0.78rem',
    color: 'var(--color-text-muted)'
  },
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '18px'
  },
  guideCard: {
    padding: '24px',
    borderRadius: '16px',
    border: '1px solid var(--color-border)',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px'
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  iconCircle: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    border: '1px solid',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  cardTitle: {
    margin: 0,
    fontSize: '1.1rem',
    fontWeight: '700',
    color: 'var(--color-text-main)'
  },
  checkList: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    fontSize: '0.88rem',
    color: 'var(--color-text-muted)'
  },
  checkItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px'
  },
  cardText: {
    margin: 0,
    fontSize: '0.88rem',
    color: 'var(--color-text-muted)',
    lineHeight: '1.55'
  }
};
