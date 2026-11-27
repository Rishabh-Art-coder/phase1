// Design system: navy (primary), teal (secondary), mint (accent).
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 50: '#eef2f8', 100: '#d5dfee', 600: '#1e3a6e', 700: '#162d57', 800: '#0f2142', 900: '#0a1730' },
        teal: { 50: '#e8f7f7', 100: '#c5ecec', 500: '#14a3a8', 600: '#0f8a8f', 700: '#0c6f73' },
        mint: { 50: '#effaf3', 100: '#d4f1de', 500: '#4cc47f', 600: '#2f9a5f' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      borderRadius: { card: '1rem' },
      boxShadow: { card: '0 1px 3px rgba(15,33,66,.08), 0 4px 12px rgba(15,33,66,.04)' },
    },
  },
  plugins: [],
};
