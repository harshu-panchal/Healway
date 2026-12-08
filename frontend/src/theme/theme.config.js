/**
 * RefNex Application Theme Configuration
 * Updated based on Single Blue Color from Logo ('way' text)
 */

export const theme = {
    colors: {
        primary: {
            DEFAULT: '#1B9A2F', // Green from logo
            dark: '#147A24',    // Hover state
            light: '#4CBF5A',   // Gradient middle
            lighter: '#8AD694', // Gradient End
            surface: 'rgba(27, 154, 47, 0.1)', // Light background
            border: 'rgba(27, 154, 47, 0.3)',  // Border color
        },
        secondary: {
            DEFAULT: '#0B3A74', // Dark blue from logo
            blue: '#1976D2',
            lightBlue: '#3B82F6',
            indigo: '#6366f1',
        },
        status: {
            success: '#10B981', // Emerald 500
            warning: '#F59E0B', // Amber 500
            error: '#EF4444',   // Red 500
            info: '#3B82F6',    // Blue 500
        },
        text: {
            primary: '#0F172A',   // Slate 900
            secondary: '#475569', // Slate 600
            disabled: '#94A3B8',  // Slate 400
            white: '#FFFFFF',
        }
    },
    gradients: {
        header: 'linear-gradient(to right, #1B9A2F 0%, #4CBF5A 50%, #8AD694 100%)', // Green variations
    },
    typography: {
        fontFamily: 'Inter, sans-serif',
    }
}

export default theme;
