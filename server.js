const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'users.json');
const PORT = process.env.PORT || 3000;

function readData() {
  if (!fs.existsSync(DATA_FILE)) return [];
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw) || [];
  } catch (err) {
    console.error('Unable to read data file:', err);
    return [];
  }
}

function writeData(users) {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2), 'utf8');
}

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname)));

app.get('/api/users', (req, res) => {
  const users = readData();
  res.json(users);
});

app.post('/api/users', (req, res) => {
  const { name, roll, uptac, email } = req.body;
  console.log('POST /api/users payload:', { name, roll, uptac, email });

  if (!name || !roll || !uptac) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const users = readData();
  const newUser = {
    id: Date.now().toString(),
    name: String(name).trim(),
    roll: String(roll).trim(),
    uptac: String(uptac).trim(),
    email: email ? String(email).trim() : '',
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  try {
    writeData(users);
    console.log('User saved:', newUser);
  } catch (err) {
    console.error('Write error:', err);
    return res.status(500).json({ error: 'Failed to save user to disk' });
  }

  res.status(201).json(newUser);
});

app.delete('/api/users', (req, res) => {
  writeData([]);
  res.json({ success: true });
});

app.get('/api/users/pdf', (req, res) => {
  const users = readData();
  if (users.length === 0) {
    return res.status(404).json({ error: 'No users to export' });
  }

  const doc = new PDFDocument({ margin: 30, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="utpac_candidates.pdf"');

  doc.fontSize(18).text('UTPAC Candidate Database', { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).text(`Exported ${new Date().toLocaleString()}`, { align: 'center' });
  doc.moveDown(1);

  const tableTop = 120;
  const itemSpacing = 20;
  let y = tableTop;

  doc.fontSize(10).text('No', 30, y);
  doc.text('Name', 70, y);
  doc.text('Roll', 250, y);
  doc.text('UTPAC', 340, y);
  doc.text('Email', 430, y);
  doc.text('Created At', 500, y);
  y += itemSpacing;

  users.forEach((user, index) => {
    if (y > 760) {
      doc.addPage();
      y = 40;
    }
    doc.text(index + 1, 30, y);
    doc.text(user.name, 70, y, { width: 170 });
    doc.text(user.roll, 250, y);
    doc.text(user.uptac, 340, y);
    doc.text(user.email || 'N/A', 430, y, { width: 60 });
    doc.text(new Date(user.createdAt).toLocaleString(), 500, y);
    y += itemSpacing;
  });

  doc.end();
  doc.pipe(res);
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
