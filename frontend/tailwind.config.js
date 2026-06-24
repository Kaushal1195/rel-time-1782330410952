/** @type {import('tailwindcss').Config} */
export default {
  // Enable dark mode based on the 'dark' class applied to the HTML element
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Define a custom color palette for consistent theming
        // These colors are designed to work well in both light and dark modes
        primary: {
          light: '#6366F1', // Indigo 500
          dark: '#818CF8',  // Indigo 400
        },
        secondary: {
          light: '#EC4899', // Pink 500
          dark: '#F472B6',  // Pink 400
        },
        background: {
          light: '#F8FAFC', // Slate 50
          dark: '#1E293B',  // Slate 800
        },
        card: {
          light: '#FFFFFF', // White
          dark: '#334155',  // Slate 700
        },
        text: {
          light: '#1E293B', // Slate 800
          dark: '#F1F5F9',  // Slate 100
        },
        'text-secondary': {
          light: '#64748B', // Slate 500
          dark: '#94A3B8',  // Slate 400
        },
        border: {
          light: '#E2E8F0', // Slate 200
          dark: '#475569',  // Slate 600
        },
        success: '#10B981', // Green 500
        error: '#EF4444',   // Red 500
        warning: '#F59E0B', // Amber 500
      },
    },
  },
  plugins: [],
}
