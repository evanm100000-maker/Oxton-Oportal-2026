import { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { CURRENT_APP_VERSION } from '../utils/versionUtils';
import OlloAvatar from './OlloAvatar';
import {
  LogIn, UserPlus, Key, Mail, User, ShieldAlert, Award, ChevronLeft,
  ChevronRight, Eye, EyeOff, Lock, CheckCircle, Clock, ShieldCheck,
  ExternalLink, Briefcase, Sparkles, ArrowLeft
} from 'lucide-react';

const LOCKOUT_KEY_PREFIX = 'oxton_sec_lockout_';
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes
const POLICIES_URL = 'https://luma-airways-policies.vercel.app/';

const RANK_OPTIONS = [
  'Trainee Staff',
  'Junior Staff',
  'Staff',
  'Senior Staff',
  'Cabin Crew',
  'Flight Operations',
  'Ground Crew',
  'Security',
  'Customer Service',
  'Flight Deck / Pilot',
  'Other / Custom Rank',
];

function getLockout(targetEmail) {
  if (!targetEmail) return { attempts: 0, lockedUntil: 0 };
  try {
    const raw = localStorage.getItem(LOCKOUT_KEY_PREFIX + targetEmail.toLowerCase().trim());
    if (!raw) return { attempts: 0, lockedUntil: 0 };
    const data = JSON.parse(raw);
    if (data.lockedUntil && data.lockedUntil > Date.now()) {
      return data;
    }
    return { attempts: data.attempts || 0, lockedUntil: 0 };
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
}

function recordFailedAttempt(targetEmail) {
  if (!targetEmail) return 0;
  try {
    const cur = getLockout(targetEmail);
    const attempts = (cur.attempts || 0) + 1;
    let lockedUntil = 0;
    if (attempts >= MAX_ATTEMPTS) {
      lockedUntil = Date.now() + LOCKOUT_MS;
    }
    localStorage.setItem(LOCKOUT_KEY_PREFIX + targetEmail.toLowerCase().trim(), JSON.stringify({
      attempts,
      lockedUntil
    }));
    return lockedUntil;
  } catch {
    return 0;
  }
}

function clearLockout(targetEmail) {
  if (!targetEmail) return;
  try {
    localStorage.removeItem(LOCKOUT_KEY_PREFIX + targetEmail.toLowerCase().trim());
  } catch {
    /* ignore localStorage error */
  }
}

function getPasswordStrength(pwd) {
  if (!pwd) return { score: 0, label: '', color: '#4b5563', pct: '0%' };
  let score = 0;
  if (pwd.length >= 8) score++;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^a-zA-Z0-9]/.test(pwd) || pwd.length >= 12) score++;

  switch (score) {
    case 1:
      return { score: 1, label: 'Weak', color: '#ef4444', pct: '25%' };
    case 2:
      return { score: 2, label: 'Fair', color: '#f59e0b', pct: '50%' };
    case 3:
      return { score: 3, label: 'Good', color: '#3b82f6', pct: '75%' };
    case 4:
      return { score: 4, label: 'Strong & Secure', color: '#10b981', pct: '100%' };
    default:
      return { score: 0, label: 'Too short (min 8 chars)', color: '#ef4444', pct: '10%' };
  }
}

export default function LoginScreen({ onBack, initialChangePasswordEmail = null }) {
  const { login, signup, requestPasswordReset, completePasswordReset, users = [] } = useApp();
  const [rememberMe, setRememberMe] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showRegConfirmPwd, setShowRegConfirmPwd] = useState(false);

  // Revamped Multi-Step Signup States
  const [signupStep, setSignupStep] = useState(1); // 1 | 2 | 3 | 4 (submitted pending screen)
  const [submittedAccountEmail, setSubmittedAccountEmail] = useState('');

  // Security Lockout State
  const [lockoutRemaining, setLockoutRemaining] = useState(0);

  // Temporary password flow states
  const [isChangingPassword, setIsChangingPassword] = useState(Boolean(initialChangePasswordEmail));
  const [tempUserEmail, setTempUserEmail] = useState(initialChangePasswordEmail || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [robloxUsername, setRobloxUsername] = useState('');
  const [selectedRankOption, setSelectedRankOption] = useState('Staff');
  const [customRankInput, setCustomRankInput] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);

  const chosenRank = selectedRankOption === 'Other / Custom Rank'
    ? (customRankInput.trim() || 'Staff')
    : selectedRankOption;

  // Live check if pending user got approved in Firebase while on confirmation screen
  const submittedUserRecord = useMemo(() => {
    if (!submittedAccountEmail) return null;
    const clean = submittedAccountEmail.toLowerCase().trim();
    return (users || []).find(u => (u.email || '').toLowerCase().trim() === clean) || null;
  }, [users, submittedAccountEmail]);

  const regPasswordStrength = useMemo(() => getPasswordStrength(password), [password]);
  const newPasswordStrength = useMemo(() => getPasswordStrength(newPassword), [newPassword]);

  // Check lockout on email change
  useEffect(() => {
    const t = setTimeout(() => {
      if (!email) {
        setLockoutRemaining(0);
        return;
      }
      const lk = getLockout(email);
      if (lk.lockedUntil && lk.lockedUntil > Date.now()) {
        setLockoutRemaining(Math.ceil((lk.lockedUntil - Date.now()) / 1000));
      } else {
        setLockoutRemaining(0);
      }
    }, 0);
    return () => clearTimeout(t);
  }, [email]);

  // Live lockout countdown timer
  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const t = setInterval(() => {
      setLockoutRemaining(prev => {
        if (prev <= 1) {
          clearInterval(t);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [lockoutRemaining]);

  const handleTabChange = (loginMode) => {
    setIsLogin(loginMode);
    setIsForgotPassword(false);
    setIsChangingPassword(false);
    setSignupStep(1);
    setError('');
    setSuccess('');
  };

  const handleNextSignupStep = () => {
    setError('');
    if (signupStep === 1) {
      if (!firstName.trim()) {
        setError('Please enter your first name.');
        return;
      }
      if (!robloxUsername.trim()) {
        setError('Please enter your Roblox username.');
        return;
      }
      if (selectedRankOption === 'Other / Custom Rank' && !customRankInput.trim()) {
        setError('Please enter your rank.');
        return;
      }
      setSignupStep(2);
      return;
    }
    if (signupStep === 2) {
      if (!email.trim() || !email.includes('@')) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!password || password.length < 8) {
        setError('Password must be at least 8 characters long for portal security.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please double-check.');
        return;
      }
      setSignupStep(3);
    }
  };

  const handleNewPasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!newPassword || newPassword.length < 8) {
      setError('Password must be at least 8 characters long for account security.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match. Please re-enter.');
      return;
    }

    setLoading(true);
    try {
      await completePasswordReset(tempUserEmail, newPassword);
      setSuccess('Password updated successfully! Welcome to Oxton Oportal.');
    } catch (err) {
      setError(err.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (isLogin && lockoutRemaining > 0) {
      setError(`Account is locked due to multiple failed login attempts. Try again in ${Math.floor(lockoutRemaining / 60)}:${String(lockoutRemaining % 60).padStart(2, '0')}.`);
      return;
    }

    setLoading(true);

    try {
      if (isForgotPassword) {
        if (!email) throw new Error('Please enter your email address.');
        await requestPasswordReset(email);
        setSuccess('Password reset request submitted. An administrator will review your request and issue a temporary password.');
        setIsForgotPassword(false);
      } else if (isLogin) {
        const cleanEmail = email.toLowerCase().trim();
        const lk = getLockout(cleanEmail);
        if (lk.lockedUntil && lk.lockedUntil > Date.now()) {
          const secs = Math.ceil((lk.lockedUntil - Date.now()) / 1000);
          setLockoutRemaining(secs);
          throw new Error(`Security lockout active: Please wait ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} before trying again.`);
        }

        try {
          const res = await login(cleanEmail, password, rememberMe);
          clearLockout(cleanEmail);
          if (res?.requiresPasswordChange) {
            setTempUserEmail(res.email || cleanEmail);
            setIsChangingPassword(true);
            setPassword('');
            setSuccess('Temporary password verified. Please choose your new permanent password below.');
          }
        } catch (loginErr) {
          if (loginErr.message === 'Incorrect password.') {
            const until = recordFailedAttempt(cleanEmail);
            if (until > 0) {
              const secs = Math.ceil((until - Date.now()) / 1000);
              setLockoutRemaining(secs);
              throw new Error('Security Lockout: 5 failed login attempts. This account is temporarily locked for 5 minutes.', { cause: loginErr });
            } else {
              const cur = getLockout(cleanEmail);
              const remaining = MAX_ATTEMPTS - (cur.attempts || 0);
              throw new Error(`Incorrect password. (${remaining} attempt${remaining === 1 ? '' : 's'} remaining before security lockout)`, { cause: loginErr });
            }
          }
          throw loginErr;
        }
      } else {
        if (!firstName.trim() || !robloxUsername.trim() || !email.trim() || !password) {
          throw new Error('Please complete all required registration fields.');
        }
        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters long for portal security.');
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        if (!acceptedPolicies) {
          throw new Error('Please confirm that you have reviewed Luma Airways policies before submitting.');
        }

        const cleanEmail = email.toLowerCase().trim();
        await signup({
          email: cleanEmail,
          password,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          robloxUsername: robloxUsername.replace(/^@+/, '').trim(),
          rank: chosenRank,
          department: chosenRank,
          policiesAccepted: acceptedPolicies,
        });
        setSubmittedAccountEmail(cleanEmail);
        setSignupStep(4);
        setPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getOlloSignupPrompt = () => {
    if (signupStep === 1) {
      return {
        mood: 'happy',
        title: "Hi, I'm Ollo!",
        text: "Let's get your Luma Airways staff request started. First, tell us who you are.",
      };
    }
    if (signupStep === 2) {
      return {
        mood: 'talking',
        title: 'Secure Your Login',
        text: 'Pick the email and password you will use to sign into Oxton Oportal.',
      };
    }
    if (signupStep === 3) {
      return {
        mood: 'idle',
        title: 'Final Check',
        text: 'Review your details and confirm the Luma Airways rules before sending for approval.',
      };
    }
    return {
      mood: 'excited',
      title: 'Application Sent!',
      text: "When an admin approves your account, I'll give you a quick tour on your first sign-in.",
    };
  };

  const olloGuide = getOlloSignupPrompt();

  return (
    <div style={styles.container}>
      <div className="glass-panel-glow login-card" style={{ ...styles.card, maxWidth: (!isLogin && !isForgotPassword && !isChangingPassword) ? '560px' : '480px' }}>
        {onBack && !isChangingPassword && (
          <button
            onClick={onBack}
            style={styles.backButton}
            type="button"
          >
            <ChevronLeft size={20} />
            Back to Portal
          </button>
        )}

        <div style={styles.logoSection}>
          <div style={styles.logoIconContainer}>
            <img src="./logo.png" alt="Oxton Logo" style={styles.logoIcon} />
          </div>
          <h1 style={styles.brandTitle}>Oxton Oportal</h1>
          <p style={styles.brandSubtitle}>Luma Airways Staff Portal</p>
        </div>

        {/* Temporary Password -> Set New Password Screen */}
        {isChangingPassword ? (
          <div>
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div style={styles.iconCircle}>
                <Key size={26} color="#3b82f6" />
              </div>
              <h2 style={{ fontSize: '1.4rem', fontWeight: '700', color: 'var(--color-text-main)', marginTop: '12px' }}>
                Create New Password
              </h2>
              <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginTop: '6px', lineHeight: '1.4' }}>
                You logged in with a temporary password for <strong>{tempUserEmail}</strong>. Please set a new permanent password for your account.
              </p>
            </div>

            {error && (
              <div style={styles.errorBanner}>
                <ShieldAlert size={18} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div style={styles.successBanner}>
                <CheckCircle size={18} style={{ flexShrink: 0 }} />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleNewPasswordSubmit} style={styles.form}>
              <div style={styles.inputWrapper}>
                <label style={styles.label}>New Permanent Password</label>
                <div style={{ ...styles.inputInnerWrapper, position: 'relative' }}>
                  <Lock size={16} style={styles.inputIcon} />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="input-field"
                    style={{ paddingLeft: '38px', paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    style={styles.eyeBtn}
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {newPassword && (
                  <div style={{ marginTop: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: '4px' }}>
                      <span style={{ color: '#9ca3af' }}>Strength:</span>
                      <span style={{ color: newPasswordStrength.color, fontWeight: '700' }}>{newPasswordStrength.label}</span>
                    </div>
                    <div style={{ width: '100%', height: '4px', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '2px', overflow: 'hidden' }}>
                      <div style={{ width: newPasswordStrength.pct, height: '100%', backgroundColor: newPasswordStrength.color, transition: 'all 0.3s ease' }} />
                    </div>
                  </div>
                )}
              </div>

              <div style={styles.inputWrapper}>
                <label style={styles.label}>Confirm New Password</label>
                <div style={{ ...styles.inputInnerWrapper, position: 'relative' }}>
                  <Lock size={16} style={styles.inputIcon} />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="input-field"
                    style={{ paddingLeft: '38px', paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    style={styles.eyeBtn}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary"
                style={styles.submitBtn}
              >
                {loading ? 'Updating Password...' : (
                  <span style={styles.btnContent}>
                    <CheckCircle size={18} />
                    Save New Password &amp; Enter Portal
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsChangingPassword(false);
                  setPassword('');
                  setError('');
                  setSuccess('');
                }}
                style={styles.subtleLinkBtn}
              >
                Back to Sign In
              </button>
            </form>
          </div>
        ) : (
          /* Standard Sign In / Revamped Multi-Step Register / Forgot Password View */
          <div>
            <div style={styles.tabContainer}>
              <button
                type="button"
                onClick={() => handleTabChange(true)}
                style={{
                  ...styles.tabButton,
                  borderBottomColor: (isLogin && !isForgotPassword) ? '#6366f1' : 'transparent',
                  color: (isLogin && !isForgotPassword) ? 'var(--color-text-main)' : 'var(--color-text-muted)',
                }}
              >
                <LogIn size={18} />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => handleTabChange(false)}
                style={{
                  ...styles.tabButton,
                  borderBottomColor: (!isLogin && !isForgotPassword) ? '#6366f1' : 'transparent',
                  color: (!isLogin && !isForgotPassword) ? 'var(--color-text-main)' : 'var(--color-text-muted)',
                }}
              >
                <UserPlus size={18} />
                Staff Sign Up
              </button>
            </div>

            {/* Lockout Security Banner */}
            {isLogin && lockoutRemaining > 0 && (
              <div style={{
                backgroundColor: 'rgba(239, 68, 68, 0.2)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                borderRadius: '8px',
                padding: '12px 14px',
                fontSize: '0.85rem',
                color: '#fca5a5',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '16px',
                lineHeight: '1.4'
              }}>
                <Clock size={20} style={{ flexShrink: 0, color: '#ef4444' }} />
                <div>
                  <strong>Security Lockout:</strong> Too many failed attempts. Login is paused for{' '}
                  <span style={{ fontWeight: '700', color: '#ffffff' }}>
                    {Math.floor(lockoutRemaining / 60)}:{String(lockoutRemaining % 60).padStart(2, '0')}
                  </span>.
                </div>
              </div>
            )}

            {error && (
              <div style={styles.errorBanner}>
                <ShieldAlert size={18} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div style={styles.successBanner}>
                <Award size={18} style={{ flexShrink: 0 }} />
                <span>{success}</span>
              </div>
            )}

            {isForgotPassword && (
              <div style={{ textAlign: 'center', marginBottom: '18px' }}>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--color-text-main)' }}>
                  Forgot Your Password?
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                  Enter your registered staff email. An administrator will review your request and issue a temporary login password.
                </p>
              </div>
            )}

            {/* REVAMPED SIGNUP FLOW */}
            {!isLogin && !isForgotPassword ? (
              <div>
                {/* Ollo Guide Banner */}
                <div className="signup-ollo-banner">
                  <div style={{ flexShrink: 0 }}>
                    <OlloAvatar size={58} mood={olloGuide.mood} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.94rem', color: 'var(--color-text-main)' }}>{olloGuide.title}</span>
                      <span className="ollo-scope-badge"><Sparkles size={10} /> Guide</span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--color-text-muted)', lineHeight: 1.4 }}>
                      {olloGuide.text}
                    </p>
                  </div>
                </div>

                {/* Progress Stepper (Steps 1-3) */}
                {signupStep <= 3 && (
                  <div className="signup-stepper">
                    {[
                      { num: 1, label: 'Identity' },
                      { num: 2, label: 'Security' },
                      { num: 3, label: 'Review' },
                    ].map((st) => {
                      const active = signupStep === st.num;
                      const done = signupStep > st.num;
                      return (
                        <div key={st.num} className={`signup-step-item ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}>
                          <span className="signup-step-circle">
                            {done ? <CheckCircle size={13} /> : st.num}
                          </span>
                          <span className="signup-step-label">{st.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {signupStep === 4 ? (
                  /* Submitted & Approval Status Screen */
                  <div className="signup-pending-card">
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
                      <span className={`signup-status-pill ${submittedUserRecord?.approved ? 'is-approved' : 'is-pending'}`}>
                        {submittedUserRecord?.approved ? <CheckCircle size={14} /> : <Clock size={14} />}
                        {submittedUserRecord?.approved ? 'Approved! Ready to Sign In' : 'Pending Admin Approval'}
                      </span>
                    </div>

                    <h3 style={{ margin: '0 0 6px 0', fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-text-main)', textAlign: 'center' }}>
                      {submittedUserRecord?.approved
                        ? 'Your Staff Account Is Active!'
                        : 'Request Submitted for Review'}
                    </h3>

                    <p style={{ margin: '0 0 16px 0', fontSize: '0.85rem', color: 'var(--color-text-muted)', textAlign: 'center', lineHeight: 1.5 }}>
                      {submittedUserRecord?.approved
                        ? 'An administrator has approved your account. Sign in below and Ollo will show you around the portal!'
                        : `We received your registration for ${submittedAccountEmail}. Once an administrator approves your request, sign in to start your Ollo portal tour.`}
                    </p>

                    <div className="signup-summary-box">
                      <div><span>Email</span><strong>{submittedAccountEmail}</strong></div>
                      <div><span>Roblox</span><strong>@{robloxUsername.replace(/^@+/, '') || submittedUserRecord?.robloxUsername}</strong></div>
                      <div><span>Rank</span><strong>{submittedUserRecord?.customRole || submittedUserRecord?.requestedRank || chosenRank}</strong></div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setEmail(submittedAccountEmail);
                          setIsLogin(true);
                          setSignupStep(1);
                          setError('');
                          setSuccess(submittedUserRecord?.approved
                            ? 'Account approved! Sign in below to begin your tour.'
                            : 'You can sign in as soon as an administrator approves your account.');
                        }}
                        className="btn-primary"
                        style={styles.submitBtn}
                      >
                        <LogIn size={17} />
                        <span style={{ marginLeft: '8px' }}>Go to Sign In</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} style={styles.form}>
                    {signupStep === 1 && (
                      <>
                        <div className="login-row" style={styles.row}>
                          <div style={styles.inputWrapper}>
                            <label style={styles.label}>First Name *</label>
                            <div style={styles.inputInnerWrapper}>
                              <User size={16} style={styles.inputIcon} />
                              <input
                                type="text"
                                required
                                value={firstName}
                                onChange={(e) => setFirstName(e.target.value)}
                                placeholder="Evan"
                                className="input-field"
                                style={{ paddingLeft: '38px' }}
                              />
                            </div>
                          </div>
                          <div style={styles.inputWrapper}>
                            <label style={styles.label}>Last Name <span style={styles.optionalLabel}>Optional</span></label>
                            <div style={styles.inputInnerWrapper}>
                              <User size={16} style={styles.inputIcon} />
                              <input
                                type="text"
                                value={lastName}
                                onChange={(e) => setLastName(e.target.value)}
                                placeholder="Optional"
                                className="input-field"
                                style={{ paddingLeft: '38px' }}
                              />
                            </div>
                          </div>
                        </div>

                        <div style={styles.inputWrapper}>
                          <label style={styles.label}>Roblox Username *</label>
                          <div style={styles.inputInnerWrapper}>
                            <Award size={16} style={styles.inputIcon} />
                            <input
                              type="text"
                              required
                              value={robloxUsername}
                              onChange={(e) => setRobloxUsername(e.target.value)}
                              placeholder="EvanOxton"
                              className="input-field"
                              style={{ paddingLeft: '38px' }}
                            />
                          </div>
                        </div>

                        <div style={styles.inputWrapper}>
                          <label style={styles.label}>Your Rank *</label>
                          <div style={styles.inputInnerWrapper}>
                            <Briefcase size={16} style={styles.inputIcon} />
                            <select
                              value={selectedRankOption}
                              onChange={(e) => setSelectedRankOption(e.target.value)}
                              className="input-field"
                              style={{ paddingLeft: '38px' }}
                            >
                              {RANK_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>{opt}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {selectedRankOption === 'Other / Custom Rank' && (
                          <div style={styles.inputWrapper}>
                            <label style={styles.label}>Enter Your Rank *</label>
                            <div style={styles.inputInnerWrapper}>
                              <Award size={16} style={styles.inputIcon} />
                              <input
                                type="text"
                                required
                                value={customRankInput}
                                onChange={(e) => setCustomRankInput(e.target.value)}
                                placeholder="e.g. Purser, First Officer, Security Lead"
                                className="input-field"
                                style={{ paddingLeft: '38px' }}
                              />
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleNextSignupStep}
                          className="btn-primary"
                          style={styles.submitBtn}
                        >
                          <span style={styles.btnContent}>
                            Continue to Account Security
                            <ChevronRight size={18} />
                          </span>
                        </button>
                      </>
                    )}

                    {signupStep === 2 && (
                      <>
                        <div style={styles.inputWrapper}>
                          <label style={styles.label}>Email Address *</label>
                          <div style={styles.inputInnerWrapper}>
                            <Mail size={16} style={styles.inputIcon} />
                            <input
                              type="email"
                              required
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="name@example.com"
                              className="input-field"
                              style={{ paddingLeft: '38px' }}
                            />
                          </div>
                        </div>

                        <div style={styles.inputWrapper}>
                          <label style={styles.label}>Create Password *</label>
                          <div style={{ ...styles.inputInnerWrapper, position: 'relative' }}>
                            <Key size={16} style={styles.inputIcon} />
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="At least 8 characters"
                              className="input-field"
                              style={{ paddingLeft: '38px', paddingRight: '40px' }}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              style={styles.eyeBtn}
                            >
                              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>

                          {password && (
                            <div style={{ marginTop: '6px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', marginBottom: '4px' }}>
                                <span style={{ color: '#9ca3af' }}>Password Strength:</span>
                                <span style={{ color: regPasswordStrength.color, fontWeight: '700' }}>{regPasswordStrength.label}</span>
                              </div>
                              <div style={{ width: '100%', height: '4px', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '2px', overflow: 'hidden' }}>
                                <div style={{ width: regPasswordStrength.pct, height: '100%', backgroundColor: regPasswordStrength.color, transition: 'all 0.3s ease' }} />
                              </div>
                            </div>
                          )}
                        </div>

                        <div style={styles.inputWrapper}>
                          <label style={styles.label}>Confirm Password *</label>
                          <div style={{ ...styles.inputInnerWrapper, position: 'relative' }}>
                            <Lock size={16} style={styles.inputIcon} />
                            <input
                              type={showRegConfirmPwd ? 'text' : 'password'}
                              required
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="Repeat password"
                              className="input-field"
                              style={{ paddingLeft: '38px', paddingRight: '40px' }}
                            />
                            <button
                              type="button"
                              onClick={() => setShowRegConfirmPwd(!showRegConfirmPwd)}
                              style={styles.eyeBtn}
                            >
                              {showRegConfirmPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                          <button
                            type="button"
                            onClick={() => { setError(''); setSignupStep(1); }}
                            className="btn-secondary"
                            style={{ height: '46px', padding: '0 16px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <ArrowLeft size={16} />
                            Back
                          </button>
                          <button
                            type="button"
                            onClick={handleNextSignupStep}
                            className="btn-primary"
                            style={{ ...styles.submitBtn, flex: 1, marginTop: 0, height: '46px' }}
                          >
                            <span style={styles.btnContent}>
                              Review Application
                              <ChevronRight size={18} />
                            </span>
                          </button>
                        </div>
                      </>
                    )}

                    {signupStep === 3 && (
                      <>
                        <div className="signup-summary-box">
                          <div><span>Name</span><strong>{`${firstName} ${lastName}`.trim()}</strong></div>
                          <div><span>Roblox</span><strong>@{robloxUsername.replace(/^@+/, '').trim()}</strong></div>
                          <div><span>Rank</span><strong>{chosenRank}</strong></div>
                          <div><span>Email</span><strong>{email.trim().toLowerCase()}</strong></div>
                        </div>

                        <div className="signup-policy-box">
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-text-main)' }}>
                              <ShieldCheck size={16} color="#818cf8" />
                              Luma Airways Staff Policies
                            </span>
                            <a
                              href={POLICIES_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', color: '#818cf8', textDecoration: 'none', fontWeight: 600 }}
                            >
                              Read Policies <ExternalLink size={12} />
                            </a>
                          </div>

                          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontSize: '0.82rem', color: 'var(--color-text-muted)', lineHeight: 1.45 }}>
                            <input
                              type="checkbox"
                              checked={acceptedPolicies}
                              onChange={(e) => setAcceptedPolicies(e.target.checked)}
                              style={{ marginTop: '3px', cursor: 'pointer', width: '16px', height: '16px', flexShrink: 0 }}
                            />
                            <span>
                              I confirm my Roblox details are accurate and agree to follow Luma Airways staff rules, confidentiality, and flight standards.
                            </span>
                          </label>
                        </div>

                        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
                          <button
                            type="button"
                            onClick={() => { setError(''); setSignupStep(2); }}
                            className="btn-secondary"
                            style={{ height: '48px', padding: '0 16px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <ArrowLeft size={16} />
                            Back
                          </button>
                          <button
                            type="submit"
                            disabled={loading || !acceptedPolicies}
                            className="btn-primary"
                            style={{
                              ...styles.submitBtn,
                              flex: 1,
                              marginTop: 0,
                              height: '48px',
                              opacity: (loading || !acceptedPolicies) ? 0.6 : 1,
                              cursor: (loading || !acceptedPolicies) ? 'not-allowed' : 'pointer',
                            }}
                          >
                            {loading ? 'Submitting Request...' : (
                              <span style={styles.btnContent}>
                                <CheckCircle size={18} />
                                Submit Staff Request
                              </span>
                            )}
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                )}
              </div>
            ) : (
              /* SIGN IN / FORGOT PASSWORD FORM */
              <form onSubmit={handleSubmit} style={styles.form}>
                <div style={styles.inputWrapper}>
                  <label style={styles.label}>Email Address</label>
                  <div style={styles.inputInnerWrapper}>
                    <Mail size={16} style={styles.inputIcon} />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="input-field"
                      style={{ paddingLeft: '38px' }}
                    />
                  </div>
                </div>

                {!isForgotPassword && (
                  <div style={styles.inputWrapper}>
                    <label style={styles.label}>Password</label>
                    <div style={{ ...styles.inputInnerWrapper, position: 'relative' }}>
                      <Key size={16} style={styles.inputIcon} />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="input-field"
                        style={{ paddingLeft: '38px', paddingRight: '40px' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={styles.eyeBtn}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                )}

                {isLogin && !isForgotPassword && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px', marginBottom: '4px' }}>
                    <input
                      type="checkbox"
                      id="rememberMe"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      style={{ cursor: 'pointer' }}
                    />
                    <label htmlFor="rememberMe" style={{ ...styles.label, cursor: 'pointer', margin: 0 }}>Remember Me</label>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || (isLogin && lockoutRemaining > 0)}
                  className="btn-primary"
                  style={{
                    ...styles.submitBtn,
                    opacity: (loading || (isLogin && lockoutRemaining > 0)) ? 0.6 : 1,
                    cursor: (loading || (isLogin && lockoutRemaining > 0)) ? 'not-allowed' : 'pointer'
                  }}
                >
                  {loading ? (
                    <div className="spinner-container" style={{ gap: '10px' }}>
                      <span className="spinner-pulse"></span>
                      <span className="spinner-ring"></span>
                      <span>Authenticating...</span>
                    </div>
                  ) : (
                    <span style={styles.btnContent}>
                      {isLogin && lockoutRemaining > 0 ? (
                        `Locked (${Math.floor(lockoutRemaining / 60)}:${String(lockoutRemaining % 60).padStart(2, '0')})`
                      ) : (
                        isForgotPassword ? 'Request Password Reset' : 'Log In to System'
                      )}
                    </span>
                  )}
                </button>

                {!isForgotPassword && isLogin && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(true);
                      setError('');
                      setSuccess('');
                    }}
                    style={styles.subtleLinkBtn}
                  >
                    Forgot Password?
                  </button>
                )}

                {isForgotPassword && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(false);
                      setError('');
                      setSuccess('');
                    }}
                    style={styles.subtleLinkBtn}
                  >
                    Back to Sign In
                  </button>
                )}
              </form>
            )}
          </div>
        )}
      </div>
      <div style={styles.versionText}>V{CURRENT_APP_VERSION}</div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    padding: '20px 14px 48px 14px',
    position: 'relative',
  },
  backButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    background: 'none',
    border: 'none',
    color: 'var(--color-text-muted)',
    fontSize: '0.9rem',
    cursor: 'pointer',
    marginBottom: '16px',
    padding: '0',
    transition: 'color 0.2s ease'
  },
  card: {
    width: '100%',
    maxWidth: '480px',
    padding: '32px 28px',
    transition: 'max-width 0.25s ease',
  },
  logoSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    marginBottom: '22px',
  },
  logoIconContainer: {
    width: '68px',
    height: '68px',
    borderRadius: '18px',
    background: 'rgba(99, 102, 241, 0.14)',
    border: '1px solid rgba(99, 102, 241, 0.28)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 0 22px rgba(99, 102, 241, 0.22)',
    marginBottom: '12px',
  },
  logoIcon: {
    width: '46px',
    height: '46px',
    objectFit: 'contain',
  },
  brandTitle: {
    fontSize: '1.75rem',
    fontWeight: '900',
    letterSpacing: '1.5px',
    color: 'var(--color-text-main)',
  },
  brandSubtitle: {
    fontSize: '0.85rem',
    color: 'var(--color-text-muted)',
    marginTop: '3px',
  },
  tabContainer: {
    display: 'flex',
    borderBottom: '1px solid var(--color-border)',
    marginBottom: '20px',
  },
  tabButton: {
    flex: 1,
    padding: '11px 0',
    background: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    fontSize: '0.92rem',
    fontWeight: '700',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    transition: 'color 0.2s ease, border-color 0.2s ease',
  },
  iconCircle: {
    width: '54px',
    height: '54px',
    borderRadius: '50%',
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    border: '1px solid rgba(59, 130, 246, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  row: {
    display: 'flex',
    gap: '12px',
  },
  inputWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    flex: 1,
  },
  label: {
    fontSize: '0.84rem',
    fontWeight: '600',
    color: 'var(--color-text-main)',
  },
  optionalLabel: {
    color: 'var(--color-text-muted)',
    fontSize: '0.74rem',
    fontWeight: '400',
    marginLeft: '4px',
  },
  inputInnerWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: '14px',
    color: 'var(--color-text-muted)',
    pointerEvents: 'none',
  },
  eyeBtn: {
    position: 'absolute',
    right: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'none',
    border: 'none',
    color: 'var(--color-text-muted)',
    cursor: 'pointer',
    padding: '4px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    padding: '12px 16px',
    borderRadius: '10px',
    marginTop: '6px',
    fontSize: '0.96rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '48px',
  },
  btnContent: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
  },
  subtleLinkBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--color-text-muted)',
    fontSize: '0.84rem',
    cursor: 'pointer',
    marginTop: '4px',
    textAlign: 'center',
  },
  errorBanner: {
    background: 'rgba(239, 68, 68, 0.14)',
    border: '1px solid rgba(239, 68, 68, 0.32)',
    borderRadius: '10px',
    padding: '11px 13px',
    fontSize: '0.84rem',
    color: '#fca5a5',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '14px',
    lineHeight: '1.4',
  },
  successBanner: {
    background: 'rgba(16, 185, 129, 0.14)',
    border: '1px solid rgba(16, 185, 129, 0.32)',
    borderRadius: '10px',
    padding: '11px 13px',
    fontSize: '0.84rem',
    color: '#6ee7b7',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '14px',
    lineHeight: '1.4',
  },
  versionText: {
    marginTop: '18px',
    color: 'var(--color-text-muted)',
    fontSize: '0.8rem',
    fontWeight: '600',
    letterSpacing: '1px',
  },
};
