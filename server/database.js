const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dataDir = path.resolve(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const DBSOURCE = path.resolve(dataDir, "workout.db");

let db = new sqlite3.Database(DBSOURCE, (err) => {
    if (err) {
        console.error(err.message);
        throw err;
    } else {
        console.log('Connected to the SQLite database.');

        db.serialize(() => {
            // 1. Create Users Table
            db.run(`CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE,
                google_id TEXT UNIQUE,
                email TEXT
            )`, (err) => {
                if (!err) {
                    db.run("INSERT OR IGNORE INTO users (id, name, email) VALUES (1, 'Thibault', 'thibaultlanthiez@gmail.com')");
                    db.run("INSERT OR IGNORE INTO users (id, name) VALUES (2, 'Quentin')");

                    // Cleanup in case id 1 exists but without email
                    db.run("UPDATE users SET email = 'thibaultlanthiez@gmail.com' WHERE id = 1 AND email IS NULL");

                    // Add columns if they don't exist (migration)
                    db.all("PRAGMA table_info(users)", [], (err, rows) => {
                        if (err) return;
                        const columns = rows.map(r => r.name);
                        if (!columns.includes('google_id')) {
                            db.run("ALTER TABLE users ADD COLUMN google_id TEXT");
                        }
                        if (!columns.includes('email')) {
                            db.run("ALTER TABLE users ADD COLUMN email TEXT");
                        }
                    });
                }
            });

            // 2. Create Exercises Table (or ensure it exists)
            db.run(`CREATE TABLE IF NOT EXISTS exercises (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name text,
                details text,
                date text,
                session_name text DEFAULT 'Séance libre',
                sort_order INTEGER DEFAULT 0,
                user_id INTEGER
            )`);

            // 3. Migrate Exercises Schema
            db.all("PRAGMA table_info(exercises)", [], (err, rows) => {
                if (err) return;
                const columns = rows.map(r => r.name);

                if (!columns.includes('date')) db.run("ALTER TABLE exercises ADD COLUMN date TEXT");
                if (!columns.includes('session_name')) db.run("ALTER TABLE exercises ADD COLUMN session_name TEXT DEFAULT 'Séance libre'");
                if (!columns.includes('sort_order')) db.run("ALTER TABLE exercises ADD COLUMN sort_order INTEGER DEFAULT 0");
                if (!columns.includes('user_id')) {
                    db.run("ALTER TABLE exercises ADD COLUMN user_id INTEGER", () => {
                        db.run("UPDATE exercises SET user_id = 1 WHERE user_id IS NULL");
                    });
                } else {
                    db.run("UPDATE exercises SET user_id = 1 WHERE user_id IS NULL");
                }

                // Content fixes
                db.run("UPDATE exercises SET session_name = 'Séance libre' WHERE session_name = 'General Workout'");
            });

            // 4. Create Sessions Table
            db.run(`CREATE TABLE IF NOT EXISTS sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT,
                date TEXT,
                user_id INTEGER,
                UNIQUE(name, date, user_id)
            )`);

            // 5. Migrate Sessions Schema
            db.all("PRAGMA table_info(sessions)", [], (err, rows) => {
                if (err) return;
                const columns = rows.map(r => r.name);

                if (!columns.includes('user_id')) {
                    db.run("ALTER TABLE sessions ADD COLUMN user_id INTEGER", () => {
                        db.run("UPDATE sessions SET user_id = 1 WHERE user_id IS NULL");
                    });
                } else {
                    db.run("UPDATE sessions SET user_id = 1 WHERE user_id IS NULL");
                }
            });

            // 6. Create Record Overrides Table
            db.run(`CREATE TABLE IF NOT EXISTS record_overrides (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                exercise_name TEXT,
                reps INTEGER,
                manual_weight REAL,
                is_hidden BOOLEAN DEFAULT 0,
                UNIQUE(user_id, exercise_name, reps)
            )`, (err) => {
                if (!err) {
                    db.all("PRAGMA table_info(record_overrides)", [], (err, rows) => {
                        if (err) return;
                        const columns = rows.map(r => r.name);
                        if (!columns.includes('is_hidden')) {
                            db.run("ALTER TABLE record_overrides ADD COLUMN is_hidden BOOLEAN DEFAULT 0");
                        }
                    });
                }
            });
            // 7. Cross-table Sync (must happen after columns exist)
            // We use a small timeout or additional serialize layer to be safe with the async ALTERs above
            // But db.serialize handles the *start* of each command. The callbacks are still async.
            // Let's place the final sync in a separate step.
        });

        // After initial serialize, do the sync. 
        // Using a slight delay to ensure ALTERs finished (SQLite is fast, but just in case)
        setTimeout(() => {
            db.serialize(() => {
                const today = new Date().toISOString().split('T')[0];
                db.run("INSERT OR IGNORE INTO sessions (name, date, user_id) VALUES (?,?,1)", ["Séance libre", today]);
                // Only sync from exercises IF we are sure user_id column exists
                db.run("INSERT OR IGNORE INTO sessions (name, date, user_id) SELECT DISTINCT session_name, date, user_id FROM exercises WHERE user_id IS NOT NULL");
                console.log("Database migration and sync completed.");
            });
        }, 500);
    }
});

module.exports = db;
