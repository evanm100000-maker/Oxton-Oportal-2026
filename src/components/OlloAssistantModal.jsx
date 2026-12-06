import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Sparkles, Compass, ArrowUpRight, RotateCcw, Moon, MessageSquarePlus, Star, CheckCircle2, Volume2, VolumeX } from 'lucide-react';
import { ref, push } from 'firebase/database';
import { db } from '../firebase';
import { CURRENT_APP_VERSION } from '../utils/versionUtils';
import OlloAvatar from './OlloAvatar';
import { askOllo } from '../utils/olloKnowledge';
import { speakOlloText, stopOlloSpeech, isSpeechSupported } from '../utils/olloSpeech';
import { useApp } from '../context/AppContext';

const STARTER_PROMPTS = [
  'When is the next flight?',
  'How do I appeal my C4B?',
  "What's my flight quota?",
  'What time is it in UTC?',
  'Do I have any pending tasks?',
  'How do I report a staff member?',
  'How do I request an LOA?',
  'Where are Luma policies?',
];

function renderFormattedText(text) {
  if (!text) return null;
  const lines = String(text).split('\n');
  return lines.map((line, lineIdx) => {
    const tokens = [];
    let remaining = line;
    let keyCounter = 0;

    while (remaining.length > 0) {
      const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
      const italicMatch = remaining.match(/\*([^*]+?)\*/);

      let nextMatch = null;
      let type = null;
      if (boldMatch && (!italicMatch || boldMatch.index <= italicMatch.index)) {
        nextMatch = boldMatch;
        type = 'bold';
      } else if (italicMatch) {
        nextMatch = italicMatch;
        type = 'italic';
      }

      if (!nextMatch) {
        tokens.push(<span key={`t-${lineIdx}-${keyCounter}`}>{remaining}</span>);
        break;
      }

      if (nextMatch.index > 0) {
        tokens.push(
          <span key={`t-${lineIdx}-${keyCounter++}`}>
            {remaining.slice(0, nextMatch.index)}
          </span>
        );
      }

      if (type === 'bold') {
        tokens.push(
          <strong key={`b-${lineIdx}-${keyCounter++}`} style={{ color: 'var(--color-text-main)', fontWeight: 700 }}>
            {nextMatch[1]}
          </strong>
        );
      } else {
        tokens.push(
          <em key={`i-${lineIdx}-${keyCounter++}`} style={{ opacity: 0.9 }}>
            {nextMatch[1]}
          </em>
        );
      }

      remaining = remaining.slice(nextMatch.index + nextMatch[0].length);
    }

    return (
      <div
        key={`line-${lineIdx}`}
        style={{
          minHeight: line.trim() === '' ? '8px' : undefined,
          lineHeight: 1.5,
        }}
      >
        {tokens}
      </div>
    );
  });
}

export default function OlloAssistantModal({
  isOpen,
  onClose,
  onNavigateTab,
  onReplayTour,
  userCompletedFlights = 0,
}) {
  const appCtx = useApp();
  const firstName = appCtx.currentUser?.firstName || 'there';
  const isOlloDisabled = appCtx.pageConfig?.ollo === false;

  const [messages, setMessages] = useState(() => [
    {
      id: 'ollo-welcome',
      sender: 'ollo',
      mood: 'happy',
      text: `Hi **${firstName}**! I'm **Ollo**. Ask me about upcoming Luma Airways flights, quotas, consequences or appealing a sanction (like a **C4B**), policies, or the current time & date.`,
      actions: [
        { label: 'Take Portal Tour', replayTour: true },
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [avatarMood, setAvatarMood] = useState('happy');
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState('General');
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackStatus, setFeedbackStatus] = useState(null); // null | 'success' | 'error'
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const msgIdCounter = useRef(0);
  const replyTimerRef = useRef(null);
  const moodTimerRef = useRef(null);
  const feedbackCloseTimerRef = useRef(null);
  const cancelSpeechRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
      if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
      if (feedbackCloseTimerRef.current) clearTimeout(feedbackCloseTimerRef.current);
      if (cancelSpeechRef.current) cancelSpeechRef.current();
      stopOlloSpeech();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (cancelSpeechRef.current) {
        cancelSpeechRef.current();
        cancelSpeechRef.current = null;
      }
      stopOlloSpeech();
      return;
    }
    const t = setTimeout(() => {
      inputRef.current?.focus();
    }, 120);
    return () => clearTimeout(t);
  }, [isOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking, isOpen]);

  const sendQuestion = (questionText) => {
    const trimmed = (questionText || '').trim();
    if (!trimmed || isThinking) return;

    if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
    if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
    if (cancelSpeechRef.current) {
      cancelSpeechRef.current();
      cancelSpeechRef.current = null;
    }
    stopOlloSpeech();
    setSpeakingMsgId(null);

    msgIdCounter.current += 1;
    const userMsg = {
      id: `u-${msgIdCounter.current}`,
      sender: 'user',
      text: trimmed,
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);
    setAvatarMood('thinking');

    replyTimerRef.current = setTimeout(() => {
      replyTimerRef.current = null;
      const reply = askOllo(trimmed, {
        ...appCtx,
        userCompletedFlights,
      });

      msgIdCounter.current += 1;
      const olloMsg = {
        id: `o-${msgIdCounter.current}`,
        sender: 'ollo',
        mood: reply.mood || 'talking',
        text: reply.text,
        actions: reply.actions || [],
        blocked: Boolean(reply.blocked),
      };

      setMessages(prev => [...prev, olloMsg]);
      setAvatarMood(reply.mood || 'talking');
      setIsThinking(false);

      moodTimerRef.current = setTimeout(() => {
        moodTimerRef.current = null;
        setAvatarMood(reply.blocked ? 'idle' : 'happy');
      }, 2800);
    }, 2000);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuestion(input);
  };

  const handleActionClick = (action) => {
    if (action.prompt) {
      sendQuestion(action.prompt);
      return;
    }
    if (action.replayTour && onReplayTour) {
      onClose();
      onReplayTour();
      return;
    }
    if (action.tab && onNavigateTab) {
      onNavigateTab(action.tab);
      onClose();
    }
  };

  const handleResetChat = () => {
    if (replyTimerRef.current) {
      clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    if (moodTimerRef.current) {
      clearTimeout(moodTimerRef.current);
      moodTimerRef.current = null;
    }
    if (cancelSpeechRef.current) {
      cancelSpeechRef.current();
      cancelSpeechRef.current = null;
    }
    stopOlloSpeech();
    setSpeakingMsgId(null);
    setIsThinking(false);
    msgIdCounter.current += 1;
    setMessages([
      {
        id: `ollo-reset-${msgIdCounter.current}`,
        sender: 'ollo',
        mood: 'happy',
        text: `Fresh chat ready, **${firstName}**! Ask me anything about **Luma Airways**, **Oxton Oportal**, or the **time & date**.`,
        actions: [{ label: 'Take Portal Tour', replayTour: true }],
      },
    ]);
    setAvatarMood('happy');
  };

  const handleSpeakMessage = (msg) => {
    if (cancelSpeechRef.current) {
      cancelSpeechRef.current();
      cancelSpeechRef.current = null;
    }

    if (speakingMsgId === msg.id) {
      stopOlloSpeech();
      setSpeakingMsgId(null);
      setAvatarMood(msg.blocked ? 'idle' : 'happy');
      return;
    }

    setSpeakingMsgId(msg.id);
    setAvatarMood('talking');

    cancelSpeechRef.current = speakOlloText(msg.text, {
      onStart: () => {
        setSpeakingMsgId(msg.id);
        setAvatarMood('talking');
      },
      onEnd: () => {
        cancelSpeechRef.current = null;
        setSpeakingMsgId(null);
        setAvatarMood(msg.blocked ? 'idle' : 'happy');
      },
      onError: () => {
        cancelSpeechRef.current = null;
        setSpeakingMsgId(null);
        setAvatarMood(msg.blocked ? 'idle' : 'happy');
      },
    });
  };

  const handleToggleFeedback = () => {
    if (feedbackCloseTimerRef.current) {
      clearTimeout(feedbackCloseTimerRef.current);
      feedbackCloseTimerRef.current = null;
    }
    setFeedbackStatus(null);
    setShowFeedback(prev => !prev);
  };

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    const trimmed = feedbackText.trim();
    if (!trimmed || feedbackSubmitting) return;

    setFeedbackSubmitting(true);
    setFeedbackStatus(null);

    const lastUserMessage = [...messages].reverse().find(m => m.sender === 'user')?.text || '';
    const fullName = `${appCtx.currentUser?.firstName || ''} ${appCtx.currentUser?.lastName || ''}`.trim() || 'Staff Member';

    try {
      await push(ref(db, 'olloFeedback'), {
        message: trimmed,
        rating: feedbackRating,
        category: feedbackCategory,
        userName: fullName,
        userEmail: appCtx.currentUser?.email || '',
        userRole: appCtx.currentUser?.role || '',
        lastUserQuestion: lastUserMessage,
        appVersion: CURRENT_APP_VERSION,
        createdAt: new Date().toISOString(),
        timestamp: Date.now(),
      });

      setFeedbackText('');
      setFeedbackCategory('General');
      setFeedbackRating(5);
      setFeedbackStatus('success');
      setAvatarMood('excited');

      feedbackCloseTimerRef.current = setTimeout(() => {
        feedbackCloseTimerRef.current = null;
        setShowFeedback(false);
        setFeedbackStatus(null);
        setAvatarMood(isOlloDisabled ? 'sleeping' : 'happy');
      }, 1500);
    } catch (err) {
      console.error('Failed to save Ollo feedback:', err);
      setFeedbackStatus('error');
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <AnimatePresence>
      <div
        className="ollo-modal-backdrop"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Ask Ollo Assistant"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="glass-panel-glow ollo-modal-card"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="ollo-modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
              <div className="ollo-header-avatar-wrap">
                <OlloAvatar size={54} mood={isOlloDisabled ? 'sleeping' : avatarMood} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-text-main)' }}>
                    Ollo
                  </h2>
                  <span className="ollo-scope-badge">
                    {isOlloDisabled ? <Moon size={11} /> : <Sparkles size={11} />}
                    {isOlloDisabled ? 'Resting' : 'Oxton & Luma'}
                  </span>
                  {!isOlloDisabled && <span className="ollo-online-dot" title="Ready" />}
                </div>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                  {isOlloDisabled ? 'Offline right now' : 'Flights, sanctions & appeals, policies, and live time'}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <button
                type="button"
                onClick={handleToggleFeedback}
                className={`btn-secondary ollo-icon-btn ${showFeedback ? 'ollo-feedback-trigger-active' : ''}`}
                title="Leave feedback on Ollo"
                style={{ width: 'auto', padding: '0 10px', gap: '5px', fontSize: '0.78rem' }}
              >
                <MessageSquarePlus size={14} color="#38bdf8" />
                <span className="ollo-hide-xs">Feedback</span>
              </button>
              {!isOlloDisabled && (
                <>
                  <button
                    type="button"
                    onClick={() => { onClose(); onReplayTour?.(); }}
                    className="btn-secondary ollo-icon-btn"
                    title="Start Portal Tour"
                    style={{ width: 'auto', padding: '0 10px', gap: '5px', fontSize: '0.78rem' }}
                  >
                    <Compass size={14} color="#818cf8" />
                    <span className="ollo-hide-xs">Tour</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetChat}
                    className="btn-secondary ollo-icon-btn"
                    title="Clear conversation"
                  >
                    <RotateCcw size={15} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary ollo-icon-btn"
                title="Close"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <AnimatePresence>
            {showFeedback && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="ollo-feedback-panel"
              >
                {feedbackStatus === 'success' ? (
                  <div className="ollo-feedback-success">
                    <CheckCircle2 size={20} color="#10b981" />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-main)' }}>
                        Thanks for your feedback!
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                        Your note has been saved for the team to review.
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitFeedback} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-text-main)' }}>
                        Leave Feedback on Ollo
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} aria-label="Rating">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setFeedbackRating(star)}
                            className="ollo-star-btn"
                            title={`${star} star${star > 1 ? 's' : ''}`}
                            aria-label={`Rate ${star} out of 5`}
                          >
                            <Star
                              size={15}
                              fill={star <= feedbackRating ? '#fbbf24' : 'transparent'}
                              color={star <= feedbackRating ? '#fbbf24' : 'var(--color-text-muted)'}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {['General', 'Helpful', 'Wrong Answer', 'Feature Idea', 'Bug'].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setFeedbackCategory(cat)}
                          className={`ollo-feedback-cat ${feedbackCategory === cat ? 'is-selected' : ''}`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <textarea
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      placeholder="What did Ollo handle well, get wrong, or what should we add?"
                      maxLength={800}
                      rows={3}
                      className="input-field"
                      style={{ width: '100%', resize: 'vertical', fontSize: '0.85rem', padding: '10px 12px', borderRadius: '10px' }}
                    />

                    {feedbackStatus === 'error' && (
                      <div style={{ fontSize: '0.78rem', color: '#f87171', fontWeight: 600 }}>
                        Could not save feedback right now. Please try again.
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                        {feedbackText.length}/800
                      </span>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={handleToggleFeedback}
                          className="btn-secondary"
                          style={{ padding: '7px 12px', fontSize: '0.8rem', borderRadius: '9px' }}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={!feedbackText.trim() || feedbackSubmitting}
                          className="btn-primary"
                          style={{
                            padding: '7px 14px',
                            fontSize: '0.8rem',
                            borderRadius: '9px',
                            opacity: !feedbackText.trim() || feedbackSubmitting ? 0.55 : 1,
                            cursor: !feedbackText.trim() || feedbackSubmitting ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {feedbackSubmitting ? 'Sending...' : 'Send Feedback'}
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {isOlloDisabled ? (
            /* Sleeping Ollo Screen when disabled via Page Access Toggles */
            <div className="ollo-sleep-stage">
              <div className="ollo-sleep-avatar-glow">
                <OlloAvatar size={148} mood="sleeping" />
              </div>

              <div style={{ textAlign: 'center', maxWidth: '380px' }}>
                <div className="ollo-sleep-pill">
                  <Moon size={12} />
                  <span>Assistant Paused</span>
                </div>
                <h3 style={{ margin: '10px 0 6px 0', fontSize: '1.32rem', fontWeight: 800, color: 'var(--color-text-main)' }}>
                  Ollo is currently asleep,
                </h3>
                <p style={{ margin: 0, fontSize: '0.98rem', color: 'var(--color-text-muted)', lineHeight: 1.5, fontWeight: 600 }}>
                  Check back soon!
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="btn-secondary"
                style={{ padding: '9px 22px', borderRadius: '10px', fontSize: '0.88rem', fontWeight: 600 }}
              >
                Close
              </button>
            </div>
          ) : (
            <>
              {/* Scrolling Starter Question Marquee */}
              <div className="ollo-chips-bar">
                <div className="ollo-chips-track">
                  {[...STARTER_PROMPTS, ...STARTER_PROMPTS].map((prompt, idx) => (
                    <button
                      key={`${prompt}-${idx}`}
                      type="button"
                      onClick={() => sendQuestion(prompt)}
                      className="ollo-prompt-chip"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Messages */}
              <div className="ollo-chat-scroll">
                {messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div
                      key={msg.id}
                      style={{
                        display: 'flex',
                        justifyContent: isUser ? 'flex-end' : 'flex-start',
                        alignItems: 'flex-end',
                        gap: '10px',
                      }}
                    >
                      {!isUser && (
                        <div style={{ flexShrink: 0, marginBottom: '2px' }}>
                          <OlloAvatar
                            size={36}
                            mood={speakingMsgId === msg.id ? 'talking' : (msg.mood || 'happy')}
                          />
                        </div>
                      )}

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isUser ? 'flex-end' : 'flex-start',
                          maxWidth: isUser ? '82%' : '86%',
                        }}
                      >
                        <div
                          className={
                            isUser
                              ? 'ollo-bubble-user'
                              : msg.blocked
                                ? 'ollo-bubble-guardrail'
                                : 'ollo-bubble-bot'
                          }
                          style={{ maxWidth: '100%' }}
                        >
                          {renderFormattedText(msg.text)}

                          {!isUser && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginTop: '10px' }}>
                              {isSpeechSupported() && (
                                <button
                                  type="button"
                                  onClick={() => handleSpeakMessage(msg)}
                                  className={`ollo-speak-pill ${speakingMsgId === msg.id ? 'is-speaking' : ''}`}
                                  title={speakingMsgId === msg.id ? 'Stop speaking' : 'Listen to Ollo'}
                                >
                                  {speakingMsgId === msg.id ? <VolumeX size={13} /> : <Volume2 size={13} />}
                                  <span>{speakingMsgId === msg.id ? 'Stop' : 'Speak'}</span>
                                </button>
                              )}
                              {Array.isArray(msg.actions) && msg.actions.map((act, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => handleActionClick(act)}
                                  className="ollo-action-pill"
                                >
                                  <span>{act.label}</span>
                                  <ArrowUpRight size={13} />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {!isUser && msg.id.startsWith('o-') && (
                          <span className="ollo-mistake-disclaimer">
                            Ollo may make mistakes.
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isThinking && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }} aria-live="polite">
                    <OlloAvatar size={36} mood="thinking" />
                    <div className="ollo-bubble-bot ollo-thinking-bubble">
                      <span>Thinking</span>
                      <span className="ollo-thinking-dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <form onSubmit={handleSubmit} className="ollo-input-form">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask Ollo"
                  className="input-field ollo-chat-input"
                  style={{ flex: 1, padding: '12px 16px', fontSize: '0.94rem', borderRadius: '12px' }}
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isThinking}
                  className="btn-primary ollo-send-btn"
                  title="Send message"
                  aria-label="Send message"
                  style={{
                    opacity: !input.trim() || isThinking ? 0.5 : 1,
                    cursor: !input.trim() || isThinking ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Send size={18} />
                </button>
              </form>
            </>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
