const { getColorGamePublicState } = require('./colorGame');
const { getLucky7PublicState }    = require('./lucky7');
const { getCrashPublicState }     = require('./crash');
const { getTriviaPublicState }    = require('./trivia');

const connectedUsers = new Map();

function buildLobbyState() {
  return {
    games: [
      getColorGamePublicState(),
      getLucky7PublicState(),
      getCrashPublicState(),
      getTriviaPublicState(),
    ],
    onlinePlayers: [...connectedUsers.values()].map(u => ({
      userId: u.userId, displayName: u.displayName,
      is_admin: u.is_admin, currentRoom: u.currentRoom,
    })),
  };
}

function broadcastLobbyState(io) {
  io.to('lobby').emit('lobby:updated', buildLobbyState());
}

function registerLobbyHandlers(io, socket) {
  socket.join('lobby');

  const userInfo = {
    userId:      socket.user.userId,
    displayName: socket.user.displayName || socket.user.username,
    is_admin:    socket.user.is_admin,
    currentRoom: 'lobby',
  };

  for (const [sid, u] of connectedUsers.entries()) {
    if (u.userId === socket.user.userId) connectedUsers.delete(sid);
  }
  connectedUsers.set(socket.id, userInfo);

  socket.emit('lobby:state', buildLobbyState());
  broadcastLobbyState(io);

  socket.on('lobby:enter_game', ({ gameId }) => {
    const u = connectedUsers.get(socket.id);
    if (u) { u.currentRoom = gameId; broadcastLobbyState(io); }
  });

  socket.on('lobby:leave_game', () => {
    const u = connectedUsers.get(socket.id);
    if (u) { u.currentRoom = 'lobby'; broadcastLobbyState(io); }
  });

  socket.on('disconnect', () => {
    connectedUsers.delete(socket.id);
    broadcastLobbyState(io);
  });
}

module.exports = { registerLobbyHandlers, broadcastLobbyState, connectedUsers };
