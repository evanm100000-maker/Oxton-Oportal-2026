import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Sparkles, Compass, ArrowUpRight, RotateCcw, Moon } from 'lucide-react';
import OlloAvatar from './OlloAvatar';
import { askOllo } from '../utils/olloKnowledge';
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
  const msgIdCounter = useRef(0);
  const replyTimerRef = useRef(null);
  const moodTimerRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
      if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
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

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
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
                          <OlloAvatar size={36} mood={msg.mood || 'happy'} />
                        </div>
                      )}

                      <div
                        className={
                          isUser
                            ? 'ollo-bubble-user'
                            : msg.blocked
                              ? 'ollo-bubble-guardrail'
                              : 'ollo-bubble-bot'
                        }
                      >
                        {renderFormattedText(msg.text)}

                        {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
                            {msg.actions.map((act, idx) => (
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
