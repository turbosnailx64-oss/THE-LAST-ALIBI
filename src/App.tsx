
import { useState } from 'react';
import { Shield, Search, Users, Fingerprint, ArrowRight, Copy, Skull } from 'lucide-react';
import { supabase } from './lib/supabase';

export default function App() {
  const [screen, setScreen] = useState('home');
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [createdCode, setCreatedCode] = useState('');
  const [players, setPlayers] = useState<any[]>([]);
  const [roomId, setRoomId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function getPlayerId() {
    let { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      session = data.session;
    }

    if (!session) throw new Error('Could not create player session.');
    return session.user.id;
  }

  async function createRoom() {
    if (playerName.trim().length < 2) {
      setMessage('Enter your name (at least 2 characters).');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      await getPlayerId();

      const { data, error } = await supabase.rpc('create_game_room', {
        p_player_name: playerName.trim()
      });

      if (error) throw error;

      const room = data?.[0];
      if (!room) throw new Error('Room was not created.');

      setCreatedCode(room.created_room_code);
setRoomId(room.created_room_id);
setScreen('lobby');
loadPlayers(room.created_room_id);
    } catch (error: any) {
      setMessage(error.message || 'Could not create room.');
    } finally {
      setBusy(false);
    }
  }

  async function joinRoom() {
    if (playerName.trim().length < 2) {
      setMessage('Enter your name (at least 2 characters).');
      return;
    }

    if (roomCode.trim().length !== 6) {
      setMessage('Enter a valid 6-character room code.');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      await getPlayerId();

      const { data, error } = await supabase.rpc('join_game_room', {
        p_room_code: roomCode.trim().toUpperCase(),
        p_player_name: playerName.trim()
      });

      if (error) throw error;

      const room = data?.[0];
      if (!room) throw new Error('Could not join room.');

      setCreatedCode(room.room_code);
      setRoomId(room.room_id);
      setScreen('lobby');
      loadPlayers(room.room_id);
    } catch (error: any) {
      setMessage(error.message || 'Could not join room.');
    } finally {
      setBusy(false);
    }
  }

  async function loadPlayers(id: string) {
  const { data, error } = await supabase
    .from('game_players')
    .select('player_name')
    .eq('room_id', id)
    .order('joined_at');

  if (error) {
    setMessage('Player list error: ' + error.message);
    return;
  }

  setPlayers(data || []);
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(createdCode);
      setMessage('Room code copied!');
    } catch {
      setMessage('Your room code is ' + createdCode);
    }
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
            <input
              value={playerName}
              onChange={e => setPlayerName(e.target.value)}
              placeholder="YOUR PLAYER NAME"
              maxLength={20}
            />
            <button className="primary" onClick={createRoom} disabled={busy}>
              <Users size={19} /> {busy ? 'CREATING...' : 'CREATE A ROOM'} <ArrowRight size={18} />
            </button>
            <div className="joinbox">
              <input
                value={roomCode}
                onChange={e => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="ENTER 6-CHARACTER CODE"
                maxLength={6}
              />
              <button className="secondary" onClick={joinRoom} disabled={busy}>
                {busy ? 'PLEASE WAIT...' : 'JOIN ROOM'}
              </button>
            </div>
            {message && <p className="notice">{message}</p>}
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
          <button className="secondary" onClick={copyCode}>
            <Copy size={17} /> COPY ROOM CODE
          </button>
          {message && <p className="notice">{message}</p>}
          <h3>PLAYERS IN ROOM ({players.length}/8)</h3>
          {players.map((player, index) => (
            <p key={index}>● {player.player_name}</p>
          ))}
          <p className="notice">Waiting for friends to join. Refreshing this page is not required yet.</p>
          <button className="textbutton" onClick={() => setScreen('home')}>← BACK TO HOME</button>
        </section>
      )}

      <footer>
        <span>THE LAST ALIBI © 2026</span>
        <span>EVERY SECRET LEAVES A TRACE.</span>
      </footer>
    </main>
  );
}
