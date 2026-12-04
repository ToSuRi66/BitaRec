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
                    50:  '#FCFDFE',
                    100: '#F4F7FA',
                    200: '#E8EFF5',
                    300: '#D3DFE9',
                    400: '#B0C4D4',
                },
                abis: {
                    900: '#0F2235',
                    700: '#27425B',
                    500: '#4F6A82',
                    400: '#7791A8',
                },
                mar: {
                    50:  '#EBF4FA',
                    100: '#D4E7F5',
                    200: '#A9CEE9',
                    400: '#3B8EC2',
                    500: '#1D6FA3',
                    600: '#145580',
                    700: '#0E3F61',
                },
                llauto: {
                    50:  '#FDF8EC',
                    100: '#F8EBD0',
                    200: '#EDD49F',
                    500: '#C48B28',
                    600: '#A36F18',
                },
                boia: {
                    50:  '#FDF1EE',
                    100: '#F9DDD6',
                    200: '#F1C5BA',
                    600: '#B84A39',
                    700: '#943729',
                },
                posidonia: {
                    50:  '#ECF6F2',
                    100: '#D4ECE2',
                    200: '#B9DFCF',
                    600: '#247357',
                    700: '#1A5943',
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
