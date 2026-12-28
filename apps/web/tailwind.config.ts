import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        meekor: {
          bg: '#FFF4F8',
          surface: '#FFFFFF',
          surface2: '#FFEAF2',
          pink: '#F472B6',
          purple: '#C084FC',
          pastel: '#DB2777',
          ink: '#3D2335',
          kick: '#16A34A'
        }
      },
      fontFamily: {
        sans: ['"Prompt"', '"Noto Sans Thai"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        'neon-pink': '0 8px 24px rgba(244, 114, 182, 0.28)',
        'neon-purple': '0 8px 24px rgba(192, 132, 252, 0.24)',
        'neon-kick': '0 6px 18px rgba(22, 163, 74, 0.18)'
      }
    }
  },
  plugins: []
};

export default config;
