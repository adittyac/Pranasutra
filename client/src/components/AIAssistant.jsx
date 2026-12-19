import { useEffect, useRef, useState } from 'react';
import { api, fmtErr } from '../api.js';

const HINTS = {
  visitor: ['How do I book a health camp?', 'What does Prāṇasūtra mean?', 'What should I bring to a camp?'],
  patient: ['How do I book an appointment?', 'What should I bring to a camp?', 'How do I reschedule?'],
  doctor: ['How do I finalize a consultation?', 'How do no-shows work?', 'Remind me what to check before prescribing'],
  admin: ['How do I add a doctor safely?', 'What should I check in the audit log?', 'How do I read the stock alerts?'],
};

export default function AIAssistant({ role = 'visitor' }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([
    {
      role: 'assistant',
      content:
        'Hi, I am Prāṇa, your Prāṇasūtra assistant. Ask me how to use the platform or prepare for a health camp. I cannot give a diagnosis, and for an emergency please call 112 or 108.',
    },
  ]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState(true);
  const end = useRef(null);

  useEffect(() => {
    api('/ai/status').then((s) => setOn(s.enabled)).catch(() => {});
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [msgs, open]);

  const send = async (q) => {
    q = (q ?? text).trim();
    if (!q || busy) return;
    setText('');
    const history = msgs.slice(1).slice(-6).map(({ role: r, content }) => ({ role: r, content }));
    setMsgs((m) => [...m, { role: 'user', content: q }]);
    setBusy(true);
    try {
      const r = await api('/ai/chat', { method: 'POST', body: { message: q, history } });
      setMsgs((m) => [...m, { role: 'assistant', content: r.reply }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: 'assistant', content: fmtErr(e) }]);
    } finally {
      setBusy(false);
    }
  };

  const hints = HINTS[role] || HINTS.visitor;

  return (
    <>
      <button
        className="aifab noprint"
        onClick={() => setOpen(!open)}
        aria-label="Open Prāṇa AI assistant"
        aria-expanded={open}
      >
        {open ? '✕' : 'Prāṇa'}
      </button>
      {open && (
        <div className="aipanel noprint" role="dialog" aria-label="Prāṇa AI assistant">
          <div className="aih">
            Prāṇa
            <small>Prāṇasūtra AI assistant · not medical advice · chats are not stored</small>
          </div>
          <div className="aim">
            {msgs.map((m, i) => (
              <div key={i} className={'am ' + (m.role === 'user' ? 'u' : 'b')}>
                {m.content}
              </div>
            ))}
            {busy && <div className="am b">Thinking…</div>}
            <div ref={end} />
          </div>
          {on ? (
            <>
              {msgs.length === 1 && (
                <div className="aiq">
                  {hints.map((h) => (
                    <button key={h} type="button" onClick={() => send(h)}>
                      {h}
                    </button>
                  ))}
                </div>
              )}
              <form
                className="aif"
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
              >
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Ask Prāṇa…"
                  maxLength={1000}
                  aria-label="Message"
                />
                <button className="btn sm" disabled={busy}>
                  Send
                </button>
              </form>
              <small className="mut" style={{ padding: '0 12px 8px' }}>
                Do not type names, phone numbers or ID numbers.
              </small>
            </>
          ) : (
            <p className="mut" style={{ padding: 12 }}>
              Prāṇa has not been switched on by your administrator yet.
            </p>
          )}
        </div>
      )}
    </>
  );
}
