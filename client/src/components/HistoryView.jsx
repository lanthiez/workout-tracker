import { useState, useEffect } from 'react';

function HistoryView({ userId }) {
    const normalizeName = (name) => {
        if (!name) return "";
        return name.trim()
            .toUpperCase()
            .split(/\s+/)
            .map(word => (word.endsWith('S') && word.length > 1) ? word.slice(0, -1) : word)
            .join(' ');
    };

    const [availableDates, setAvailableDates] = useState([]);
    const [selectedDate, setSelectedDate] = useState('');
    const [historyExercises, setHistoryExercises] = useState([]);
    const [currentExercises, setCurrentExercises] = useState([]);
    const [latestExercises, setLatestExercises] = useState({});
    const [loading, setLoading] = useState(true);
    const [datesLoading, setDatesLoading] = useState(true);

    useEffect(() => {
        fetchDates();
        fetchCurrentExercises();
    }, [userId]);

    useEffect(() => {
        if (selectedDate) {
            fetchHistoryExercises(selectedDate);
        }
    }, [selectedDate]);

    const fetchDates = async () => {
        setDatesLoading(true);
        try {
            const res = await fetch(`/api/history/dates?user_id=${userId}`);
            const result = await res.json();
            const data = result.data || [];
            setAvailableDates(data);

            // Auto-select latest date that isn't today if possible, else just first
            const today = new Date().toISOString().split('T')[0];
            const pastDates = data.filter(d => d !== today);

            if (pastDates.length > 0) {
                setSelectedDate(pastDates[0]);
            } else if (data.length > 0) {
                setSelectedDate(data[0]);
            }
        } catch (err) {
            console.error("Failed to fetch dates", err);
        } finally {
            setDatesLoading(false);
        }
    };

    const fetchCurrentExercises = async () => {
        try {
            const today = new Date().toISOString().split('T')[0];
            const res = await fetch(`/api/exercises?date=${today}&user_id=${userId}`);
            const result = await res.json();
            setCurrentExercises(result.data || []);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchHistoryExercises = async (date) => {
        setLoading(true);
        try {
            const res = await fetch(`/api/exercises?date=${date}&user_id=${userId}`);
            const result = await res.json();
            setHistoryExercises(result.data || []);

            // Fetch latest performance for each exercise
            await fetchLatestPerformances(result.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchLatestPerformances = async (exercises) => {
        const latest = {};
        const today = new Date().toISOString().split('T')[0];

        // Fetch dates once
        let allDates = [];
        try {
            const res = await fetch(`/api/history/dates?user_id=${userId}`);
            const result = await res.json();
            allDates = result.data || [];
        } catch (err) {
            console.error("Failed to fetch dates", err);
            return;
        }

        for (const exercise of exercises) {
            const exerciseNameNorm = normalizeName(exercise.name);
            try {
                for (const date of allDates) {
                    if (date === today) continue;

                    const exRes = await fetch(`/api/exercises?date=${date}&user_id=${userId}`);
                    const exData = await exRes.json();
                    const found = exData.data.find(ex => normalizeName(ex.name) === exerciseNameNorm);

                    if (found) {
                        latest[exerciseNameNorm] = { ...found, date };
                        break;
                    }
                }
            } catch (err) {
                console.error(`Failed to fetch latest for ${exercise.name}`, err);
            }
        }

        setLatestExercises(latest);
    };

    // Helper to find matching exercise in current session or latest performance
    const findComparison = (historyExercise) => {
        const histNameNorm = normalizeName(historyExercise.name);
        const current = currentExercises.find(ex => normalizeName(ex.name) === histNameNorm);
        if (current) return { data: current, isToday: true };

        const latest = latestExercises[histNameNorm];
        if (latest) return { data: latest, isToday: false };

        return null;
    };

    if (datesLoading) {
        return <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>Chargement de l'historique...</div>;
    }

    if (availableDates.length === 0) {
        return <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-medium)' }}>Aucun historique d'entraînement disponible.</div>;
    }

    return (
        <div className="history-view">
            <div className="card" style={{ marginBottom: '2rem' }}>
                <div className="form-group">
                    <label>Select Date to Compare</label>
                    <select
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        style={{ padding: '0.5rem', fontSize: '1rem', width: '100%' }}
                    >
                        {availableDates.map(date => (
                            <option key={date} value={date}>
                                {new Date(date).toLocaleDateString()} {date === new Date().toISOString().split('T')[0] ? '(Today)' : ''}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {loading ? <p>Loading history...</p> : (
                <div className="comparison-grid">
                    {historyExercises.map(histEx => {
                        return (
                            <div key={histEx.id} className="card exercise-comparison">
                                <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>
                                    {histEx.name.charAt(0).toUpperCase() + histEx.name.slice(1).toLowerCase()}
                                </h3>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                    {/* History Column */}
                                    <div className="history-col">
                                        <h4 style={{ color: '#aaa', fontSize: '0.9rem', textTransform: 'uppercase' }}>
                                            {new Date(selectedDate).toLocaleDateString()}
                                        </h4>
                                        <div className="sets-compact">
                                            {histEx.details.map((set, idx) => (
                                                <div key={idx} style={{ marginBottom: '0.2rem' }}>
                                                    <strong>{set.reps}</strong> RM × <strong>{set.weight}</strong>kg
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Current Column */}
                                    <div className="current-col" style={{ borderLeft: '1px solid rgba(255,255,255,0.1)', paddingLeft: '1rem' }}>
                                        {(() => {
                                            const comparison = findComparison(histEx);
                                            if (!comparison) {
                                                return <span style={{ fontStyle: 'italic', color: '#666' }}>No data available</span>;
                                            }

                                            return (
                                                <>
                                                    <h4 style={{ color: comparison.isToday ? 'var(--primary-color)' : '#f39c12', fontSize: '0.9rem', textTransform: 'uppercase' }}>
                                                        {comparison.isToday ? 'Today' : `Latest (${new Date(comparison.data.date).toLocaleDateString()})`}
                                                    </h4>
                                                    <div className="sets-compact">
                                                        {comparison.data.details.map((set, idx) => (
                                                            <div key={idx} style={{ marginBottom: '0.2rem' }}>
                                                                <strong>{set.reps}</strong> RM × <strong>{set.weight}</strong>kg
                                                            </div>
                                                        ))}
                                                    </div>
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    {historyExercises.length === 0 && <p>No exercises found for this date.</p>}
                </div>
            )}
        </div>
    );
}

export default HistoryView;
