import { useEffect, useRef, useState } from 'react';
import socket from '../lib/socket';

const INITIAL = {
  status: 'waiting', roundId: null, activeBets: [],
  diceResult: null, outcome: null, countdown: 0,
  autoRun: true, players: [], bots: [], totalCount: 0,
  leaderboard: [],
};

export function useLucky7State({ onResult, onTokenUpdate } = {}) {
  const [state, setState] = useState(INITIAL);
  const cbResult = useRef(onResult);
  const cbToken  = useRef(onTokenUpdate);
  useEffect(() => { cbResult.current = onResult; cbToken.current = onTokenUpdate; });

  useEffect(() => {
    const set = (patch) => setState(prev => ({ ...prev, ...patch }));

    socket.on('lucky7:state',             set);
    socket.on('lucky7:tick',              ({ countdown }) => set({ countdown }));
    socket.on('lucky7:countdown_started', ({ roundId }) => set({ status: 'countdown', roundId, activeBets: [], diceResult: null, outcome: null }));
    socket.on('lucky7:rolling',           () => set({ status: 'rolling' }));
    socket.on('lucky7:result',            (data) => { set({ status: 'finished', diceResult: data.dice, outcome: data.outcome }); cbResult.current?.(data); });
    socket.on('lucky7:bet_placed',        (bet) => setState(prev => ({ ...prev, activeBets: [...prev.activeBets, bet] })));
    socket.on('lucky7:leaderboard',       (rows) => set({ leaderboard: rows }));
    socket.on('token:updated',            (data) => cbToken.current?.(data));

    return () => {
      ['lucky7:state','lucky7:tick','lucky7:countdown_started','lucky7:rolling','lucky7:result','lucky7:bet_placed','lucky7:leaderboard','token:updated']
        .forEach(e => socket.off(e));
    };
  }, []);

  return state;
}
