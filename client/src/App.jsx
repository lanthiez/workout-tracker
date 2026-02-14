import { useState, useEffect } from 'react';
import './App.css';
import ExerciseList from './components/ExerciseList';
import ExerciseForm from './components/ExerciseForm';
import SessionNav from './components/SessionNav';

import HistoryView from './components/HistoryView';
import ExerciseLibrary from './components/ExerciseLibrary';
import { GoogleLogin, googleLogout } from '@react-oauth/google';

function App() {
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentTab, setCurrentTab] = useState('workout'); // 'workout' | 'history' | 'library'
  const [availableSessions, setAvailableSessions] = useState(['Séance libre']);
  const [selectedSession, setSelectedSession] = useState('Séance libre');
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('workout_user');
      return (saved && saved !== "undefined") ? JSON.parse(saved) : { id: 1, name: 'Thibault' };
    } catch (e) {
      console.error("Error parsing user from localStorage:", e);
      return { id: 1, name: 'Thibault' };
    }
  });

  const normalizeName = (name) => {
    if (!name) return "";
    return name.trim()
      .toUpperCase()
      .split(/\s+/)
      .map(word => (word.endsWith('S') && word.length > 1) ? word.slice(0, -1) : word)
      .join(' ');
  };

  useEffect(() => {
    localStorage.setItem('workout_user', JSON.stringify(currentUser));
  }, [currentUser]);

  // Fetch initial data
  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    localStorage.setItem('workout_user', JSON.stringify(currentUser));
  }, [currentUser]);

  const handleLoginSuccess = async (credentialResponse) => {
    try {
      const response = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: credentialResponse.credential })
      });
      const result = await response.json();
      if (result.message === 'success') {
        setCurrentUser(result.data);
      }
    } catch (err) {
      console.error("Login failed:", err);
    }
  };

  const handleLogout = () => {
    googleLogout();
    setCurrentUser(null);
    localStorage.removeItem('workout_user');
  };

  // Fetch exercises and sessions on mount and when user changes
  useEffect(() => {
    if (currentUser) {
      setLoading(true);
      fetchExercises();
      fetchSessions();
    } else {
      setLoading(false);
      setExercises([]);
      setAvailableSessions(['Séance libre']);
    }
  }, [currentUser]);

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/users');
      const result = await response.json();
      setUsers(result.data || []);
    } catch (err) {
      console.error("Failed to fetch users:", err);
    }
  };

  const fetchExercises = async () => {
    if (!currentUser) return;
    try {
      const response = await fetch(`/api/exercises?user_id=${currentUser.id}`);
      if (!response.ok) {
        throw new Error('Failed to fetch exercises');
      }
      const result = await response.json();
      // Ensure details are parsed if they come as strings from DB
      const parsedData = result.data.map(ex => ({
        ...ex,
        details: typeof ex.details === 'string' ? JSON.parse(ex.details) : (ex.details || [])
      }));
      setExercises(parsedData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSessions = async () => {
    if (!currentUser) return;
    try {
      const response = await fetch(`/api/sessions?user_id=${currentUser.id}`);
      if (!response.ok) throw new Error('Failed to fetch sessions');
      const result = await response.json();
      const dbSessions = result.data || [];

      // Treat server as single source of truth - stop merging with prev
      setAvailableSessions(dbSessions.length > 0 ? dbSessions : ['Séance libre']);
    } catch (err) {
      console.error('Failed to fetch sessions:', err);
    }
  };

  const addExercise = async (formData) => {
    // We take the session_name explicitly from the form data which should match selectedSession
    const sessionToUse = formData.session_name || selectedSession;

    console.log(`[App] Adding exercise "${formData.name}" to session: "${sessionToUse}"`);

    const exerciseData = {
      ...formData,
      name: formData.name,
      session_name: sessionToUse,
      user_id: currentUser.id
    };

    try {
      const response = await fetch('/api/exercises', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(exerciseData),
      });

      if (!response.ok) throw new Error('Failed to add exercise');

      const result = await response.json();
      console.log("[App] Server response:", result);

      // Refetch for total sync with DB
      await fetchExercises();
      await fetchSessions();
    } catch (err) {
      console.error("[App] Add error:", err);
      alert(err.message);
    }
  };

  const createSession = async (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;

    try {
      const today = new Date().toISOString().split('T')[0];
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, date: today, user_id: currentUser.id })
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to create session on server');

      setAvailableSessions(prev => Array.from(new Set([...prev, trimmed])));
      setSelectedSession(trimmed);
    } catch (err) {
      console.error(err);
      alert(err.message);
    }
  };

  const deleteExercise = async (id) => {
    try {
      const response = await fetch(`/api/exercises/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete exercise');
      setExercises(prev => prev.filter(ex => ex.id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  const updateExercise = async (id, updatedUtils) => {
    const payload = {
      name: updatedUtils.name,
      details: updatedUtils.details,
      session_name: updatedUtils.session_name || selectedSession
    };

    try {
      const response = await fetch(`/api/exercises/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error('Failed to update exercise');
      setExercises(prev => prev.map(ex => (ex.id === id ? { ...ex, ...payload } : ex)));
    } catch (err) {
      alert(err.message);
    }
  };

  const reorderExercises = async (newExercises) => {
    // Optimistic update
    setExercises(newExercises);

    try {
      const reorderPayload = newExercises.map((ex, index) => ({
        id: ex.id,
        sort_order: index
      }));

      const response = await fetch('/api/exercises/reorder', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ exercises: reorderPayload }),
      });

      if (!response.ok) throw new Error('Failed to save new order');
    } catch (err) {
      console.error(err);
      // Revert if failed
      fetchExercises();
    }
  };

  const deleteSession = async (sessionName) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const response = await fetch(`/api/sessions?date=${today}&session_name=${encodeURIComponent(sessionName)}&user_id=${currentUser.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete session');

      fetchExercises();
      fetchSessions();
      if (selectedSession === sessionName) {
        setSelectedSession('Séance libre');
      }
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <>
      <div className="profile-header" style={{ position: 'absolute', top: '1rem', right: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
        {currentUser && currentUser.google_id ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {currentUser.picture && (
              <img src={currentUser.picture} alt={currentUser.name} style={{ width: '32px', height: '32px', borderRadius: '50%' }} />
            )}
            <span style={{ fontSize: '0.9rem', color: 'var(--text-medium)' }}>{currentUser.name}</span>
            <button
              onClick={handleLogout}
              className="btn-ghost"
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
            >
              Déconnexion
            </button>
          </div>
        ) : (
          <GoogleLogin
            onSuccess={handleLoginSuccess}
            onError={() => console.log('Login Failed')}
            useOneTap
          />
        )}
      </div>
      <h1>Workout Tracker</h1>

      <div className="tab-nav" style={{ maxWidth: '600px', margin: '0 auto 2rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
        <button
          className={currentTab === 'workout' ? 'btn-primary' : 'btn-ghost'}
          onClick={() => setCurrentTab('workout')}
        >
          Active Workout
        </button>
        <button
          className={currentTab === 'history' ? 'btn-primary' : 'btn-ghost'}
          onClick={() => setCurrentTab('history')}
        >
          History & Progress
        </button>
        <button
          className={currentTab === 'library' ? 'btn-primary' : 'btn-ghost'}
          onClick={() => setCurrentTab('library')}
        >
          Bibliothèque
        </button>
      </div>

      <div style={{ maxWidth: '600px', margin: '0 auto' }}>
        {!currentUser ? (
          <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
            <h2>Bienvenue sur Workout Tracker</h2>
            <p style={{ marginBottom: '2rem', color: 'var(--text-medium)' }}>Veuillez vous connecter avec Google pour accéder à vos entraînements.</p>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <GoogleLogin
                onSuccess={handleLoginSuccess}
                onError={() => console.log('Login Failed')}
              />
            </div>
          </div>
        ) : (
          <>
            {currentTab === 'workout' ? (
              <>
                {loading && <p>Loading...</p>}
                {error && <p style={{ color: 'red' }}>Error: {error}</p>}

                {!loading && !error && (
                  <>
                    <SessionNav
                      sessions={availableSessions}
                      selectedSession={selectedSession}
                      onSelect={setSelectedSession}
                      onAddSession={createSession}
                      onDeleteSession={deleteSession}
                    />

                    <ExerciseForm
                      onAdd={addExercise}
                      selectedSession={selectedSession}
                    />

                    <div className="current-session-header" style={{ marginBottom: '1rem', fontWeight: 'bold' }}>
                      Exercises for: <span style={{ color: 'var(--primary-color)' }}>{selectedSession}</span>
                    </div>

                    <ExerciseList
                      exercises={exercises.filter(ex => {
                        const sessionA = (ex.session_name || 'Séance libre').toString().trim().toLowerCase();
                        const sessionB = selectedSession.toString().trim().toLowerCase();
                        return sessionA === sessionB;
                      })}
                      onDelete={deleteExercise}
                      onUpdate={updateExercise}
                      onReorder={reorderExercises}
                    />
                  </>
                )}
              </>
            ) : currentTab === 'history' ? (
              <HistoryView userId={currentUser.id} />
            ) : (
              <ExerciseLibrary userId={currentUser.id} />
            )}
          </>
        )}
      </div>
    </>
  );
}

export default App;
