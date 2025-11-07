import React, { useEffect, useState } from 'react';
import io from 'socket.io-client';
import './App.css';

function escapeHtml(s) {
  if (typeof s !== 'string') return '';
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

export default function App() {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [username, setUsername] = useState('');
  const [tempName, setTempName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  const socket = io(API_URL, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
  });


  useEffect(() => {
    const saved = localStorage.getItem('username');
    if (saved) setUsername(saved);
  }, []);


  async function loadMessages() {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/messages`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      data.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      setMessages(data);
    } catch (err) {
      setError('Не вдалося завантажити повідомлення: ' + err.message);
    } finally {
      setLoading(false);
    }
  }


  useEffect(() => {
    loadMessages();
    socket.on('newMessage', (msg) => {
      setMessages(prev => [...prev, msg]);
    });
    return () => socket.off('newMessage');
  }, []);


  async function handleSend(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    if (!username.trim()) {
      setError('Спочатку введіть ім’я!');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, username }),
      });
      if (!res.ok) {
        const ebody = await res.json().catch(() => null);
        throw new Error(ebody?.error || `HTTP ${res.status}`);
      }
      setText('');
    } catch (err) {
      setError('Не вдалося надіслати: ' + err.message);
    }
  }


  function saveName() {
    const trimmed = tempName.trim();
    if (!trimmed) return;
    localStorage.setItem('username', trimmed);
    setUsername(trimmed);
  }


  function handleChangeName() {
    localStorage.removeItem('username');
    setUsername('');
    setTempName('');
  }


  if (!username) {
    return (
      <div className="container">
        <h1>Міні-чат</h1>
        <div className="username-setup">
          <h2>Введіть своє ім’я, щоб почати чат</h2>
          <input
            type="text"
            placeholder="Введіть ім’я..."
            value={tempName}
            onChange={e => setTempName(e.target.value)}
          />
          <button onClick={saveName}>Зберегти ім’я</button>
        </div>
      </div>
    );
  }


  return (
    <div className="container">
      <h1>Міні-чат</h1>

      <div className="chat-window">
        <div className="info">
          Ваше ім’я: <b>{username}</b>{' '}
          <button className="small-btn" onClick={handleChangeName}>
            Змінити ім’я
          </button>
        </div>

        {loading && <div className="info">Завантаження...</div>}
        {error && <div className="error">{error}</div>}

        <div className="messages" id="messages">
          {messages.length === 0 && !loading ? (
            <div className="info">Немає повідомлень</div>
          ) : (
            messages.map((m) => (
              <div
                className={`message ${m.username === username ? 'own' : ''}`}
                key={m.id}
              >
                <div className="meta">
                  <b>{escapeHtml(m.username)}</b>
                  <span className="time">
                    {' '}— {new Date(m.createdAt).toLocaleTimeString()}
                  </span>
                </div>
                <div
                  className="text"
                  dangerouslySetInnerHTML={{ __html: escapeHtml(m.text) }}
                />
              </div>
            ))
          )}
        </div>

        <form className="send-form" onSubmit={handleSend}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Напишіть повідомлення..."
            maxLength={2000}
          />
          <button type="submit">Надіслати</button>
        </form>
      </div>
    </div>
  );
}
