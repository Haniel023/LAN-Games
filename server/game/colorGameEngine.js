const COLORS = ['red', 'blue', 'yellow', 'green', 'white', 'pink'];

function rollDice() {
  return [
    COLORS[Math.floor(Math.random() * 6)],
    COLORS[Math.floor(Math.random() * 6)],
    COLORS[Math.floor(Math.random() * 6)],
  ];
}

// Returns { mult, isJackpot }
// Jackpot: all 3 dice show the SAME color AND it matches the bet color
// Payout: 0=loss, 1=1x extra, 2=2x extra, 3=3x extra, 5=jackpot (5x extra)
// Player receives back: stake * (mult + 1) if mult > 0, else 0
function getPayoutMultiplier(betColor, diceResult) {
  const matches = diceResult.filter(d => d === betColor).length;
  const isJackpot = matches === 3;
  const mult = isJackpot ? 5 : matches;
  return { mult, isJackpot };
}

// bets: [{ user_id, color, amount, bet_id, ... }]
// Returns array of enriched bet objects with payout info
function calculatePayouts(bets, diceResult) {
  return bets.map(bet => {
    const { mult, isJackpot } = getPayoutMultiplier(bet.color, diceResult);
    const payout = mult === 0 ? 0 : bet.amount * (mult + 1);
    return { ...bet, mult, payout, isJackpot };
  });
}

module.exports = { COLORS, rollDice, calculatePayouts, getPayoutMultiplier };
