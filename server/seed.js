const db = require("./database.js");

// Generate dates for the last 30 days
function getDateDaysAgo(daysAgo) {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    return date.toISOString().split('T')[0];
}

const exercises = [
    // 28 days ago - Push Day
    {
        date: getDateDaysAgo(28),
        name: "Bench Press",
        session_name: "Push Day",
        details: JSON.stringify([{ reps: 8, weight: 50 }, { reps: 8, weight: 50 }, { reps: 6, weight: 55 }])
    },
    {
        date: getDateDaysAgo(28),
        name: "Squats",
        session_name: "Push Day",
        details: JSON.stringify([{ reps: 12, weight: 60 }, { reps: 10, weight: 60 }])
    },
    // 25 days ago - Pull Day
    {
        date: getDateDaysAgo(25),
        name: "Deadlift",
        session_name: "Pull Day",
        details: JSON.stringify([{ reps: 5, weight: 80 }, { reps: 5, weight: 80 }, { reps: 4, weight: 85 }])
    },
    {
        date: getDateDaysAgo(25),
        name: "Pull-ups",
        session_name: "Pull Day",
        details: JSON.stringify([{ reps: 8, weight: 0 }, { reps: 7, weight: 0 }, { reps: 6, weight: 0 }])
    },
    // 21 days ago - Upper Body
    {
        date: getDateDaysAgo(21),
        name: "Bench Press",
        session_name: "Upper Body",
        details: JSON.stringify([{ reps: 8, weight: 52 }, { reps: 8, weight: 52 }, { reps: 7, weight: 55 }])
    },
    {
        date: getDateDaysAgo(21),
        name: "Pushups",
        session_name: "Upper Body",
        details: JSON.stringify([{ reps: 20, weight: 0 }, { reps: 18, weight: 0 }, { reps: 15, weight: 0 }])
    },
    // 18 days ago - Leg Day
    {
        date: getDateDaysAgo(18),
        name: "Squats",
        session_name: "Leg Day",
        details: JSON.stringify([{ reps: 12, weight: 65 }, { reps: 10, weight: 65 }, { reps: 8, weight: 70 }])
    },
    {
        date: getDateDaysAgo(18),
        name: "Leg Press",
        session_name: "Leg Day",
        details: JSON.stringify([{ reps: 15, weight: 100 }, { reps: 12, weight: 110 }])
    },
    // 14 days ago - Back & Biceps
    {
        date: getDateDaysAgo(14),
        name: "Deadlift",
        session_name: "Back & Biceps",
        details: JSON.stringify([{ reps: 5, weight: 85 }, { reps: 5, weight: 85 }, { reps: 3, weight: 90 }])
    },
    {
        date: getDateDaysAgo(14),
        name: "Rows",
        session_name: "Back & Biceps",
        details: JSON.stringify([{ reps: 10, weight: 40 }, { reps: 10, weight: 40 }, { reps: 8, weight: 45 }])
    },
    // 10 days ago - Chest & Triceps
    {
        date: getDateDaysAgo(10),
        name: "Bench Press",
        session_name: "Chest & Triceps",
        details: JSON.stringify([{ reps: 8, weight: 55 }, { reps: 8, weight: 55 }, { reps: 6, weight: 57 }])
    },
    {
        date: getDateDaysAgo(10),
        name: "Dips",
        session_name: "Chest & Triceps",
        details: JSON.stringify([{ reps: 12, weight: 0 }, { reps: 10, weight: 0 }, { reps: 8, weight: 0 }])
    },
    // 7 days ago - Lower Body
    {
        date: getDateDaysAgo(7),
        name: "Squats",
        session_name: "Lower Body",
        details: JSON.stringify([{ reps: 10, weight: 70 }, { reps: 10, weight: 70 }, { reps: 8, weight: 75 }])
    },
    {
        date: getDateDaysAgo(7),
        name: "Lunges",
        session_name: "Lower Body",
        details: JSON.stringify([{ reps: 12, weight: 20 }, { reps: 12, weight: 20 }])
    },
    // 5 days ago - Full Body
    {
        date: getDateDaysAgo(5),
        name: "Pull-ups",
        session_name: "Full Body",
        details: JSON.stringify([{ reps: 10, weight: 0 }, { reps: 8, weight: 0 }, { reps: 7, weight: 0 }])
    },
    {
        date: getDateDaysAgo(5),
        name: "Deadlift",
        session_name: "Full Body",
        details: JSON.stringify([{ reps: 5, weight: 90 }, { reps: 5, weight: 90 }, { reps: 4, weight: 92 }])
    },
    // 3 days ago - Push Day
    {
        date: getDateDaysAgo(3),
        name: "Bench Press",
        session_name: "Push Day",
        details: JSON.stringify([{ reps: 8, weight: 57 }, { reps: 8, weight: 57 }, { reps: 7, weight: 60 }])
    },
    {
        date: getDateDaysAgo(3),
        name: "Pushups",
        session_name: "Push Day",
        details: JSON.stringify([{ reps: 25, weight: 0 }, { reps: 22, weight: 0 }, { reps: 20, weight: 0 }])
    },
    // Yesterday - Leg Day
    {
        date: getDateDaysAgo(1),
        name: "Squats",
        session_name: "Leg Day",
        details: JSON.stringify([{ reps: 10, weight: 75 }, { reps: 10, weight: 75 }, { reps: 8, weight: 80 }])
    },
    {
        date: getDateDaysAgo(1),
        name: "Leg Press",
        session_name: "Leg Day",
        details: JSON.stringify([{ reps: 15, weight: 120 }, { reps: 12, weight: 130 }])
    },
    // Today - Pull Day
    {
        date: getDateDaysAgo(0),
        name: "Deadlift",
        session_name: "Pull Day",
        details: JSON.stringify([{ reps: 5, weight: 92 }, { reps: 5, weight: 92 }, { reps: 5, weight: 95 }])
    },
    {
        date: getDateDaysAgo(0),
        name: "Pull-ups",
        session_name: "Pull Day",
        details: JSON.stringify([{ reps: 12, weight: 0 }, { reps: 10, weight: 0 }, { reps: 8, weight: 0 }])
    }
];

console.log("Seeding data...");

db.serialize(() => {
    const stmt = db.prepare("INSERT INTO exercises (name, details, date, session_name) VALUES (?, ?, ?, ?)");
    exercises.forEach(ex => {
        stmt.run(ex.name, ex.details, ex.date, ex.session_name, (err) => {
            if (err) console.error("Error inserting", ex.name, err);
            else console.log("Inserted", ex.name, "for", ex.date);
        });
    });
    stmt.finalize(() => {
        console.log("Done seeding.");
    });
});
