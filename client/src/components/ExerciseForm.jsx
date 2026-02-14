import { useState, useEffect } from 'react';

function ExerciseForm({ onAdd, selectedSession }) {
    const [name, setName] = useState('');
    const [numSets, setNumSets] = useState(1);
    const [sets, setSets] = useState([{ reps: '', weight: '' }]);
    const [error, setError] = useState('');

    // Update sets array when numSets changes
    useEffect(() => {
        setSets(prevSets => {
            const newSets = [...prevSets];
            if (numSets > prevSets.length) {
                // Add more sets - copy from last set if it exists
                const lastSet = prevSets.length > 0 ? prevSets[prevSets.length - 1] : { reps: '', weight: '' };
                for (let i = prevSets.length; i < numSets; i++) {
                    newSets.push({ ...lastSet });
                }
            } else {
                // Remove sets
                newSets.splice(numSets);
            }
            return newSets;
        });
    }, [numSets]);

    const handleSetChange = (index, field, value) => {
        const newSets = [...sets];
        newSets[index][field] = value;
        setSets(newSets);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!name.trim()) {
            setError("Name is required");
            return;
        }

        const validSets = sets.every(s => s.reps && s.weight);
        if (!validSets) {
            setError("Please fill in reps and weight for all sets");
            return;
        }

        onAdd({ name, details: sets, session_name: selectedSession });

        // Reset form
        setName('');
        setNumSets(1);
        setSets([{ reps: '', weight: '' }]);
        setError('');
    };

    return (
        <form onSubmit={handleSubmit} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.8rem', background: 'var(--secondary-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', width: 'fit-content' }}>
                    Log Workout
                </h2>
                <span className="badge" style={{ background: 'rgba(124, 58, 237, 0.2)', color: 'var(--primary-color)', padding: '0.3rem 0.8rem', borderRadius: '20px', fontSize: '0.9rem' }}>
                    {selectedSession}
                </span>
            </div>

            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                <label>Exercise Name</label>
                <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Bench Press"
                />
            </div>

            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                    <label style={{ marginBottom: 0 }}>Number of Sets</label>
                    <input
                        type="number"
                        min="1"
                        max="10"
                        value={numSets}
                        onChange={(e) => setNumSets(parseInt(e.target.value) || 1)}
                        style={{ width: '70px', padding: '0.4rem' }}
                    />
                </div>
            </div>

            <div style={{ maxHeight: '250px', overflowY: 'auto', marginBottom: '2rem', paddingRight: '0.5rem' }}>
                {sets.map((set, index) => (
                    <div key={index} className="edit-set-row" style={{ background: 'rgba(255,255,255,0.03)' }}>
                        <span className="set-label">Set {index + 1}</span>
                        <input
                            type="number"
                            placeholder="Reps"
                            value={set.reps}
                            onChange={(e) => handleSetChange(index, 'reps', e.target.value)}
                            className="edit-input-small"
                            style={{ width: '90px' }}
                        />
                        <input
                            type="number"
                            placeholder="Weight (kg)"
                            value={set.weight}
                            onChange={(e) => handleSetChange(index, 'weight', e.target.value)}
                            className="edit-input-small"
                            style={{ width: '100px' }}
                        />
                    </div>
                ))}
            </div>

            <button type="submit" className="btn-primary" style={{ width: '100%', padding: '1rem', fontSize: '1.1rem' }}>
                Add Workout Entry
            </button>

            {error && <p style={{ color: 'var(--error-color)', marginTop: '1rem', padding: '0.5rem', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '8px' }}>{error}</p>}
        </form>
    );
}

export default ExerciseForm;

