import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useRef } from 'react';
import { COLORS } from '../../lib/constants';
import DiceFace from './DiceFace';

const RANDOM_COLORS = COLORS.map(c => c.id);

function randomColor() {
  return RANDOM_COLORS[Math.floor(Math.random() * RANDOM_COLORS.length)];
}

export default function DiceDisplay({ diceResult, isRolling }) {
  const [displayed, setDisplayed] = useState(['white', 'white', 'white']);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (isRolling) {
      intervalRef.current = setInterval(() => {
        setDisplayed([randomColor(), randomColor(), randomColor()]);
      }, 80);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (diceResult) {
        setDisplayed(diceResult);
      }
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRolling, diceResult]);

  return (
    <div className="flex justify-center gap-5 my-6">
      {displayed.map((color, i) => (
        <motion.div
          key={i}
          animate={isRolling
            ? { rotate: [0, 20, -20, 15, -15, 0], scale: [1, 1.08, 0.95, 1.05, 1], y: [0, -4, 0] }
            : { rotate: 0, scale: 1, y: 0 }}
          transition={isRolling
            ? { duration: 0.25, repeat: Infinity, delay: i * 0.05 }
            : { duration: 0.5, type: 'spring', bounce: 0.5 }}
        >
          <DiceFace color={color} size="lg" />
        </motion.div>
      ))}
    </div>
  );
}
