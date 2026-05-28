function rollDice() {
  return [
    Math.floor(Math.random() * 6) + 1,
    Math.floor(Math.random() * 6) + 1,
  ];
}

function getOutcome(dice) {
  const total = dice[0] + dice[1];
  if (total < 7) return 'under';
  if (total === 7) return 'seven';
  return 'over';
}

// mult = return multiplier (not counting stake): under/over=1x, seven=4x
function calculatePayouts(bets, dice) {
  const outcome = getOutcome(dice);
  const total   = dice[0] + dice[1];
  return bets.map(b => {
    if (b.choice !== outcome) return { ...b, total, outcome, payout: 0, mult: 0 };
    const mult   = outcome === 'seven' ? 4 : 1;
    const payout = b.amount * (mult + 1);
    return { ...b, total, outcome, payout, mult };
  });
}

module.exports = { rollDice, getOutcome, calculatePayouts };
