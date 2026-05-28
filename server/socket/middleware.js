const jwt = require('jsonwebtoken');
const db  = require('../db/database');

module.exports = (io) => {
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication required'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      // Fetch fresh displayName from DB (not stored in JWT)
      const user = db.prepare('SELECT display_name FROM users WHERE user_id = ?').get(payload.userId);
      socket.user = {
        ...payload,
        displayName: user ? user.display_name : payload.username,
      };
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });
};
