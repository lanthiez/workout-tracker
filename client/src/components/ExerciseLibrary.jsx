import { useState, useEffect, useRef } from 'react';

function ExerciseLibrary({ userId }) {
    const normalizeName = (name) => {
        if (!name) return "";
        return name.trim()
            .toUpperCase()
            .split(/\s+/)
            .map(word => (word.endsWith('S') && word.length > 1) ? word.slice(0, -1) : word)
            .join(' ');
    };

    const [exercises, setExercises] = useState([]);
    const [loading, setLoading] = useState(true);
    const [focusedExercise, setFocusedExercise] = useState(null);
    const containerRef = useRef(null);
    const requestRef = useRef();

    useEffect(() => {
        setLoading(true);
        fetch(`/api/library?user_id=${userId}`)
            .then(res => res.json())
            .then(data => {
                const exercisesData = (data.data || []).map(ex => ({
                    ...ex,
                    normalizedName: normalizeName(ex.name)
                }));
                setExercises(exercisesData);
                if (exercisesData.length > 0) {
                    setFocusedExercise(exercisesData[0]);
                } else {
                    setFocusedExercise(null);
                }
                setLoading(false);
            })
            .catch(err => {
                console.error("Library fetch error:", err);
                setLoading(false);
            });
    }, [userId]);

    useEffect(() => {
        const updateWave = () => {
            const items = document.querySelectorAll('.wave-item-large');
            if (items.length === 0) return;

            const viewportCenter = window.innerHeight / 2;
            let closest = null;
            let minDistance = Infinity;

            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                const rect = item.getBoundingClientRect();

                if (rect.bottom < -200 || rect.top > window.innerHeight + 200) {
                    continue;
                }

                const itemCenter = rect.top + rect.height / 2;
                const distance = Math.abs(viewportCenter - itemCenter);

                const skewValue = (itemCenter - viewportCenter) * 0.04;
                const rotationValue = (itemCenter - viewportCenter) * 0.01;
                const opacity = 1 - Math.min(distance / 600, 0.7);
                const scale = 1 - Math.min(distance / 1200, 0.15);

                item.style.transform = `scale(${scale}) skewY(${skewValue}deg) rotate(${rotationValue}deg)`;
                item.style.opacity = opacity;

                if (distance < minDistance) {
                    minDistance = distance;
                    closest = item.getAttribute('data-id');
                }
            }

            if (closest) {
                const found = exercises.find(ex => ex.id?.toString() === closest);
                if (found && focusedExercise?.id?.toString() !== closest) {
                    setFocusedExercise(found);
                }
            }
        };

        const onScroll = () => {
            if (!requestRef.current) {
                requestRef.current = requestAnimationFrame(() => {
                    updateWave();
                    requestRef.current = null;
                });
            }
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        setTimeout(updateWave, 100);

        return () => {
            window.removeEventListener('scroll', onScroll);
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
        };
    }, [exercises, focusedExercise]);

    const scrollToExercise = (id) => {
        const el = document.querySelector(`.wave-item-large[data-id="${id}"]`);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    };

    const [editingSet, setEditingSet] = useState(null); // { reps, weight }
    const [editValue, setEditValue] = useState('');
    const [isAdding, setIsAdding] = useState(false);
    const [newReps, setNewReps] = useState('');
    const [newWeight, setNewWeight] = useState('');

    const handleEditClick = (set) => {
        setEditingSet(set);
        setEditValue(set.weight.toString());
    };

    const handleSaveOverride = async (repsValue, weightValue, isHidden = false) => {
        if (!focusedExercise) return;

        try {
            await fetch('/api/library/override', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    exercise_name: focusedExercise.name,
                    reps: parseInt(repsValue),
                    manual_weight: isHidden ? 0 : parseFloat(weightValue),
                    is_hidden: isHidden
                })
            });

            // Refresh library
            const res = await fetch(`/api/library?user_id=${userId}`);
            const data = await res.json();
            const updatedExercises = data.data || [];
            setExercises(updatedExercises);

            // Sync focused exercise
            if (focusedExercise) {
                const refreshed = updatedExercises.find(ex => ex.id === focusedExercise.id);
                if (refreshed) setFocusedExercise(refreshed);
            }

            setEditingSet(null);
            setIsAdding(false);
            setNewReps('');
            setNewWeight('');
        } catch (err) {
            console.error("Save override error:", err);
        }
    };

    const handleDeleteRecord = async (set) => {
        if (!focusedExercise) return;

        // Logic: Deleting a manual record removes it; deleting a historical record hides it.
        // If it's manual (and manual > history), we could just clear the override.
        // But if the user wants it GONE from the library, and it's historical, we must HIDE it.

        if (set.isManual) {
            // It has a manual override that is currently the 'best'.
            // If they click trash, do they want to go back to history or hide completely?
            // "Deleting a manual record removes it" -> usually means revert to history.
            // "Deleting a historical record hides it" -> hide completely.

            // Let's check if there's history. If historyWeight > 0, it reverts to history.
            // If they want to hide it completely even if there is history, we use is_hidden.

            if (window.confirm("Voulez-vous supprimer ce record manuel ? (Cela restaurera la valeur historique si elle existe)")) {
                try {
                    await fetch(`/api/library/override?user_id=${userId}&exercise_name=${encodeURIComponent(normalizeName(focusedExercise.name))}&reps=${set.reps}`, {
                        method: 'DELETE'
                    });
                    const res = await fetch(`/api/library?user_id=${userId}`);
                    const data = await res.json();
                    const updatedExercises = data.data || [];
                    setExercises(updatedExercises);

                    if (focusedExercise) {
                        const refreshed = updatedExercises.find(ex => ex.id === focusedExercise.id);
                        if (refreshed) setFocusedExercise(refreshed);
                    }
                } catch (err) {
                    console.error("Delete override error:", err);
                    return;
                }
            }
        } else {
            // It's a historical record. Hide it.
            if (window.confirm("Voulez-vous masquer ce record de la bibliothèque ? (Il restera dans votre historique de séances)")) {
                await handleSaveOverride(set.reps, 0, true);
            }
        }
    };

    if (loading) return <div className="card loading" style={{ textAlign: 'center', padding: '3rem' }}>Chargement de la bibliothèque...</div>;

    if (exercises.length === 0) {
        return (
            <div className="card" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-medium)' }}>
                <h2>Aucun exercice dans la bibliothèque</h2>
                <p>Commencez par ajouter des exercices dans l'onglet "Active Workout" pour les voir apparaître ici.</p>
            </div>
        );
    }

    return (
        <div className="library-view-split" ref={containerRef}>
            <div className="split-wave-container">
                <div className="wave-column-left">
                    {exercises.map(ex => (
                        <div
                            key={ex.id}
                            className="wave-item-large"
                            data-id={ex.id}
                            onClick={() => scrollToExercise(ex.id)}
                        >
                            {ex.name.charAt(0).toUpperCase() + ex.name.slice(1).toLowerCase()}
                        </div>
                    ))}
                    <div className="spacer-large" />
                </div>

                <div className="wave-column-right">
                    <div className="sticky-performance-wrapper">
                        {focusedExercise && (
                            <div className="focus-card-library secondary">
                                <h2 className="focus-title">
                                    {focusedExercise.name.charAt(0).toUpperCase() + focusedExercise.name.slice(1).toLowerCase()}
                                </h2>
                                <div className="focus-meta">Liste des records personnels</div>
                                <div className="focus-stats">
                                    {focusedExercise.details.map((set, i) => (
                                        <div key={i} className="focus-set" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', paddingRight: '2.5rem' }}>
                                            {editingSet && editingSet.reps === set.reps ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%' }}>
                                                    <span className="set-label">{set.reps} RM</span>
                                                    <input
                                                        type="number"
                                                        value={editValue}
                                                        onChange={(e) => setEditValue(e.target.value)}
                                                        style={{ width: '60px', background: 'rgba(255,255,255,0.05)', color: 'white', border: '1px solid var(--primary-color)', borderRadius: '4px', padding: '2px 5px' }}
                                                    />
                                                    <span>kg</span>
                                                    <button onClick={() => handleSaveOverride(set.reps, editValue)} className="btn-primary" style={{ padding: '2px 8px', fontSize: '0.7rem' }}>Ok</button>
                                                    <button onClick={() => setEditingSet(null)} className="btn-ghost" style={{ padding: '2px 8px', fontSize: '0.7rem' }}>×</button>
                                                </div>
                                            ) : (
                                                <>
                                                    <span className="set-val" style={{ margin: '0 auto' }}>
                                                        {set.reps} RM × {set.weight}kg
                                                        {set.isManual && <span style={{ fontSize: '0.7rem', color: 'var(--primary-color)', marginLeft: '5px' }} title="Record manuel">(M)</span>}
                                                    </span>
                                                    <div style={{ position: 'absolute', right: '0', display: 'flex', gap: '0.3rem' }}>
                                                        <button
                                                            onClick={() => handleEditClick(set)}
                                                            className="btn-edit-inline-small"
                                                            title="Modifier"
                                                        >
                                                            ✎
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteRecord(set)}
                                                            className="btn-delete-inline-small"
                                                            title="Supprimer/Masquer"
                                                        >
                                                            🗑
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    ))}

                                    {isAdding ? (
                                        <div className="focus-set" style={{ background: 'rgba(255,255,255,0.02)', padding: '0.5rem', borderRadius: '8px', border: '1px dashed var(--primary-color)' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'center' }}>
                                                <input
                                                    type="number"
                                                    placeholder="Reps"
                                                    value={newReps}
                                                    onChange={(e) => setNewReps(e.target.value)}
                                                    style={{ width: '50px', background: 'none', border: '1px solid #444', color: 'white', padding: '2px', borderRadius: '4px' }}
                                                />
                                                <span style={{ fontSize: '0.8rem' }}>RM ×</span>
                                                <input
                                                    type="number"
                                                    placeholder="kg"
                                                    value={newWeight}
                                                    onChange={(e) => setNewWeight(e.target.value)}
                                                    style={{ width: '60px', background: 'none', border: '1px solid #444', color: 'white', padding: '2px', borderRadius: '4px' }}
                                                />
                                                <button
                                                    onClick={() => handleSaveOverride(newReps, newWeight)}
                                                    className="btn-primary"
                                                    style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                                                    disabled={!newReps || !newWeight}
                                                >
                                                    Ajouter
                                                </button>
                                                <button onClick={() => setIsAdding(false)} className="btn-ghost" style={{ padding: '2px 8px' }}>×</button>
                                            </div>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => setIsAdding(true)}
                                            className="btn-ghost"
                                            style={{ width: '100%', marginTop: '0.4rem', fontSize: '0.7rem', padding: '0.3rem', border: '1px dashed rgba(255,255,255,0.1)', color: 'var(--text-dim)' }}
                                        >
                                            + Ajouter un record
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default ExerciseLibrary;
