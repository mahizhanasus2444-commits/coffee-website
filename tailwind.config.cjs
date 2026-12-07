module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { serif: ['"Playfair Display"', 'Georgia', 'serif'], sans: ['Inter', 'sans-serif'] },
      colors: {
        espresso: '#2a190e',
        cream: { 50: '#f8f1e6', 100: '#ede4d6' },
        latte: { 200: '#dcbf96', 500: '#9a7452' },
        caramel: { 500: '#a87b4f' }
      }
    }
  }
}
