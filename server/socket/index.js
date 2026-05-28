const setupSocketMiddleware = require('./middleware');
const { registerColorGameHandlers } = require('./colorGame');
const { registerLucky7Handlers }    = require('./lucky7');
const { registerCrashHandlers }     = require('./crash');
const { registerTriviaHandlers }    = require('./trivia');
const { registerLobbyHandlers, broadcastLobbyState } = require('./lobby');

function initSocket(io) {
  setupSocketMiddleware(io);

  io.on('connection', (socket) => {
    console.log(`[socket] ${socket.user.username} connected (${socket.id})`);

    registerLobbyHandlers(io, socket);
    registerColorGameHandlers(io, socket, broadcastLobbyState);
    registerLucky7Handlers(io, socket, broadcastLobbyState);
    registerCrashHandlers(io, socket, broadcastLobbyState);
    registerTriviaHandlers(io, socket, broadcastLobbyState);

    socket.on('error', (err) => console.error(`[socket error] ${err.message}`));
  });
}

module.exports = { initSocket };
