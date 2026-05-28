import { useState, useEffect, useRef } from 'react';
import socket from '../lib/socket';

const initialState = {
  status:     'waiting',
  roundId:    null,
  activeBets: [],
  diceResult: null,
  countdown:  0,
  autoRun:    true,
  players:    [],
  bots:       [],
  totalCount: 0,
  lastResult: null,
};

export function useGameState({ onTokenUpdate, onResult } = {}) {
  const [gameState, setGameState] = useState(initialState);
  const onResultRef      = useRef(onResult);
  const onTokenUpdateRef = useRef(onTokenUpdate);
  onResultRef.current      = onResult;
  onTokenUpdateRef.current = onTokenUpdate;

  useEffect(() => {
    function onState(state) {
      setGameState(prev => ({ ...prev, ...state }));
    }
    function onCountdownStarted({ roundId, seconds }) {
      setGameState(prev => ({
        ...prev,
        status: 'countdown', roundId,
        activeBets: [], diceResult: null,
        countdown: seconds, lastResult: null,
      }));
    }
    function onCountdownTick({ countdown }) {
      setGameState(prev => ({ ...prev, countdown }));
    }
    function onBetPlaced(bet) {
      setGameState(prev => ({ ...prev, activeBets: [...prev.activeBets, bet] }));
    }
    function onRolling() {
      setGameState(prev => ({ ...prev, status: 'rolling' }));
    }
    function onGameResult(result) {
      setGameState(prev => ({ ...prev, status: 'finished', diceResult: result.diceResult, lastResult: result }));
      onResultRef.current?.(result);
    }
    function onTokenUpdated(data) {
      onTokenUpdateRef.current?.(data);
    }

    socket.on('game:state',             onState);
    socket.on('game:countdown_started', onCountdownStarted);
    socket.on('game:countdown_tick',    onCountdownTick);
    socket.on('game:bet_placed',        onBetPlaced);
    socket.on('game:rolling',           onRolling);
    socket.on('game:result',            onGameResult);
    socket.on('token:updated',          onTokenUpdated);

    return () => {
      socket.off('game:state',             onState);
      socket.off('game:countdown_started', onCountdownStarted);
      socket.off('game:countdown_tick',    onCountdownTick);
      socket.off('game:bet_placed',        onBetPlaced);
      socket.off('game:rolling',           onRolling);
      socket.off('game:result',            onGameResult);
      socket.off('token:updated',          onTokenUpdated);
    };
  }, []);

  return gameState;
}
