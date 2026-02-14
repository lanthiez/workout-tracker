import { useState } from 'react';

function ExerciseItem({ exercise, onDelete, onUpdate, onDragStart, onDragOver, onDrop, isDragging }) {
    const [isEditing, setIsEditing] = useState(false);

    // Edit State
    const [editName, setEditName] = useState(exercise.name);
    const [editSets, setEditSets] = useState(exercise.details || []);

    const startEditing = () => {
        setEditName(exercise.name);
        setEditSets(exercise.details ? [...exercise.details] : []);
        setIsEditing(true);
    };

    const handleSetChange = (index, field, value) => {
        const newSets = [...editSets];
        newSets[index][field] = value;
        setEditSets(newSets);
    };

    const addSet = () => {
        const lastSet = editSets.length > 0 ? editSets[editSets.length - 1] : { reps: '', weight: '' };
        setEditSets([...editSets, { ...lastSet }]);
    };

    const removeSet = (index) => {
        const newSets = editSets.filter((_, i) => i !== index);
        setEditSets(newSets);
    };

    const cancelEdit = () => {
        setIsEditing(false);
    };

    const saveEdit = () => {
        onUpdate(exercise.id, {
            ...exercise,
            name: editName,
            details: editSets
        });
        setIsEditing(false);
    };

    if (isEditing) {
        return (
            <div className="exercise-item editing">
                <div className="edit-form-full">
                    <div className="form-group">
                        <label>Exercise Name</label>
                        <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="edit-input-name"
                        />
                    </div>

                    <div className="edit-sets-container">
                        <label>Sets</label>
                        {editSets.map((set, index) => (
                            <div key={index} className="edit-set-row">
                                <span className="set-label">#{index + 1}</span>
                                <input
                                    type="number"
                                    placeholder="Reps"
                                    value={set.reps}
                                    onChange={(e) => handleSetChange(index, 'reps', e.target.value)}
                                    className="edit-input-small"
                                />
                                <span className="unit">RM</span>
                                <input
                                    type="number"
                                    placeholder="Kg"
                                    value={set.weight}
                                    onChange={(e) => handleSetChange(index, 'weight', e.target.value)}
                                    className="edit-input-small"
                                />
                                <span className="unit">kg</span>
                                <button
                                    onClick={() => removeSet(index)}
                                    className="btn-icon-delete"
                                    title="Remove Set"
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                    </div>

                    <button onClick={addSet} className="btn-secondary btn-sm" style={{ marginBottom: '1rem' }}>
                        + Add Set
                    </button>

                    <div className="edit-actions">
                        <button onClick={saveEdit} className="btn-primary">Save Changes</button>
                        <button onClick={cancelEdit} className="btn-ghost">Cancel</button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div
            className={`exercise-item ${isDragging ? 'dragging' : ''}`}
            draggable
            onDragStart={(e) => onDragStart(e, exercise.id)}
            onDragOver={(e) => onDragOver(e, exercise.id)}
            onDrop={(e) => onDrop(e, exercise.id)}
        >
            <div className="exercise-header">
                <div className="drag-handle" title="Drag to reorder">⋮⋮</div>
                <span className="exercise-name">
                    {exercise.name.charAt(0).toUpperCase() + exercise.name.slice(1).toLowerCase()}
                </span>
                <div className="actions">
                    <button onClick={startEditing} className="btn-icon-edit" title="Edit">✎</button>
                    <button
                        onClick={() => onDelete(exercise.id)}
                        className="btn-icon-delete"
                        title="Delete"
                    >
                        🗑
                    </button>
                </div>
            </div>

            <div className="exercise-details">
                {exercise.details && exercise.details.length > 0 ? (
                    <div className="sets-grid">
                        {exercise.details.map((set, idx) => (
                            <div key={idx} className="set-badge">
                                <span className="set-number">Set {idx + 1}</span>
                                <span className="set-data">{set.reps} <small>RM</small></span>
                                <span className="set-separator">×</span>
                                <span className="set-data">{set.weight} <small>kg</small></span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <span className="no-data">No sets logged</span>
                )}
            </div>
        </div>
    );
}

function ExerciseList({ exercises, onDelete, onUpdate, onReorder }) {
    const normalizeName = (name) => {
        if (!name) return "";
        return name.trim()
            .toUpperCase()
            .split(/\s+/)
            .map(word => (word.endsWith('S') && word.length > 1) ? word.slice(0, -1) : word)
            .join(' ');
    };

    const [editingId, setEditingId] = useState(null);
    const [draggingId, setDraggingId] = useState(null);

    const handleDragStart = (e, id) => {
        setDraggingId(id);
        e.dataTransfer.setData('text/plain', id);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e, id) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDrop = (e, targetId) => {
        e.preventDefault();
        const draggedId = Number(e.dataTransfer.getData('text/plain'));

        if (draggedId === targetId) {
            setDraggingId(null);
            return;
        }

        const draggedIdx = exercises.findIndex(ex => ex.id === draggedId);
        const targetIdx = exercises.findIndex(ex => ex.id === targetId);

        if (draggedIdx === -1 || targetIdx === -1) {
            setDraggingId(null);
            return;
        }

        const newExercises = [...exercises];
        const [draggedItem] = newExercises.splice(draggedIdx, 1);
        newExercises.splice(targetIdx, 0, draggedItem);

        onReorder(newExercises);
        setDraggingId(null);
    };

    if (exercises.length === 0) {
        return <div className="empty-state">No exercises found for this session. Add one above!</div>;
    }

    return (
        <div className="exercise-list">
            {exercises.map(exercise => (
                <ExerciseItem
                    key={exercise.id}
                    exercise={exercise}
                    onDelete={onDelete}
                    onUpdate={onUpdate}
                    onDragStart={handleDragStart}
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    isDragging={draggingId === exercise.id}
                />
            ))}
        </div>
    );
}

export default ExerciseList;

