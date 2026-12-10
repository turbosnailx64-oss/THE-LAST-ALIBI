import { useEffect, useState } from 'react';
import {
  Shield, Search, Users, Fingerprint, ArrowRight,
  Copy, Skull, CheckCircle, Circle
} from 'lucide-react';
import { supabase } from './lib/supabase';

type Player = {
  player_name: string;
  player_id: string;
  is_ready: boolean;
};

export default function App() {
  const [screen, setScreen] = useState('home');
  const [showIntro, setShowIntro] = useState(true);
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [createdCode, setCreatedCode] = useState('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [roomId, setRoomId] = useState('');
  const [myPlayerId, setMyPlayerId] = useState('');
  const [hostId, setHostId] = useState('');
  const [busy, setBusy] = useState(false);
  const [readyBusy, setReadyBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [myRole, setMyRole] = useState('');
const [caseData, setCaseData] = useState<any>(null);
  const [myPrivateData, setMyPrivateData] = useState<any>(null);
  const [developerEmail, setDeveloperEmail] = useState('');
const [developerPassword, setDeveloperPassword] = useState('');
const [developerCode, setDeveloperCode] = useState('');
  const [developerBusy, setDeveloperBusy] = useState(false);
const [developerVerified, setDeveloperVerified] = useState(false);
const [soloRoles, setSoloRoles] = useState<{ name: string; role: string }[]>([]);
const [soloCase, setSoloCase] = useState<any>(null);
const [selectedSuspect, setSelectedSuspect] = useState<number | null>(null); 
const [investigationNotes, setInvestigationNotes] = useState('');
  useEffect(() => {
  const timer = window.setTimeout(() => {
    setShowIntro(false);
  }, 2200);

  return () => window.clearTimeout(timer);
}, []);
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

  async function loadPlayers(id: string) {
    const { data, error } = await supabase
      .from('game_players')
      .select('player_name, player_id, is_ready')
      .eq('room_id', id)
      .order('joined_at');

    if (error) {
      setMessage('Player list error: ' + error.message);
      return;
    }

    setPlayers(data || []);
  }

  async function loadRoom(id: string) {
    const { data, error } = await supabase
      .from('game_rooms')
      .select('host_id')
      .eq('id', id)
      .single();

    if (error) {
      setMessage('Room error: ' + error.message);
      return;
    }

    setHostId(data.host_id);
    await loadPlayers(id);
  }

async function loadMyRole(id: string) {
  const { data, error } = await supabase.rpc('get_my_role', {
    p_room_id: id
  });

  if (error) {
    setMessage('Private role error: ' + error.message);
    return;
  }

  const role = data?.[0];

    if (role) {
    setMyRole(role.role_name);
    setMyPrivateData(role.private_data);
    }
}

async function loadCase(id: string) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await supabase
      .from('game_rooms')
      .select('case_title, case_location, case_image, case_intro, victim_name, discovery_time')
      .eq('id', id)
      .single();

    if (error) {
      setMessage('Case loading error: ' + error.message);
      return;
    }

    if (data?.case_title) {
      setCaseData(data);
      setScreen('case');
      return;
    }

    await new Promise(resolve => setTimeout(resolve, 700));
  }

  setMessage('The crime scene is not ready yet. Please wait.');
}
    useEffect(() => {
    if (!roomId) return;

    const channel = supabase
      .channel('room-' + roomId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'game_players',
          filter: 'room_id=eq.' + roomId
        },
        () => {
          loadPlayers(roomId);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'game_rooms',
          filter: 'id=eq.' + roomId
        },
                async (payload) => {
          if (payload.new.status === 'playing') {
            await loadCase(roomId);
            await loadMyRole(roomId);
          }
                }
      )
      .subscribe();

    loadPlayers(roomId);

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  async function createRoom() {
    if (playerName.trim().length < 2) {
      setMessage('Enter your name (at least 2 characters).');
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const playerId = await getPlayerId();

      const { data, error } = await supabase.rpc('create_game_room', {
        p_player_name: playerName.trim()
      });

      if (error) throw error;

      const room = data?.[0];
      if (!room) throw new Error('Room was not created.');

      setMyPlayerId(playerId);
      setCreatedCode(room.created_room_code);
      setRoomId(room.created_room_id);
      setScreen('lobby');
      await loadRoom(room.created_room_id);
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
      const playerId = await getPlayerId();

      const { data, error } = await supabase.rpc('join_game_room', {
        p_room_code: roomCode.trim().toUpperCase(),
        p_player_name: playerName.trim()
      });

      if (error) throw error;

      const room = data?.[0];
      if (!room) throw new Error('Could not join room.');

      setMyPlayerId(playerId);
      setCreatedCode(room.room_code);
      setRoomId(room.room_id);
      setScreen('lobby');
      await loadRoom(room.room_id);
    } catch (error: any) {
      setMessage(error.message || 'Could not join room.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleReady() {
    if (!roomId || readyBusy) return;

    const me = players.find(p => p.player_id === myPlayerId);
    if (!me) return;

    setReadyBusy(true);
    setMessage('');

    try {
      const { error } = await supabase.rpc('set_player_ready', {
        p_room_id: roomId,
        p_is_ready: !me.is_ready
      });

      if (error) throw error;
      await loadPlayers(roomId);
    } catch (error: any) {
      setMessage(error.message || 'Could not update ready status.');
    } finally {
      setReadyBusy(false);
    }
  }
async function startGame() {
  if (!roomId || !isHost || busy) return;

  setBusy(true);
  setMessage('');

  try {
    const { error } = await supabase.rpc('start_game', {
      p_room_id: roomId
    });

    if (error) throw error;

    const { error: caseError } = await supabase.rpc('assign_random_case', {
      p_room_id: roomId
    });

    if (caseError) throw caseError;

    await loadCase(roomId);
    await loadMyRole(roomId);
  } catch (error: any) {
    setMessage(error.message || 'Could not start game.');
  } finally {
    setBusy(false);
  }
}
  function startSoloTest() {
    const testPlayers = [
      { name: 'YOU — HOST', role: 'Killer' },
      { name: 'AI PLAYER 01', role: 'Detective' },
      { name: 'AI PLAYER 02', role: 'Witness' },
      { name: 'AI PLAYER 03', role: 'Forensic Expert' }
    ];

    for (let i = testPlayers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [testPlayers[i], testPlayers[j]] = [testPlayers[j], testPlayers[i]];
    }

    setSoloRoles(testPlayers);
   setMessage('Roles assigned. Crime scene incoming...');
setTimeout(() => {
  startSoloCase();
}, 5000);
    setMessage('Random roles assigned successfully.');
  }
  
function startSoloCase() {
  const cases = [
    {
      title: 'THE BLACKWOOD MANOR MURDER',
      location: 'Blackwood Manor — Kerala',
      victim: 'Edward Blackwood',
      summary: 'A wealthy estate owner is discovered dead inside his locked study. A broken pocket watch and a missing letter are found nearby.',
      discoveredAt: '11:45 PM',
      image: '/cases/blackwood-manor.jpg'
    },
    {
      title: 'DEATH AT THE GRAND HOTEL',
      location: 'The Grand Hotel — Kochi',
      victim: 'Richard D’Souza',
      summary: 'A businessman is found dead in his hotel suite. The room appears untouched, but a strange message is written on the mirror.',
      discoveredAt: '10:20 PM',
      image: '/cases/grand-hotel.jpg'
    },
    {
      title: 'THE LAST VOYAGE',
      location: 'Aboard the Ocean Star',
      victim: 'Captain James Mathew',
      summary: 'The captain is found dead inside his private cabin during a storm. The ship’s logbook has mysteriously disappeared.',
      discoveredAt: '02:15 AM',
      image: '/cases/cruise-ship.jpg'
    }
  ];

  const selectedCase = cases[
    Math.floor(Math.random() * cases.length)
  ];

  setSoloCase(selectedCase);
  setScreen('solo-case');
}
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(createdCode);
      setMessage('Room code copied!');
    } catch {
      setMessage('Your room code is ' + createdCode);
    }
  }
    async function developerLogin() {
    setDeveloperBusy(true);
    setMessage('');

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: developerEmail,
        password: developerPassword
      });

      if (error) throw error;

      const { data: authorized, error: authError } =
        await supabase.rpc('is_developer');

      if (authError) throw authError;

      if (authorized !== true) {
        await supabase.auth.signOut();
        throw new Error('ACCESS DENIED: Unauthorized account.');
      }

      const { data: codeValid, error: codeError } =
        await supabase.rpc('verify_developer_code', {
          p_code: developerCode
        });

      if (codeError) throw codeError;

      if (codeValid !== true) {
        await supabase.auth.signOut();
        setDeveloperCode('');
        throw new Error('ACCESS DENIED: Incorrect security code.');
      }

      setDeveloperVerified(true);
      setDeveloperPassword('');
      setDeveloperCode('');
      setScreen('developer');
      setMessage('Developer access granted.');

    } catch (error: any) {
      setMessage(error.message || 'Developer login failed.');
    } finally {
      setDeveloperBusy(false);
    }
  }
  const myPlayer = players.find(p => p.player_id === myPlayerId);
  const readyCount = players.filter(p => p.is_ready).length;
  const isHost = myPlayerId === hostId;

  return (
    <main className="app">
      {showIntro && (
  <div className="intro-screen">
    <div className="intro-content">
      <Skull size={48} />
      <p className="intro-label">A MULTIPLAYER MURDER MYSTERY</p>
      <h1>THE LAST <span>ALIBI</span></h1>
      <p className="intro-tagline">
        EVERYONE HAS A SECRET.
        <br />
        ONE OF YOU IS A KILLER.
      </p>
      <button
        className="intro-skip"
        onClick={() => setShowIntro(false)}
      >
        SKIP INTRO →
      </button>
    </div>
  </div>
)}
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
          <button
            className="secondary"
            onClick={() => {
              setMessage('');
              setScreen('developer-login');
            }}
            style={{ marginTop: '20px' }}
          >
            <Shield size={17} /> DEVELOPER ACCESS
          </button>
          <div className="features">
            <div><Shield /><b>4–8 PLAYERS</b><small>Play with friends</small></div>
            <div><Search /><b>INVESTIGATE</b><small>Uncover evidence</small></div>
            <div><Fingerprint /><b>HIDDEN ROLES</b><small>Trust is dangerous</small></div>
          </div>
        </section>
      )}
      {screen === 'developer-login' && (
        <section className="panel">
          <div className="eyebrow">RESTRICTED AREA</div>
          <h1>DEVELOPER <span>LOGIN</span></h1>
          <p>Authorized developer account only.</p>

          <input
            type="email"
            value={developerEmail}
            onChange={e => setDeveloperEmail(e.target.value)}
            placeholder="DEVELOPER EMAIL"
            autoComplete="username"
          />

          <input
            type="password"
            value={developerPassword}
            onChange={e => setDeveloperPassword(e.target.value)}
            placeholder="DEVELOPER PASSWORD"
            autoComplete="current-password"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={developerCode}
            onChange={e =>
              setDeveloperCode(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="6-DIGIT SECURITY CODE"
            autoComplete="one-time-code"
          />
          <button
            className="primary"
            onClick={developerLogin}
            disabled={developerBusy || !developerEmail || !developerPassword || developerCode.length !== 6}
          >
            {developerBusy ? 'VERIFYING...' : 'VERIFY DEVELOPER ACCESS'}
          </button>

          {message && <p className="notice">{message}</p>}

          <button
            className="secondary"
            onClick={() => {
              setDeveloperPassword('');
              setScreen('home');
            }}
          >
            BACK TO HOME
          </button>
        </section>
      )}
      /* SUSPECT CARDS — MOBILE FRIENDLY */

.suspect-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 14px;
  width: 100%;
  margin: 25px 0;
}

.suspect-card {
  display: block !important;
  width: 100%;
  min-height: 85px;
  padding: 18px !important;
  text-align: left !important;
  white-space: normal;
  line-height: 1.7;
  letter-spacing: 0.5px;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.suspect-card strong {
  display: block;
  color: #e5bd80;
  font-size: 15px;
  margin-bottom: 6px;
      }
            {screen === 'developer' && developerVerified && (
        <section className="panel">
          <div className="eyebrow">RESTRICTED DEVELOPER AREA</div>

          <h1>DEVELOPER <span>MODE</span></h1>

          <p>Welcome to your private testing dashboard.</p>

          <div className="features">
            <div>
              <Shield />
              <b>AUTHORIZED</b>
              <small>Developer access verified</small>
            </div>
            <div>
              <Users />
              <b>SOLO TESTING</b>
              <small>Private game testing</small>
            </div>
            <div>
              <Fingerprint />
              <b>SECURE MODE</b>
              <small>Restricted access</small>
            </div>
          </div>

          <h2>SOLO TEST ENVIRONMENT</h2>
          <p>Next, we'll add three AI players so you can test the game alone.</p>

          <button
            className="primary"
            onClick={() => setScreen('solo-test')}
            style={{ marginBottom: '12px' }}
          >
            <Users size={17} /> OPEN SOLO TEST LOBBY
          </button>

          <button
            className="secondary"
            onClick={async () => {
              await supabase.auth.signOut();
              setDeveloperVerified(false);
              setScreen('home');
              setMessage('');
            }}
          >
            EXIT DEVELOPER MODE
          </button>
        </section>
      )}
      {screen === 'solo-test' && developerVerified && (
        <section className="panel">
          <div className="eyebrow">PRIVATE DEVELOPER TEST</div>
          <h1>SOLO <span>LOBBY</span></h1>
          <p>This is a private test lobby. No real multiplayer room or database players are created.</p>

          <div style={{
            margin: '22px 0',
            padding: '14px',
            border: '1px solid #b88b57',
            background: 'rgba(25, 16, 18, 0.92)',
            textAlign: 'left'
          }}>
            <b style={{ color: '#e5bd80' }}>01 · YOU — HOST</b>
            <p style={{ margin: '5px 0 0' }}>Developer player · Connected</p>
          </div>

          {['AI PLAYER 01', 'AI PLAYER 02', 'AI PLAYER 03'].map((name, index) => (
            <div key={name} style={{
              margin: '10px 0',
              padding: '14px',
              border: '1px solid #493038',
              background: 'rgba(20, 14, 18, 0.92)',
              textAlign: 'left'
            }}>
              <b style={{ color: '#e8d5b0' }}>{String(index + 2).padStart(2, '0')} · {name}</b>
              <p style={{ margin: '5px 0 0' }}>Simulated player slot · Ready</p>
            </div>
          ))}
          
          <p className="notice">4 / 4 TEST PLAYERS READY</p>
          
          <button
            className="primary"
            onClick={startSoloTest}
            style={{ marginBottom: '15px' }}
          >
            <Skull size={17} /> START SOLO TEST
          </button>

          {soloRoles.length > 0 && (
            <div style={{ margin: '20px 0', textAlign: 'left' }}>
              <h2>SECRET ROLE ASSIGNMENTS</h2>
              {soloRoles.map((player, index) => (
                <div key={player.name} style={{
                  margin: '10px 0',
                  padding: '14px',
                  border: '1px solid #b88b57',
                  background: 'rgba(25, 16, 18, 0.92)'
                }}>
                  <b>{String(index + 1).padStart(2, '0')} · {player.name}</b>
                  <p style={{ margin: '6px 0 0', color: '#e5bd80' }}>
                    ROLE: {player.role.toUpperCase()}
                  </p>
                </div>
              ))}
            </div>
          )}
     <p>Next stage: give the simulated players roles and make them participate in the test match.</p>

          <button
            className="secondary"
            onClick={() => setScreen('developer')}
          >
            ← BACK TO DEVELOPER DASHBOARD
          </button>
        </section>
      )}
      {screen === 'solo-case' && developerVerified && soloCase && (
  <section className="panel">
    <div className="eyebrow">CASE FILE · CLASSIFIED</div>
    <h1>{soloCase.title}</h1>

    <img
      src={soloCase.image}
      alt="Crime scene"
      style={{
        width: '100%',
        maxHeight: '260px',
        objectFit: 'cover',
        border: '1px solid #b88b57',
        borderRadius: '8px',
        margin: '15px 0'
      }}
    />

    <h2>{soloCase.location}</h2>
    <p><b>VICTIM:</b> {soloCase.victim}</p>
    <p><b>DISCOVERED:</b> {soloCase.discoveredAt}</p>
    <p>{soloCase.summary}</p>

    <button
      className="primary"
      onClick={() => setScreen('solo-investigation')}
    >
      BEGIN INVESTIGATION
    </button>
  </section>
)}
      
{screen === 'solo-investigation' && developerVerified && soloCase && (
  <section className="panel">
    <div className="eyebrow">CONFIDENTIAL · INVESTIGATION ACTIVE</div>
    <h1>THE <span>INVESTIGATION</span></h1>

    <h2>{soloCase.title}</h2>

    <img
      src={soloCase.image}
      alt="Crime scene photograph"
      style={{
        width: '100%',
        maxHeight: '280px',
        objectFit: 'cover',
        border: '1px solid #b88b57',
        borderRadius: '8px',
        margin: '15px 0'
      }}
    />

    <h2>CASE OVERVIEW</h2>
    <p><b>LOCATION:</b> {soloCase.location}</p>
    <p><b>VICTIM:</b> {soloCase.victim}</p>
    <p><b>DISCOVERED:</b> {soloCase.discoveredAt}</p>
    <p>{soloCase.summary}</p>

    <h2>EVIDENCE DISCOVERED</h2>
    <ul>
      <li>A suspicious object found near the victim.</li>
      <li>Possible fingerprints recovered at the scene.</li>
      <li>An unexplained clue discovered nearby.</li>
    </ul>

    <h2>INVESTIGATION TIMELINE</h2>
    <ul>
      <li>10:00 PM — Last known activity before the incident.</li>
      <li>11:00 PM — Possible time of the crime.</li>
      <li>{soloCase.discoveredAt} — Victim discovered.</li>
    </ul>

    <h2>PERSONS OF INTEREST</h2>

<div className="suspect-list">
  {[
    { name: 'Estate Manager', detail: 'Claims to have been in the office.', secret: 'A witness saw him near the study.' },
    { name: 'Family Member', detail: 'Claims to have been asleep.', secret: 'A recent argument with the victim was reported.' },
    { name: 'Security Guard', detail: 'Claims to have been on patrol.', secret: 'The security log has a missing entry.' }
  ].map((suspect, index) => (
    <button
      key={suspect.name}
      className="secondary suspect-card"
      style={{ width: '100%', marginBottom: '10px', textAlign: 'left' }}
      onClick={() => setSelectedSuspect(selectedSuspect === index ? null : index)}
    >
      <strong>{index + 1}. {suspect.name}</strong>
      <br />
      {suspect.detail}

      {selectedSuspect === index && (
        <p style={{ marginTop: '12px', color: '#d8b47a' }}>
          CONFIDENTIAL CLUE: {suspect.secret}
        </p>
      )}
    </button>
  ))}
</div>
    <h2>INTERROGATION ROOM</h2>
<p>Select a suspect above to review their statement.</p>

{selectedSuspect !== null && (
  <div className="features">
    <h3>QUESTIONING: {
      ['Estate Manager', 'Family Member', 'Security Guard'][selectedSuspect]
    }</h3>
    <p>What were you doing before the victim was discovered?</p>
    <p><b>STATEMENT:</b> {
      [
        'I was checking the office records. I never entered the study.',
        'I was in my bedroom. I heard nothing unusual.',
        'I was patrolling the eastern corridor throughout the night.'
      ][selectedSuspect]
    }</p>
  </div>
)}
    <h2>INVESTIGATOR'S NOTEBOOK</h2>
<p>Record clues, contradictions and your suspicions.</p>

<textarea
  value={investigationNotes}
  onChange={(e) => setInvestigationNotes(e.target.value)}
  placeholder="Write your investigation notes here..."
  rows={6}
  style={{
    width: '100%',
    padding: '12px',
    background: '#171116',
    color: '#ffffff',
    border: '1px solid #b88b57',
    borderRadius: '8px',
    resize: 'vertical'
  }}
/>
  <button
  className="secondary"
  onClick={() => setInvestigationNotes('')}
  style={{ marginTop: '10px' }}
>
  CLEAR NOTES
</button>
    <button
      className="secondary"
      onClick={() => setScreen('solo-case')}
    >
      ← BACK TO CASE INTRODUCTION
    </button>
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

          <h3>PLAYERS ({players.length}/8)</h3>
          <p>{readyCount} PLAYER(S) READY</p>

          {players.map((player, index) => (
            <div
              key={player.player_id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                padding: '12px',
                margin: '8px 0',
                background: '#21171d',
                border: '1px solid #493038',
                textAlign: 'left'
              }}
            >
              <span>
                {index + 1}. {player.player_name}
                {player.player_id === hostId && (
                  <small style={{ color: '#e5bd80' }}> · HOST</small>
                )}
                {player.player_id === myPlayerId && (
                  <small style={{ color: '#aaa' }}> · YOU</small>
                )}
              </span>
              <span style={{ color: player.is_ready ? '#69d69a' : '#a99d9d' }}>
                {player.is_ready ? <CheckCircle size={19} /> : <Circle size={19} />}
                {player.is_ready ? ' READY' : ' WAITING'}
              </span>
            </div>
          ))}

          <button
            className="primary"
            onClick={toggleReady}
            disabled={readyBusy || !myPlayer}
            style={{ marginTop: '20px' }}
          >
            {readyBusy ? 'UPDATING...' : myPlayer?.is_ready ? 'NOT READY' : 'I AM READY'}
          </button>

          {isHost && (
  <button
    className="primary"
    onClick={startGame}
    disabled={
      busy ||
      players.length < 4 ||
      players.length > 8 ||
      readyCount !== players.length
    }
    style={{ marginTop: '12px' }}
  >
    {busy ? 'STARTING...' : 'START GAME'}
  </button>
)}
          <p className="notice">
            {players.length < 4
              ? `Waiting for ${4 - players.length} more player(s). Minimum 4 players required.`
              : 'Minimum player count reached. Waiting for everyone to get ready.'}
          </p>

          {message && <p className="notice">{message}</p>}

          <button className="textbutton" onClick={() => setScreen('home')}>
            ← BACK TO HOME
          </button>
        </section>
      )}
      {screen === 'case' && caseData && (
        <section className="panel">
          <div className="eyebrow">CASE FILE / CRIME SCENE</div>

          <h1>{caseData.case_title}</h1>

          <img
            src={caseData.case_image}
            alt={caseData.case_location}
            style={{
              width: '100%',
              borderRadius: '12px',
              maxHeight: '320px',
              objectFit: 'cover'
            }}
          />

          <h2>{caseData.case_location}</h2>

          <p>{caseData.case_intro}</p>

          <p>VICTIM: {caseData.victim_name}</p>

          <p>DISCOVERED: {caseData.discovery_time}</p>

          <button
            className="primary"
            onClick={() => setScreen('role')}
          >
            OPEN MY SECRET ROLE
          </button>
        </section>
      )}
      {screen === 'role' && (
        <section className="panel">
          <div className="eyebrow">CONFIDENTIAL CASE FILE</div>

          <h1>YOUR <span>SECRET ROLE</span></h1>

          <p>Keep your identity hidden. Do not show this screen to other players.</p>

          <div
            style={{
              margin: '25px 0',
              padding: '25px 15px',
              background: '#21171d',
              border: '1px solid #a33b4b',
              borderRadius: '12px'
            }}
          >
            <Skull size={38} />
            <h2 style={{ color: '#e5bd80', fontSize: '28px' }}>
              {myRole}
            </h2>
            <p>YOUR IDENTITY IN THIS CASE</p>
          </div>

          {myPrivateData && (
            <div style={{ textAlign: 'left', margin: '20px 0' }}>
              <h3>YOUR PRIVATE INFORMATION</h3>
              <pre style={{
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                color: '#eee',
                fontFamily: 'inherit'
              }}>
                {JSON.stringify(myPrivateData, null, 2)}
              </pre>
            </div>
          )}

          <p className="notice">
            Trust carefully. Everyone has something to hide.
          </p>
        </section>
      )}
      <footer>
        <span>THE LAST ALIBI © 2026</span>
        <span>EVERY SECRET LEAVES A TRACE.</span>
      </footer>
    </main>
  );
}
