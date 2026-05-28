import { useState, useEffect } from 'react';
import socket from '../lib/socket';

const initialState = {
  games: [],
  onlinePlayers: [],
};

export function useLobby() {
  const [lobbyState, setLobbyState] = useState(initialState);

  useEffect(() => {
    function onState(state)   { setLobbyState(state); }
    function onUpdated(state) { setLobbyState(state); }

    socket.on('lobby:state',   onState);
    socket.on('lobby:updated', onUpdated);

    return () => {
      socket.off('lobby:state',   onState);
      socket.off('lobby:updated', onUpdated);
    };
  }, []);

  function enterGame(gameId) {
    socket.emit('lobby:enter_game', { gameId });
  }

  function leaveGame() {
    socket.emit('lobby:leave_game');
  }

  return { ...lobbyState, enterGame, leaveGame };
}
