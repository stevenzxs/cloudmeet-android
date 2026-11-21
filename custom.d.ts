// Metro transforms SVG sources into react-native-svg React components.
declare module '*.svg' {
    import type { ComponentType } from 'react';
    import type { SvgProps } from 'react-native-svg';

    const component: ComponentType<SvgProps>;

    export default component;
}

// Webpack's raw SVG query exports text, not a native SVG component.
declare module '*.svg?raw' {
    const source: string;

    export default source;
}

// Web stylesheets are consumed for their side effects by the CSS loader.
declare module '*.css';
