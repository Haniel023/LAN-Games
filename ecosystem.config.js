module.exports = {
  apps: [{
    name: 'lan-games',
    script: 'server/server.js',
    cwd: 'D:\\10_VSC\\LAN Games',
    env: {
      PORT: '3500',
      NODE_ENV: 'production',
      JWT_SECRET: 'CHANGE-THIS-TO-A-LONG-RANDOM-SECRET',
    },
    autorestart: true,
    watch: false,
    max_memory_restart: '256M',
  }],
};
