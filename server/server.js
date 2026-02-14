require('dotenv').config();
const express = require("express");
const app = express();
const cors = require("cors");
const db = require("./database.js");
const bodyParser = require("body-parser");
const { OAuth2Client } = require('google-auth-library');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

app.use(cors());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

const HTTP_PORT = 8000;

// Helper for robust JSON parsing
const safeJsonParse = (str, fallback = []) => {
    try {
        return str ? JSON.parse(str) : fallback;
    } catch (e) {
        console.error("JSON parse error:", e.message);
        return fallback;
    }
};

// Helper for exercise name normalization
const normalizeName = (name) => {
    if (!name) return "";
    return name.trim()
        .toUpperCase()
        .split(/\s+/)
        .map(word => (word.endsWith('S') && word.length > 1) ? word.slice(0, -1) : word)
        .join(' ');
};

// Start server
app.listen(HTTP_PORT, () => {
    console.log("Server running on port %PORT%".replace("%PORT%", HTTP_PORT));
});

// Root endpoint
app.get("/", (req, res, next) => {
    res.json({ "message": "Ok" });
});

// Get all users
app.get("/api/users", (req, res, next) => {
    // Return only names for the legacy switcher OR just for display
    const sql = "select id, name, email from users order by id";
    db.all(sql, [], (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": rows
        });
    });
});

// Google Login Endpoint
app.post("/api/auth/google", async (req, res) => {
    const { credential } = req.body;
    try {
        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        const { sub: googleId, email, name, picture } = payload;

        // Check if user exists by google_id
        const sql = "SELECT * FROM users WHERE google_id = ?";
        db.get(sql, [googleId], (err, user) => {
            if (err) {
                res.status(400).json({ "error": err.message });
                return;
            }

            if (user) {
                // Update existing user info
                db.run("UPDATE users SET name = ?, email = ? WHERE google_id = ?", [name, email, googleId]);
                res.json({ "message": "success", "data": { ...user, name, email, picture } });
            } else {
                // Check if user exists by email (to link legacy account)
                const emailSql = "SELECT * FROM users WHERE email = ?";
                db.get(emailSql, [email], (err, existingByEmail) => {
                    if (existingByEmail) {
                        // Link existing account
                        db.run("UPDATE users SET google_id = ?, name = ? WHERE id = ?", [googleId, name, existingByEmail.id], (err) => {
                            if (err) {
                                res.status(400).json({ "error": err.message });
                                return;
                            }
                            res.json({
                                "message": "success",
                                "data": { ...existingByEmail, google_id: googleId, name, picture }
                            });
                        });
                    } else {
                        // Create new user
                        const insertSql = "INSERT INTO users (name, google_id, email) VALUES (?, ?, ?)";
                        db.run(insertSql, [name, googleId, email], function (err) {
                            if (err) {
                                res.status(400).json({ "error": err.message });
                                return;
                            }
                            res.json({
                                "message": "success",
                                "data": { id: this.lastID, name, email, googleId, picture }
                            });
                        });
                    }
                });
            }
        });
    } catch (error) {
        console.error("Google Auth Error:", error);
        res.status(401).json({ "error": "Invalid credential" });
    }
});

// Get all exercises for a specific date (default today)
app.get("/api/exercises", (req, res, next) => {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const userId = req.query.user_id;

    let sql = "select * from exercises where date = ?";
    let params = [date];

    if (userId) {
        sql += " and user_id = ?";
        params.push(userId);
    }

    sql += " order by sort_order asc";

    db.all(sql, params, (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        // Parse details JSON string
        const exercises = rows.map(row => ({
            ...row,
            details: safeJsonParse(row.details)
        }));
        res.json({
            "message": "success",
            "data": exercises
        });
    });
});

// Root endpoint for library pre-check
app.get("/api/library/check", (req, res) => {
    res.json({ "status": "ok" });
});

// Get list of unique session names for a date
app.get("/api/sessions", (req, res, next) => {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const userId = req.query.user_id;

    let sql = "SELECT name as session_name FROM sessions WHERE date = ?";
    let params = [date];

    if (userId) {
        sql += " and user_id = ?";
        params.push(userId);
    }

    sql += " ORDER BY name";

    db.all(sql, params, (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": rows.map(row => row.session_name).filter(s => s)
        });
    });
});

// Get Personal Records (PR) profile for each unique exercise
app.get("/api/library", (req, res, next) => {
    const userId = req.query.user_id;
    if (!userId) {
        res.status(400).json({ "error": "No user_id specified" });
        return;
    }

    // Task: Merge data from exercises (history) and record_overrides (manual)
    const sqlExercises = "SELECT name, details FROM exercises WHERE user_id = ? ORDER BY name ASC";
    const sqlOverrides = "SELECT exercise_name, reps, manual_weight, is_hidden FROM record_overrides WHERE user_id = ?";

    db.all(sqlExercises, [userId], (err, exRows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }

        db.all(sqlOverrides, [userId], (err, ovRows) => {
            if (err) {
                res.status(400).json({ "error": err.message });
                return;
            }

            const libraryMap = {};

            // 1. Process Historical Data
            exRows.forEach(row => {
                const normalizedName = normalizeName(row.name);
                if (!libraryMap[normalizedName]) {
                    libraryMap[normalizedName] = {
                        name: normalizedName,
                        records: {} // reps -> { historyMax: 0, manual: 0 }
                    };
                }

                const sets = safeJsonParse(row.details);
                sets.forEach(set => {
                    const reps = parseInt(set.reps);
                    const weight = parseFloat(set.weight);
                    if (!isNaN(reps) && !isNaN(weight)) {
                        if (!libraryMap[normalizedName].records[reps]) {
                            libraryMap[normalizedName].records[reps] = { historyMax: weight, manual: 0 };
                        } else if (weight > libraryMap[normalizedName].records[reps].historyMax) {
                            libraryMap[normalizedName].records[reps].historyMax = weight;
                        }
                    }
                });
            });

            // 2. Process Manual Overrides
            ovRows.forEach(ov => {
                const normalizedName = normalizeName(ov.exercise_name);
                if (!libraryMap[normalizedName]) {
                    libraryMap[normalizedName] = { name: normalizedName, records: {} };
                }

                if (ov.is_hidden) {
                    // Mark as hidden in the map so it's excluded later
                    libraryMap[normalizedName].records[ov.reps] = { isHidden: true };
                } else {
                    if (!libraryMap[normalizedName].records[ov.reps]) {
                        libraryMap[normalizedName].records[ov.reps] = { historyMax: 0, manual: ov.manual_weight };
                    } else {
                        libraryMap[normalizedName].records[ov.reps].manual = ov.manual_weight;
                    }
                }
            });

            // 3. Format result: Max Wins + Filter Hidden
            const library = Object.values(libraryMap).map(ex => {
                const details = Object.keys(ex.records)
                    .map(repsKey => {
                        const reps = parseInt(repsKey);
                        const record = ex.records[reps];

                        if (record.isHidden) return null;

                        const { historyMax, manual } = record;
                        const bestWeight = Math.max(historyMax || 0, manual || 0);

                        // If both are 0 (e.g. after a hide logic cleanup), might want to skip
                        if (bestWeight === 0 && !manual) return null;

                        return {
                            reps,
                            weight: bestWeight,
                            isManual: (manual || 0) > (historyMax || 0),
                            historyWeight: historyMax || 0,
                            manualWeight: manual || 0
                        };
                    })
                    .filter(d => d !== null)
                    .sort((a, b) => a.reps - b.reps);

                return {
                    id: ex.name,
                    name: ex.name,
                    details: details
                };
            }).filter(ex => ex.details.length > 0);

            res.json({ "message": "success", "data": library });
        });
    });
});

// Save or update a manual record override
app.post("/api/library/override", (req, res) => {
    const { user_id, exercise_name, reps, manual_weight, is_hidden } = req.body;
    if (!user_id || !exercise_name || reps === undefined) {
        res.status(400).json({ "error": "Missing parameters" });
        return;
    }

    const weight = manual_weight !== undefined ? manual_weight : 0;
    const hidden = is_hidden ? 1 : 0;

    const sql = `INSERT INTO record_overrides (user_id, exercise_name, reps, manual_weight, is_hidden) 
                 VALUES (?, ?, ?, ?, ?)
                 ON CONFLICT(user_id, exercise_name, reps) DO UPDATE SET manual_weight = EXCLUDED.manual_weight, is_hidden = EXCLUDED.is_hidden`;

    db.run(sql, [user_id, normalizeName(exercise_name), reps, weight, hidden], function (err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({ "message": "success", "id": this.lastID });
    });
});

// Delete a manual override or hide a historical record
app.delete("/api/library/override", (req, res) => {
    const { user_id, exercise_name, reps } = req.query;
    if (!user_id || !exercise_name || reps === undefined) {
        res.status(400).json({ "error": "Missing parameters" });
        return;
    }

    // Checking if there is a manual weight or if we just want to hide a historical record
    // The logic requested: Deleting a manual record removes it; deleting a historical record hides it.
    // 1. Check if it's a manual record that exceeds history
    // For simplicity, we can just delete the override row if manual_weight > 0 and is_hidden is 0.
    // If we want to hide it, we set is_hidden = 1.

    // We'll expose a 'hide' vs 'delete' distinction or just handle it:
    // If the user clicks 'Trash':
    // - If it was a manual entry only: DELETE the row.
    // - If it was historical: INSERT/UPDATE with is_hidden = 1.

    // Let's implement a toggle-like or explicit 'hide' logic in the POST, and use DELETE for "Clear manual override"
    const sql = "DELETE FROM record_overrides WHERE user_id = ? AND exercise_name = ? AND reps = ?";
    db.run(sql, [user_id, normalizeName(exercise_name), parseInt(reps)], function (err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({ "message": "success", "changes": this.changes });
    });
});

// Create a new session
app.post("/api/sessions", (req, res, next) => {
    const { name, date, user_id } = req.body;
    if (!name || !date || !user_id) {
        res.status(400).json({ "error": "Missing name, date or user_id" });
        return;
    }

    const sql = "INSERT OR IGNORE INTO sessions (name, date, user_id) VALUES (?,?,?)";
    db.run(sql, [name, date, user_id], function (err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({ "message": "success", "id": this.lastID });
    });
});

// Get list of dates with workouts
app.get("/api/history/dates", (req, res, next) => {
    const userId = req.query.user_id;
    let sql = "SELECT DISTINCT date FROM exercises";
    let params = [];

    if (userId) {
        sql += " WHERE user_id = ?";
        params.push(userId);
    }

    sql += " ORDER BY date DESC";

    db.all(sql, params, (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": rows.map(row => row.date).filter(d => d) // filter out nulls if any
        });
    });
});

// Create a new exercise
app.post("/api/exercises", (req, res, next) => {
    const errors = [];
    if (!req.body.name) {
        errors.push("No name specified");
    }
    if (errors.length) {
        res.status(400).json({ "error": errors.join(",") });
        return;
    }
    const data = {
        name: req.body.name ? req.body.name.trim() : "",
        details: req.body.details ? JSON.stringify(req.body.details) : '[]',
        date: req.body.date || new Date().toISOString().split('T')[0],
        session_name: req.body.session_name || 'Séance libre',
        user_id: req.body.user_id
    }

    if (!data.user_id) {
        res.status(400).json({ "error": "No user_id specified" });
        return;
    }

    // Get the next sort_order for this session
    const getSortSql = "SELECT COALESCE(MAX(sort_order), -1) + 1 as next_order FROM exercises WHERE date = ? AND session_name = ? AND user_id = ?";
    db.get(getSortSql, [data.date, data.session_name, data.user_id], (err, row) => {
        const sort_order = row ? row.next_order : 0;
        const sql = 'INSERT INTO exercises (name, details, date, session_name, sort_order, user_id) VALUES (?,?,?,?,?,?)';
        const params = [data.name, data.details, data.date, data.session_name, sort_order, data.user_id];
        db.run(sql, params, function (err, result) {
            if (err) {
                res.status(400).json({ "error": err.message });
                return;
            }
            res.json({
                "message": "success",
                "data": data,
                "id": this.lastID
            });
        });
    });
});

// Update an exercise
app.put("/api/exercises/:id", (req, res, next) => {
    const data = {
        name: req.body.name ? req.body.name.trim() : null,
        details: req.body.details ? JSON.stringify(req.body.details) : null,
        session_name: req.body.session_name
    }
    db.run(
        `UPDATE exercises set name = ?, details = coalesce(?, details), session_name = coalesce(?, session_name) WHERE id = ?`,
        [data.name, data.details, data.session_name, req.params.id],
        function (err, result) {
            if (err) {
                res.status(400).json({ "error": err.message });
                return;
            }
            res.json({
                message: "success",
                data: data,
                changes: this.changes
            });
        });
});

// Delete an exercise
app.delete("/api/exercises/:id", (req, res, next) => {
    db.run(
        'DELETE FROM exercises WHERE id = ?',
        req.params.id,
        function (err, result) {
            if (err) {
                res.status(400).json({ "error": err.message });
                return;
            }
            res.json({ "message": "deleted", changes: this.changes });
        });
});

// Update sorting order
app.put("/api/exercises/reorder", (req, res, next) => {
    const { exercises } = req.body; // Array of { id, sort_order }
    if (!exercises || !Array.isArray(exercises)) {
        res.status(400).json({ "error": "Invalid input" });
        return;
    }

    const stmt = db.prepare("UPDATE exercises SET sort_order = ? WHERE id = ?");
    db.serialize(() => {
        exercises.forEach(ex => {
            stmt.run(ex.sort_order, ex.id);
        });
        stmt.finalize((err) => {
            if (err) {
                res.status(400).json({ "error": err.message });
                return;
            }
            res.json({ "message": "success" });
        });
    });
});

// Delete a session
app.delete("/api/sessions", (req, res, next) => {
    const { date, session_name, user_id } = req.query;
    if (!date || !session_name || !user_id) {
        res.status(400).json({ "error": "Missing date, session_name or user_id" });
        return;
    }

    const deleteExercises = "DELETE FROM exercises WHERE date = ? AND session_name = ? AND user_id = ?";
    const deleteSession = "DELETE FROM sessions WHERE date = ? AND name = ? AND user_id = ?";

    db.serialize(() => {
        db.run(deleteExercises, [date, session_name, user_id]);
        db.run(deleteSession, [date, session_name, user_id], function (err) {
            if (err) {
                res.status(400).json({ "error": err.message });
                return;
            }
            res.json({ "message": "success", "changes": this.changes });
        });
    });
});

// Default response for any other request
app.use(function (req, res) {
    res.status(404);
});
