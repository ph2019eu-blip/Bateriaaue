import express from "express";
import { createServer } from "http";
import { createServer as createViteServer } from "vite";
import multer from "multer";
import fs from "fs";
import AdmZip from "adm-zip";
import archiver from "archiver";

import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadsDir = path.resolve(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

const dbPath = path.resolve(__dirname, "aue.db");
console.log(`Database path: ${dbPath}`);
const db = new Database(dbPath);

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    instrument TEXT,
    birth_date TEXT,
    nickname TEXT,
    registration_number TEXT UNIQUE,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER,
    month INTEGER,
    year INTEGER,
    amount REAL,
    method TEXT DEFAULT 'Pix',
    payment_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (member_id) REFERENCES members(id)
  );

  CREATE TABLE IF NOT EXISTS photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url TEXT NOT NULL,
    category TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Migration: Add columns if they don't exist
try {
  db.prepare("ALTER TABLE members ADD COLUMN birth_date TEXT").run();
} catch (e) {}

try {
  db.prepare("ALTER TABLE members ADD COLUMN nickname TEXT").run();
} catch (e) {}

try {
  db.prepare("ALTER TABLE members ADD COLUMN registration_number TEXT").run();
} catch (e) {}

// Populate missing registration numbers
const membersWithoutReg = db.prepare("SELECT id FROM members WHERE registration_number IS NULL OR registration_number = ''").all() as { id: number }[];
if (membersWithoutReg.length > 0) {
  console.log(`Generating registration numbers for ${membersWithoutReg.length} existing members...`);
  const year = new Date().getFullYear();
  const updateStmt = db.prepare("UPDATE members SET registration_number = ? WHERE id = ?");
  
  const transaction = db.transaction((members) => {
    for (const member of members) {
      const random = Math.floor(1000 + Math.random() * 9000);
      const regNum = `AUE-${year}-${random}`;
      updateStmt.run(regNum, member.id);
    }
  });
  
  try {
    transaction(membersWithoutReg);
    console.log("Successfully populated registration numbers.");
  } catch (err) {
    console.error("Error populating registration numbers:", err);
  }
}

try {
  db.prepare("ALTER TABLE payments ADD COLUMN method TEXT DEFAULT 'Pix'").run();
} catch (e) {}

try {
  db.prepare("ALTER TABLE payments ADD COLUMN payment_date DATETIME DEFAULT CURRENT_TIMESTAMP").run();
} catch (e) {}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  app.use(express.json());

  // Add a generic request logger
  app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
  });

  app.use('/uploads', express.static(uploadsDir));

  // Test route to check if server is reachable
  app.get("/api/test", (req, res) => {
    console.log("Test route hit!");
    res.json({ message: "Server is alive!" });
  });

  // Debug route to check database schema
  app.get("/api/debug/db", (req, res) => {
    try {
      const membersSchema = db.prepare("PRAGMA table_info(members)").all();
      const paymentsSchema = db.prepare("PRAGMA table_info(payments)").all();
      const membersCount = db.prepare("SELECT COUNT(*) as count FROM members").get();
      res.json({ membersSchema, paymentsSchema, membersCount });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // API Routes
  app.get("/api/members", (req, res) => {
    try {
      const members = db.prepare("SELECT * FROM members ORDER BY name ASC").all();
      console.log(`Fetched ${members.length} members`);
      res.json(members);
    } catch (err: any) {
      console.error("Error fetching members:", err);
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/members", (req, res) => {
    const { name, email, phone, instrument, birth_date, nickname, registration_number: providedRegNum } = req.body;
    
    // Check if email already exists
    const existingMember = db.prepare("SELECT * FROM members WHERE email = ?").get(email) as any;
    if (existingMember) {
      console.log("Member already exists, returning existing registration number:", existingMember.registration_number);
      return res.json({ 
        id: existingMember.id, 
        registration_number: existingMember.registration_number,
        message: "Você já está cadastrado! Aqui está seu número." 
      });
    }

    let registration_number = providedRegNum;
    
    if (!registration_number) {
      const year = new Date().getFullYear();
      // Find the highest number for this year to continue sequence
      const lastMember = db.prepare("SELECT registration_number FROM members WHERE registration_number LIKE ? ORDER BY registration_number DESC LIMIT 1").get(`AUE-${year}-%`) as { registration_number: string } | undefined;
      
      let nextNum = 1;
      if (lastMember && lastMember.registration_number) {
        const parts = lastMember.registration_number.split('-');
        if (parts.length === 3) {
          const lastSeq = parseInt(parts[2]);
          if (!isNaN(lastSeq)) {
            nextNum = lastSeq + 1;
          }
        }
      }
      registration_number = `AUE-${year}-${String(nextNum).padStart(4, '0')}`;
    }

    console.log("Attempting to create member:", { name, email, phone, instrument, birth_date, nickname, registration_number });
    try {
      const info = db.prepare(
        "INSERT INTO members (name, email, phone, instrument, birth_date, nickname, registration_number) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(name, email, phone, instrument, birth_date, nickname, registration_number);
      console.log("Member created successfully, ID:", info.lastInsertRowid);
      
      const count = db.prepare("SELECT COUNT(*) as count FROM members").get() as { count: number };
      console.log("Total members in database:", count.count);
      
      res.json({ id: info.lastInsertRowid, registration_number });
    } catch (err: any) {
      console.error("Error creating member:", err);
      if (err.message.includes("UNIQUE constraint failed: members.email")) {
        res.status(400).json({ error: "Este e-mail já está cadastrado." });
      } else if (err.message.includes("UNIQUE constraint failed: members.registration_number")) {
        // Retry with a random number if sequential fails for some reason (collision with old random numbers)
        const random = Math.floor(1000 + Math.random() * 9000);
        const year = new Date().getFullYear();
        const fallbackRegNum = `AUE-${year}-${random}`;
        try {
          const info = db.prepare(
            "INSERT INTO members (name, email, phone, instrument, birth_date, nickname, registration_number) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).run(name, email, phone, instrument, birth_date, nickname, fallbackRegNum);
          res.json({ id: info.lastInsertRowid, registration_number: fallbackRegNum });
        } catch (retryErr: any) {
          res.status(400).json({ error: "Erro ao realizar inscrição. Tente novamente." });
        }
      } else {
        res.status(400).json({ error: "Erro ao realizar inscrição. Verifique os dados e tente novamente." });
      }
    }
  });

  app.get("/api/members/:id/payments", (req, res) => {
    const payments = db.prepare("SELECT * FROM payments WHERE member_id = ? ORDER BY year DESC, month DESC").all(req.params.id);
    res.json(payments);
  });

  app.post("/api/payments", (req, res) => {
    const { member_id, month, year, amount, method, payment_date } = req.body;
    try {
      const info = db.prepare(
        "INSERT INTO payments (member_id, month, year, amount, method, payment_date) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(member_id, month, year, amount, method || 'Pix', payment_date || new Date().toISOString());
      res.json({ id: info.lastInsertRowid });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/payments/:id", (req, res) => {
    const { amount, method } = req.body;
    const { id } = req.params;
    try {
      db.prepare(
        "UPDATE payments SET amount = ?, method = ? WHERE id = ?"
      ).run(amount, method, id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/payments/:id", (req, res) => {
    const { id } = req.params;
    console.log(`Attempting to delete payment with ID: ${id}`);
    try {
      const result = db.prepare("DELETE FROM payments WHERE id = ?").run(id);
      console.log(`DELETE FROM payments WHERE id = ${id} - Rows affected: ${result.changes}`);
      res.json({ success: true });
    } catch (err: any) {
      console.error(`Error deleting payment ${id}:`, err);
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/members/:id/payments", (req, res) => {
    const { id } = req.params;
    console.log(`Attempting to clear history for member with ID: ${id}`);
    try {
      const result = db.prepare("DELETE FROM payments WHERE member_id = ?").run(id);
      console.log(`DELETE FROM payments WHERE member_id = ${id} - Rows affected: ${result.changes}`);
      res.json({ success: true });
    } catch (err: any) {
      console.error(`Error clearing history for member ${id}:`, err);
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/members/:id", (req, res) => {
    const { id } = req.params;
    console.log(`Attempting to delete member with ID: ${id}`);
    try {
      // First, delete associated payments to maintain foreign key constraints
      db.prepare("DELETE FROM payments WHERE member_id = ?").run(id);
      // Then, delete the member
      const result = db.prepare("DELETE FROM members WHERE id = ?").run(id);
      console.log(`DELETE FROM members WHERE id = ${id} - Rows affected: ${result.changes}`);
      if (result.changes > 0) {
        res.json({ success: true });
      } else {
        res.status(404).json({ error: "Member not found" });
      }
    } catch (err: any) {
      console.error(`Error deleting member ${id}:`, err);
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/members/:id", (req, res) => {
    const { name, email, phone, instrument, birth_date, nickname } = req.body;
    const { id } = req.params;
    try {
      db.prepare(
        "UPDATE members SET name = ?, email = ?, phone = ?, instrument = ?, birth_date = ?, nickname = ? WHERE id = ?"
      ).run(name, email, phone, instrument, birth_date, nickname, id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Photos API
  app.get("/api/photos", (req, res) => {
    try {
      const photos = db.prepare("SELECT * FROM photos ORDER BY created_at DESC").all();
      res.json(photos);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/photos", upload.single('photo'), (req, res) => {
    const { category } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: "Nenhuma foto enviada." });
    }

    if (!category) {
      return res.status(400).json({ error: "Categoria não informada." });
    }

    try {
      const url = `/uploads/${file.filename}`;
      const info = db.prepare(
        "INSERT INTO photos (url, category) VALUES (?, ?)"
      ).run(url, category);
      
      res.json({ id: info.lastInsertRowid, url, category });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/photos", (req, res) => {
    try {
      const photos = db.prepare("SELECT url FROM photos").all() as { url: string }[];
      
      for (const photo of photos) {
        const filePath = path.join(__dirname, photo.url);
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch (e) {
            console.error(`Failed to delete file: ${filePath}`, e);
          }
        }
      }

      db.prepare("DELETE FROM photos").run();
      res.json({ success: true, message: "Todas as fotos foram excluídas." });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/photos/:id", (req, res) => {
    const { id } = req.params;
    try {
      const photo = db.prepare("SELECT url FROM photos WHERE id = ?").get(id) as { url: string } | undefined;
      
      if (photo) {
        const filePath = path.join(__dirname, photo.url);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }

      db.prepare("DELETE FROM photos WHERE id = ?").run(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // System Backup API (Full Backup: DB + Uploads)
  app.get("/api/system/backup", (req, res) => {
    try {
      const members = db.prepare("SELECT * FROM members").all();
      const payments = db.prepare("SELECT * FROM payments").all();
      const photos = db.prepare("SELECT * FROM photos").all() as { id: number, url: string, category: string, created_at: string }[];
      
      const dbDump = {
        timestamp: new Date().toISOString(),
        data: {
          members,
          payments,
          photos
        }
      };
      
      res.set('Content-Type', 'application/zip');
      res.set('Content-Disposition', `attachment; filename=aue_system_backup_${new Date().toISOString().split('T')[0]}.zip`);

      const archive = archiver('zip', {
        zlib: { level: 9 } // Sets the compression level.
      });

      archive.on('error', function(err) {
        console.error("Archiver error:", err);
        if (!res.headersSent) {
          res.status(500).send({ error: err.message });
        }
      });

      archive.pipe(res);
      
      // Add database dump
      archive.append(JSON.stringify(dbDump, null, 2), { name: 'aue_system_dump.json' });
      
      // Add photos referenced in database
      let photosAdded = 0;
      let photosMissing = 0;

      for (const photo of photos) {
        try {
          // photo.url is like "/uploads/filename.jpg"
          const filename = path.basename(photo.url);
          const filePath = path.join(uploadsDir, filename);
          
          if (fs.existsSync(filePath)) {
            archive.file(filePath, { name: `uploads/${filename}` });
            photosAdded++;
          } else {
            console.warn(`Photo file missing for ID ${photo.id}: ${filePath}`);
            photosMissing++;
          }
        } catch (err) {
          console.error(`Error adding photo ID ${photo.id} to backup:`, err);
        }
      }

      console.log(`Backup streaming started: ${photosAdded} photos added, ${photosMissing} missing.`);
      
      archive.finalize();
    } catch (err: any) {
      console.error("System backup error:", err);
      if (!res.headersSent) {
        res.status(500).json({ error: "Erro ao gerar backup do sistema." });
      }
    }
  });

  // System Restore API
  app.post("/api/system/restore", (req, res) => {
    upload.single('backup')(req, res, (err) => {
      if (err) {
        console.error("Upload error:", err);
        return res.status(400).json({ error: "Erro ao fazer upload do backup: " + err.message });
      }

      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "Nenhum arquivo de backup enviado." });
      }

      console.log(`Processing backup file: ${file.path}, size: ${file.size} bytes`);

      try {
        // Use readFileSync to ensure we have the content before passing to AdmZip
        // This can help avoid issues with file locks or path resolution in some environments
        const zip = new AdmZip(fs.readFileSync(file.path));
        const zipEntries = zip.getEntries();
        
        console.log(`Zip entries found: ${zipEntries.length}`);

        // 1. Restore Database
        const dumpEntry = zipEntries.find(entry => entry.entryName === "aue_system_dump.json");
        
        if (!dumpEntry) {
          // Fallback for legacy photo-only backups
          const photoMetadataEntry = zipEntries.find(entry => entry.entryName === "photos_metadata.json");
          if (photoMetadataEntry) {
             // Handle legacy photo restore logic here if needed, or error out suggesting to use the old endpoint
             // For now, let's treat this as a system restore endpoint and require the system dump
             try { fs.unlinkSync(file.path); } catch (e) {}
             return res.status(400).json({ error: "Formato de backup inválido. Arquivo 'aue_system_dump.json' não encontrado." });
          }
          try { fs.unlinkSync(file.path); } catch (e) {}
          return res.status(400).json({ error: "Arquivo de backup inválido. O arquivo 'aue_system_dump.json' não foi encontrado." });
        }

        const dumpContent = dumpEntry.getData().toString("utf8");
        const dump = JSON.parse(dumpContent);
        
        if (!dump.data || !dump.data.members) {
           throw new Error("Estrutura do arquivo de dump inválida.");
        }

        const { members, payments, photos } = dump.data;
        console.log(`Restoring: ${members?.length || 0} members, ${payments?.length || 0} payments, ${photos?.length || 0} photos`);

        // Transaction to restore DB
        const restoreTransaction = db.transaction(() => {
          // Clear existing data (Optional: could be a merge strategy, but full restore is safer for consistency)
          // We delete child tables first to respect FK constraints
          db.prepare("DELETE FROM payments").run();
          db.prepare("DELETE FROM members").run();
          db.prepare("DELETE FROM photos").run();

          // Restore Members
          if (members && members.length > 0) {
            const insertMember = db.prepare(`
              INSERT INTO members (id, name, email, phone, instrument, birth_date, nickname, registration_number, status, created_at)
              VALUES (@id, @name, @email, @phone, @instrument, @birth_date, @nickname, @registration_number, @status, @created_at)
            `);
            for (const member of members) {
              insertMember.run(member);
            }
          }

          // Restore Payments
          if (payments && payments.length > 0) {
            const insertPayment = db.prepare(`
              INSERT INTO payments (id, member_id, month, year, amount, method, payment_date)
              VALUES (@id, @member_id, @month, @year, @amount, @method, @payment_date)
            `);
            for (const payment of payments) {
              insertPayment.run(payment);
            }
          }

          // Restore Photos
          if (photos && photos.length > 0) {
            const insertPhoto = db.prepare(`
              INSERT INTO photos (id, url, category, created_at)
              VALUES (@id, @url, @category, @created_at)
            `);
            for (const photo of photos) {
              insertPhoto.run(photo);
            }
          }
        });

        restoreTransaction();

        // 2. Restore Files
        const uploadsPath = path.resolve(__dirname, "uploads");
        if (!fs.existsSync(uploadsPath)) {
          fs.mkdirSync(uploadsPath, { recursive: true });
        }

        let restoredFiles = 0;
        zipEntries.forEach(entry => {
          if (entry.entryName.startsWith("uploads/") && !entry.isDirectory) {
            try {
              const fileName = path.basename(entry.entryName);
              if (fileName && fileName !== '..' && fileName !== '.') {
                const targetPath = path.join(uploadsPath, fileName);
                fs.writeFileSync(targetPath, entry.getData());
                restoredFiles++;
              }
            } catch (e) {
              console.error(`Failed to restore file ${entry.entryName}`, e);
            }
          }
        });
        
        console.log(`Restored ${restoredFiles} files.`);

        // Clean up
        try {
          fs.unlinkSync(file.path);
        } catch (e) {
          console.warn("Failed to delete temp backup file:", e);
        }

        res.json({ success: true, message: `Sistema restaurado com sucesso! (${members?.length || 0} membros, ${restoredFiles} fotos)` });
      } catch (err: any) {
        console.error("System restore error:", err);
        if (file && fs.existsSync(file.path)) {
          try { fs.unlinkSync(file.path); } catch (e) {}
        }
        res.status(500).json({ error: "Erro crítico ao restaurar sistema: " + err.message });
      }
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true, 
        hmr: { server: httpServer }
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const PORT = 3000;
  console.log(`Attempting to start server on port ${PORT}`);
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
