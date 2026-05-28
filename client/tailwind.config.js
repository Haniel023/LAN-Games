/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        perya: {
          bg:     '#0f0a2e',
          card:   '#1a1245',
          border: '#2d2060',
          gold:   '#f5c542',
          'gold-dark': '#d4a017',
        },
      },
      animation: {
        'spin-fast': 'spin 0.3s linear infinite',
        'bounce-in': 'bounceIn 0.5s ease-out',
        'pulse-gold': 'pulseGold 1s ease-in-out infinite',
      },
      keyframes: {
        bounceIn: {
          '0%':   { transform: 'scale(0.3)', opacity: '0' },
          '50%':  { transform: 'scale(1.1)' },
          '100%': { transform: 'scale(1)',   opacity: '1' },
        },
        pulseGold: {
          '0%, 100%': { boxShadow: '0 0 10px #f5c542' },
          '50%':      { boxShadow: '0 0 30px #f5c542, 0 0 60px #f5c542' },
        },
      },
    },
  },
  plugins: [],
}
