const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
app.use(cors());
app.use(express.json());


const DATA_DIR = path.join(__dirname, 'data');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.ndjson');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(MESSAGES_FILE)) fs.writeFileSync(MESSAGES_FILE, '');

function readMessages() {
  const raw = fs.readFileSync(MESSAGES_FILE, 'utf8').trim();
  if (!raw) return [];
  return raw
    .split('\n')
    .map(line => {
      try { return JSON.parse(line); } catch (e) { return null; }
    })
    .filter(Boolean);
}



const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});



app.get('/api/messages', (req, res) => {
  const msgs = readMessages();
  msgs.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  res.json(msgs);
});

app.post('/api/messages', (req, res) => {
  const { text, username } = req.body;
  if (!text || typeof text !== 'string')
    return res.status(400).json({ error: 'Invalid text' });
  if (!username || typeof username !== 'string')
    return res.status(400).json({ error: 'Invalid username' });

  const msg = {
    id: Date.now().toString() + Math.random().toString(36).slice(2, 7),
    text: text.trim(),
    username: username.trim(),
    createdAt: new Date().toISOString(),
  };

  fs.appendFile(MESSAGES_FILE, JSON.stringify(msg) + '\n', (err) => {
    if (err) {
      console.error('Append error', err);
      return res.status(500).json({ error: 'Could not save message' });
    }

    io.emit('newMessage', msg);

    res.status(201).json(msg);
  });
});


const PORT = 5000;
server.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
