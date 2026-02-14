import { useState } from 'react';

function SessionNav({ sessions, selectedSession, onSelect, onAddSession, onDeleteSession }) {
    const [isAdding, setIsAdding] = useState(false);
    const [newName, setNewName] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (newName.trim()) {
            onAddSession(newName.trim());
            setNewName('');
            setIsAdding(false);
        }
    };

    const handleDelete = (e, session) => {
        e.stopPropagation();
        if (window.confirm(`Delete the entire session "${session}"? This will remove all exercises in this session.`)) {
            onDeleteSession(session);
        }
    };

    return (
        <div className="session-nav" style={{
            display: 'flex',
            gap: '0.5rem',
            marginBottom: '2rem',
            flexWrap: 'wrap',
            justifyContent: 'center'
        }}>
            {sessions.map((session) => (
                <div key={session} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <button
                        className={selectedSession === session ? 'btn-primary' : 'btn-ghost'}
                        onClick={() => onSelect(session)}
                        style={{ padding: '0.5rem 2rem 0.5rem 1rem' }}
                    >
                        {session}
                    </button>
                    {session !== 'Séance libre' && (
                        <button
                            className="delete-session-btn"
                            onClick={(e) => handleDelete(e, session)}
                            style={{
                                position: 'absolute',
                                right: '5px',
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: '12px',
                                color: selectedSession === session ? '#fff' : '#ff4d4d',
                                opacity: 0.7
                            }}
                            title="Delete Session"
                        >
                            🗑
                        </button>
                    )}
                </div>
            ))}

            {!isAdding ? (
                <button
                    className="btn-ghost"
                    onClick={() => setIsAdding(true)}
                    style={{ padding: '0.5rem 1rem', borderStyle: 'dashed' }}
                >
                    + New Session
                </button>
            ) : (
                <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Name..."
                        autoFocus
                        style={{ width: '120px', padding: '0.4rem' }}
                    />
                    <button type="submit" className="btn-primary" style={{ padding: '0.4rem 0.8rem' }}>Add</button>
                    <button type="button" className="btn-ghost" onClick={() => setIsAdding(false)} style={{ padding: '0.4rem 0.8rem' }}>×</button>
                </form>
            )}
        </div>
    );
}

export default SessionNav;
