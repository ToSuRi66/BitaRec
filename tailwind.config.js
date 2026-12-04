/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './frontend/**/*.html',
        './frontend/js/**/*.js',
    ],
    theme: {
        extend: {
            colors: {
                carta: {
                    50:  'rgb(var(--c-carta-50) / <alpha-value>)',
                    100: 'rgb(var(--c-carta-100) / <alpha-value>)',
                    200: 'rgb(var(--c-carta-200) / <alpha-value>)',
                    300: 'rgb(var(--c-carta-300) / <alpha-value>)',
                    400: 'rgb(var(--c-carta-400) / <alpha-value>)',
                },
                abis: {
                    900: 'rgb(var(--c-abis-900) / <alpha-value>)',
                    700: 'rgb(var(--c-abis-700) / <alpha-value>)',
                    500: 'rgb(var(--c-abis-500) / <alpha-value>)',
                    400: 'rgb(var(--c-abis-400) / <alpha-value>)',
                },
                mar: {
                    50:  'rgb(var(--c-mar-50) / <alpha-value>)',
                    100: 'rgb(var(--c-mar-100) / <alpha-value>)',
                    200: 'rgb(var(--c-mar-200) / <alpha-value>)',
                    400: 'rgb(var(--c-mar-400) / <alpha-value>)',
                    500: 'rgb(var(--c-mar-500) / <alpha-value>)',
                    600: 'rgb(var(--c-mar-600) / <alpha-value>)',
                    700: 'rgb(var(--c-mar-700) / <alpha-value>)',
                },
                llauto: {
                    50:  'rgb(var(--c-llauto-50) / <alpha-value>)',
                    100: 'rgb(var(--c-llauto-100) / <alpha-value>)',
                    200: 'rgb(var(--c-llauto-200) / <alpha-value>)',
                    500: 'rgb(var(--c-llauto-500) / <alpha-value>)',
                    600: 'rgb(var(--c-llauto-600) / <alpha-value>)',
                },
                boia: {
                    50:  'rgb(var(--c-boia-50) / <alpha-value>)',
                    100: 'rgb(var(--c-boia-100) / <alpha-value>)',
                    200: 'rgb(var(--c-boia-200) / <alpha-value>)',
                    600: 'rgb(var(--c-boia-600) / <alpha-value>)',
                    700: 'rgb(var(--c-boia-700) / <alpha-value>)',
                },
                posidonia: {
                    50:  'rgb(var(--c-posidonia-50) / <alpha-value>)',
                    100: 'rgb(var(--c-posidonia-100) / <alpha-value>)',
                    200: 'rgb(var(--c-posidonia-200) / <alpha-value>)',
                    600: 'rgb(var(--c-posidonia-600) / <alpha-value>)',
                    700: 'rgb(var(--c-posidonia-700) / <alpha-value>)',
                },
            },
            fontFamily: {
                serif: ['Newsreader', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
                sans:  ['"DM Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
            },
        },
    },
    plugins: [],
};
