import { useEffect, useRef, useState } from 'react';
import socket from '../lib/socket';

const INITIAL = {
  status: 'waiting', roundId: null, question: null,
  submissions: [], countdown: 0, autoRun: true,
  players: [], bots: [], totalCount: 0, leaderboard: [],
  lastReveal: null,
};

export function useTriviaState({ onReveal, onTokenUpdate } = {}) {
  const [state, setState] = useState(INITIAL);
  const cbReveal = useRef(onReveal);
  const cbToken  = useRef(onTokenUpdate);
  useEffect(() => { cbReveal.current = onReveal; cbToken.current = onTokenUpdate; });

  useEffect(() => {
    const set = (patch) => setState(prev => ({ ...prev, ...patch }));

    socket.on('trivia:state',               set);
    socket.on('trivia:question',            ({ roundId, question, seconds }) => set({ status: 'question', roundId, question, submissions: [], countdown: seconds, lastReveal: null }));
    socket.on('trivia:tick',                ({ countdown }) => set({ countdown }));
    socket.on('trivia:submission_received', (sub) => setState(prev => ({ ...prev, submissions: [...prev.submissions.filter(s => s.userId !== sub.userId), { userId: sub.userId, displayName: sub.displayName, amount: sub.amount }] })));
    socket.on('trivia:reveal',              (data) => { set({ status: 'reveal', lastReveal: data }); cbReveal.current?.(data); });
    socket.on('trivia:leaderboard',         (rows) => set({ leaderboard: rows }));
    socket.on('token:updated',              (data) => cbToken.current?.(data));

    return () => {
      ['trivia:state','trivia:question','trivia:tick','trivia:submission_received','trivia:reveal','trivia:leaderboard','token:updated']
        .forEach(e => socket.off(e));
    };
  }, []);

  return state;
}
