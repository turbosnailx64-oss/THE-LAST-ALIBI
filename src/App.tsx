import { useState } from 'react';
import { Shield, Search, Users, Fingerprint, ArrowRight, Copy, Skull } from 'lucide-react';

export default function App() {
  const [screen, setScreen] = useState('home');
  const [roomCode, setRoomCode] = useState('');
  const [createdCode, setCreatedCode] = useState('');

  function createRoom() {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setCreatedCode(code);
    setScreen('lobby');
  }

  function joinRoom() {
    if (roomCode.trim().length !== 6) {
      alert('Enter a valid 6-character room code.');
      return;
    }
    setScreen('joining');
  }

  return (
    <main className="app">
      <header className="topbar">
        <div className="brand"><Skull size={25} /> THE LAST ALIBI</div>
        <span className="status">CASE FILES / 001</span>
      </header>

      {screen === 'home' && (
        <section className="hero">
          <div className="eyebrow">A MULTIPLAYER MURDER MYSTERY</div>
          <div className="symbol"><Fingerprint size={58} /></div>
          <h1>EVERYONE HAS<br /><span>A SECRET.</span></h1>
          <p className="subtitle">ONE OF YOU IS A KILLER.</p>
          <p className="description">
            Trust no one. Investigate everything. Find the truth before the killer escapes.
          </p>

          <div className="actions">
            <button className="primary" onClick={createRoom}>
              <Users size={19} /> CREATE A ROOM <ArrowRight size={18} />
            </button>
            <div className="joinbox">
              <input
                value={roomCode}
                onChange={e => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="ENTER 6-DIGIT CODE"
                maxLength={6}
              />
              <button className="secondary" onClick={joinRoom}>
                JOIN ROOM
              </button>
            </div>
          </div>

          <div className="features">
            <div><Shield /><b>4–8 PLAYERS</b><small>Play with friends</small></div>
            <div><Search /><b>INVESTIGATE</b><small>Uncover evidence</small></div>
            <div><Fingerprint /><b>HIDDEN ROLES</b><small>Trust is dangerous</small></div>
          </div>
        </section>
      )}

      {screen === 'lobby' && (
        <section className="panel">
          <div className="eyebrow">PRIVATE GAME ROOM</div>
          <h1>THE <span>LOBBY</span></h1>
          <p>Share this code with your friends.</p>
          <div className="roomcode">{createdCode}</div>
          <button className="secondary" onClick={() => navigator.clipboard?.writeText(createdCode)}>
            <Copy size={17} /> COPY ROOM CODE
          </button>
          <p className="notice">Waiting for players. Multiplayer connection will be enabled when the Supabase backend is connected.</p>
          <button className="textbutton" onClick={() => setScreen('home')}>← BACK TO HOME</button>
        </section>
      )}

      {screen === 'joining' && (
        <section className="panel">
          <h1>ROOM <span>LOOKUP</span></h1>
          <p>Room code: {roomCode}</p>
          <p className="notice">Room verification will be available after the multiplayer backend is connected.</p>
          <button className="textbutton" onClick={() => setScreen('home')}>← BACK</button>
        </section>
      )}

      <footer>
        <span>THE LAST ALIBI © 2026</span>
        <span>EVERY SECRET LEAVES A TRACE.</span>
      </footer>
    </main>
  );
}
