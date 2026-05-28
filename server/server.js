require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

require('./db/migrate');           // run DB migrations before anything else
require('./db/migrate2');          // new game tables
const authRoutes  = require('./routes/auth');
const userRoutes  = require('./routes/users');
const gameRoutes  = require('./routes/games');
const { initSocket } = require('./socket/index');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());

app.use('/api/auth',  authRoutes);
app.use('/api/users', userRoutes);
app.use('/api',       gameRoutes);

// Serve built React client in production
const clientDist = path.join(__dirname, '../client/dist');
app.use(express.static(clientDist));
app.get('*', (_, res) =>
  res.sendFile(path.join(clientDist, 'index.html'))
);

initSocket(io);

const PORT = process.env.PORT || 3500;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`LAN Games server running → http://0.0.0.0:${PORT}`);
  console.log(`LAN access: check your IP with 'ipconfig' and open http://<your-ip>:${PORT}`);
});
