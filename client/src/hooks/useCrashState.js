import { useEffect, useRef, useState } from 'react';
import socket from '../lib/socket';

const INITIAL = {
  status: 'waiting', roundId: null, activeBets: [],
  currentMult: 1.0, countdown: 0, autoRun: true,
  recentCrashes: [], players: [], bots: [], totalCount: 0,
  leaderboard: [],
};

export function useCrashState({ onResult, onTokenUpdate } = {}) {
  const [state, setState] = useState(INITIAL);
  const cbResult = useRef(onResult);
  const cbToken  = useRef(onTokenUpdate);
  useEffect(() => { cbResult.current = onResult; cbToken.current = onTokenUpdate; });

  useEffect(() => {
    const set = (patch) => setState(prev => ({ ...prev, ...patch }));

    socket.on('crash:state',          set);
    socket.on('crash:betting_started', ({ roundId }) => set({ status: 'betting', roundId, activeBets: [], currentMult: 1.0 }));
    socket.on('crash:tick_bet',        ({ countdown }) => set({ countdown }));
    socket.on('crash:running',         () => set({ status: 'running', currentMult: 1.0 }));
    socket.on('crash:mult_tick',       ({ mult }) => set({ currentMult: mult }));
    socket.on('crash:bet_placed',      (bet) => setState(prev => ({ ...prev, activeBets: [...prev.activeBets, bet] })));
    socket.on('crash:cashed_out',      ({ userId, mult }) => setState(prev => ({
      ...prev,
      activeBets: prev.activeBets.map(b => b.userId === userId ? { ...b, cashedOut: true, cashoutMult: mult } : b),
    })));
    socket.on('crash:result',          (data) => {
      set({ status: 'crashed', recentCrashes: [data.crashPoint, ...(state.recentCrashes || [])].slice(0, 10) });
      cbResult.current?.(data);
    });
    socket.on('crash:leaderboard',     (rows) => set({ leaderboard: rows }));
    socket.on('token:updated',         (data) => cbToken.current?.(data));

    return () => {
      ['crash:state','crash:betting_started','crash:tick_bet','crash:running','crash:mult_tick','crash:bet_placed','crash:cashed_out','crash:result','crash:leaderboard','token:updated']
        .forEach(e => socket.off(e));
    };
  }, []);

  return state;
}
