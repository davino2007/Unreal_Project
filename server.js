const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = 3000;
const REQUIRED_PUBLIC_COUNT = 5;
const REQUIRED_PRIVATE_COUNT = 5;
const REQUIRED_TOTAL = REQUIRED_PUBLIC_COUNT + REQUIRED_PRIVATE_COUNT;

const rootDir = __dirname;
const uploadRoot = path.join(rootDir, "uploads");
const publicUploadDir = path.join(uploadRoot, "public");
const privateUploadDir = path.join(uploadRoot, "private");

[uploadRoot, publicUploadDir, privateUploadDir].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(rootDir, "public")));
app.use("/uploads/public", express.static(publicUploadDir));

const db = new sqlite3.Database(path.join(rootDir, "graduation.db"));

const dbRun = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
const dbGet = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
const dbAll = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });

async function setupDatabase() {
  await dbRun(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      full_name TEXT NOT NULL,
      student_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      student_name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      submission_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      note TEXT,
      spotify_url TEXT,
      visibility TEXT NOT NULL CHECK(visibility IN ('public', 'private')),
      photo_path TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(submission_id) REFERENCES submissions(id)
    )
  `);

  const submissionColumns = await dbAll("PRAGMA table_info(submissions)");
  const hasUserId = submissionColumns.some((col) => col.name === "user_id");
  if (!hasUserId) {
    await dbRun("ALTER TABLE submissions ADD COLUMN user_id INTEGER");
  }
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const idx = file.fieldname.split("_")[1];
    const visibility = (
      req.body.visibility ||
      (idx ? req.body[`visibility_${idx}`] : "") ||
      "public"
    ).toLowerCase();
    cb(null, visibility === "private" ? privateUploadDir : publicUploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "");
    cb(null, `${Date.now()}_${Math.round(Math.random() * 1e9)}${ext}`);
  }
});

const upload = multer({ storage });

function extractSpotifyTrackId(url) {
  if (!url) return "";
  const input = url.trim();
  const directMatch = input.match(/spotify:track:([a-zA-Z0-9]+)/);
  if (directMatch) return directMatch[1];
  const webMatch = input.match(/open\.spotify\.com\/track\/([a-zA-Z0-9]+)/);
  return webMatch ? webMatch[1] : "";
}

async function authMiddleware(req, res, next) {
  try {
    const tokenHeader = req.headers.authorization || "";
    const token = tokenHeader.startsWith("Bearer ") ? tokenHeader.slice(7).trim() : "";
    if (!token) return res.status(401).json({ error: "Belum login." });

    const session = await dbGet(
      `
      SELECT s.token, u.id, u.username, u.full_name, u.student_name
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
      `,
      [token]
    );

    if (!session) return res.status(401).json({ error: "Session tidak valid." });
    req.auth = session;
    next();
  } catch (error) {
    res.status(500).json({ error: "Gagal memvalidasi session." });
  }
}

app.post("/api/auth/register", async (req, res) => {
  try {
    const username = (req.body.username || "").trim().toLowerCase();
    const password = (req.body.password || "").trim();
    const fullName = (req.body.fullName || "").trim();
    const studentName = (req.body.studentName || "").trim();

    if (!username || !password || !fullName) {
      return res.status(400).json({ error: "Username, password, dan nama lengkap wajib diisi." });
    }

    await dbRun(
      "INSERT INTO users (username, password, full_name, student_name) VALUES (?, ?, ?, ?)",
      [username, password, fullName, studentName || fullName]
    );
    res.json({ ok: true, message: "Registrasi berhasil. Silakan login." });
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) {
      return res.status(400).json({ error: "Username sudah dipakai." });
    }
    res.status(500).json({ error: "Gagal registrasi akun." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const username = (req.body.username || "").trim().toLowerCase();
    const password = (req.body.password || "").trim();

    const user = await dbGet(
      "SELECT id, username, full_name, student_name FROM users WHERE username = ? AND password = ?",
      [username, password]
    );
    if (!user) return res.status(401).json({ error: "Username atau password salah." });

    const token = crypto.randomUUID();
    await dbRun("INSERT INTO sessions (token, user_id) VALUES (?, ?)", [token, user.id]);
    res.json({ ok: true, token, user });
  } catch (error) {
    res.status(500).json({ error: "Gagal login." });
  }
});

app.post("/api/auth/logout", authMiddleware, async (req, res) => {
  await dbRun("DELETE FROM sessions WHERE token = ?", [req.auth.token]);
  res.json({ ok: true });
});

app.get("/api/auth/me", authMiddleware, async (req, res) => {
  res.json({
    id: req.auth.id,
    username: req.auth.username,
    fullName: req.auth.full_name,
    studentName: req.auth.student_name || req.auth.full_name
  });
});

app.put("/api/auth/me", authMiddleware, async (req, res) => {
  try {
    const fullName = (req.body.fullName || "").trim();
    const studentName = (req.body.studentName || "").trim();
    if (!fullName) return res.status(400).json({ error: "Nama lengkap wajib diisi." });

    await dbRun("UPDATE users SET full_name = ?, student_name = ? WHERE id = ?", [
      fullName,
      studentName || fullName,
      req.auth.id
    ]);
    res.json({ ok: true, message: "Akun berhasil diperbarui." });
  } catch (error) {
    res.status(500).json({ error: "Gagal update akun." });
  }
});

app.post("/api/submit", authMiddleware, upload.single("photo"), async (req, res) => {
  try {
    const studentName = (req.body.studentName || req.auth.student_name || req.auth.full_name || "").trim();
    if (!studentName) return res.status(400).json({ error: "Nama siswa wajib diisi." });
    const title = (req.body.title || "").trim();
    const note = (req.body.note || "").trim();
    const spotifyUrl = (req.body.spotify || "").trim();
    const visibility = (req.body.visibility || "public").toLowerCase() === "private" ? "private" : "public";
    const file = req.file;

    if (!title) return res.status(400).json({ error: "Judul favorit wajib diisi." });
    if (!file) return res.status(400).json({ error: "Foto wajib diupload." });

    const countRow = await dbGet(
      `
      SELECT
        SUM(CASE WHEN f.visibility = 'public' THEN 1 ELSE 0 END) AS public_count,
        SUM(CASE WHEN f.visibility = 'private' THEN 1 ELSE 0 END) AS private_count
      FROM favorites f
      JOIN submissions s ON s.id = f.submission_id
      WHERE s.user_id = ?
      `,
      [req.auth.id]
    );
    const publicCount = Number(countRow?.public_count || 0);
    const privateCount = Number(countRow?.private_count || 0);
    if (visibility === "public" && publicCount >= REQUIRED_PUBLIC_COUNT) {
      return res.status(400).json({ error: "Foto public sudah mencapai batas 5." });
    }
    if (visibility === "private" && privateCount >= REQUIRED_PRIVATE_COUNT) {
      return res.status(400).json({ error: "Foto private sudah mencapai batas 5." });
    }

    const submissionResult = await dbRun(
      "INSERT INTO submissions (user_id, student_name) VALUES (?, ?)",
      [req.auth.id, studentName]
    );
    const submissionId = submissionResult.lastID;

    await dbRun(
      `
      INSERT INTO favorites (submission_id, title, note, spotify_url, visibility, photo_path)
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [submissionId, title, note, spotifyUrl, visibility, file.path]
    );

    res.json({
      ok: true,
      message: "Upload berhasil disimpan.",
      remaining: {
        public: REQUIRED_PUBLIC_COUNT - (publicCount + (visibility === "public" ? 1 : 0)),
        private: REQUIRED_PRIVATE_COUNT - (privateCount + (visibility === "private" ? 1 : 0))
      }
    });
  } catch (error) {
    res.status(500).json({ error: "Gagal menyimpan data favorit." });
  }
});

app.get("/api/public-profiles", async (req, res) => {
  try {
    const rows = await dbAll(
      `
      SELECT s.id AS submission_id, s.student_name, s.created_at,
             f.id AS favorite_id, f.title, f.note, f.spotify_url, f.photo_path
      FROM submissions s
      JOIN favorites f ON f.submission_id = s.id
      WHERE f.visibility = 'public'
      ORDER BY s.created_at DESC, f.id ASC
      `
    );

    const grouped = {};
    rows.forEach((row) => {
      if (!grouped[row.submission_id]) {
        grouped[row.submission_id] = {
          submissionId: row.submission_id,
          studentName: row.student_name,
          createdAt: row.created_at,
          favorites: []
        };
      }

      const normalizedPath = row.photo_path.replace(/\\/g, "/");
      const publicPath = normalizedPath.includes("/uploads/public/")
        ? normalizedPath.substring(normalizedPath.indexOf("/uploads/public/"))
        : "";

      grouped[row.submission_id].favorites.push({
        favoriteId: row.favorite_id,
        title: row.title,
        note: row.note,
        spotifyUrl: row.spotify_url,
        spotifyTrackId: extractSpotifyTrackId(row.spotify_url),
        photoUrl: publicPath
      });
    });
    res.json(Object.values(grouped));
  } catch (error) {
    res.status(500).json({ error: "Gagal mengambil data publik." });
  }
});

app.get("/api/my-uploads", authMiddleware, async (req, res) => {
  try {
    const rows = await dbAll(
      `
      SELECT s.id AS submission_id, s.student_name, s.created_at,
             f.id AS favorite_id, f.title, f.note, f.spotify_url, f.visibility, f.photo_path
      FROM submissions s
      JOIN favorites f ON f.submission_id = s.id
      WHERE s.user_id = ?
      ORDER BY s.created_at DESC, f.id ASC
      `,
      [req.auth.id]
    );

    const grouped = {};
    rows.forEach((row) => {
      if (!grouped[row.submission_id]) {
        grouped[row.submission_id] = {
          submissionId: row.submission_id,
          studentName: row.student_name,
          createdAt: row.created_at,
          favorites: []
        };
      }

      const normalizedPath = row.photo_path.replace(/\\/g, "/");
      const publicPath = normalizedPath.includes("/uploads/public/")
        ? normalizedPath.substring(normalizedPath.indexOf("/uploads/public/"))
        : "";

      grouped[row.submission_id].favorites.push({
        favoriteId: row.favorite_id,
        title: row.title,
        note: row.note,
        visibility: row.visibility,
        spotifyTrackId: extractSpotifyTrackId(row.spotify_url),
        photoUrl: row.visibility === "public" ? publicPath : null
      });
    });

    res.json(Object.values(grouped));
  } catch (error) {
    res.status(500).json({ error: "Gagal mengambil data upload akun." });
  }
});

setupDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server jalan di http://localhost:${PORT}`);
    });
  })
  .catch(() => {
    process.exit(1);
  });
