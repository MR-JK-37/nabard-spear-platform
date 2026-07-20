import { useState, useRef, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { chatApi } from '../../services/api';

export default function Chatbot() {
  const { t } = useLanguage();
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hello! I\'m your financial assistant. I can help you understand your cash flow, SPEAR score, and loan eligibility. Ask me anything about your finances!' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEnd = useRef(null);

  const suggestions = [
    "How's my cash flow this month?",
    "Why is my risk flag what it is?",
    "What can I do to improve my score?",
    "Am I eligible for a loan?",
    "Explain my SPEAR score breakdown",
  ];

  useEffect(() => {
    messagesEnd.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function sendMessage(msg) {
    const text = msg || input.trim();
    if (!text) return;

    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setInput('');
    setLoading(true);

    try {
      const response = await chatApi.send(text);
      setMessages(prev => [...prev, { role: 'assistant', content: response.reply, model: response.model }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `Sorry, I encountered an error: ${err.message}. Please try again.`, isError: true }]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">{t('nav.chatbot')}</h1>
      </div>

      <div className="chat-container">
        <div className="chat-messages">
          {messages.map((m, i) => (
            <div key={i} className={`chat-message ${m.role}`} style={m.isError ? { background: 'var(--color-risk-high-bg)' } : {}}>
              {m.content}
              {m.model && (
                <div style={{ fontSize: 'var(--font-size-xs)', opacity: 0.5, marginTop: 4 }}>
                  via {m.model}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="chat-message assistant" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }}></div>
              Thinking...
            </div>
          )}
          <div ref={messagesEnd} />
        </div>

        {messages.length <= 1 && (
          <div className="chat-suggestions">
            {suggestions.map((s, i) => (
              <button key={i} className="chat-suggestion" onClick={() => sendMessage(s)}>{s}</button>
            ))}
          </div>
        )}

        <div className="chat-input-bar">
          <input className="chat-input" value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown} placeholder={t('enterprise.chatPlaceholder')} disabled={loading} />
          <button className="btn btn-primary" onClick={() => sendMessage()} disabled={loading || !input.trim()}>Send</button>
        </div>
      </div>
    </div>
  );
}
