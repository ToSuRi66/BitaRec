/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './frontend/**/*.html',
        './frontend/js/**/*.js',
    ],
    theme: {
        extend: {
            colors: {
                mar: {
                    950: '#091322',
                    900: '#0f172a',
                    800: '#1e293b',
                    700: '#334155',
                    600: '#0284c7',
                    500: '#0369a1',
                    400: '#38bdf8',
                },
            },
            fontFamily: {
                sans: [
                    '-apple-system',
                    'BlinkMacSystemFont',
                    '"Segoe UI"',
                    'Roboto',
                    'sans-serif',
                ],
            },
        },
    },
    plugins: [],
};
