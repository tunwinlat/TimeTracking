import { GlobalWindow } from 'happy-dom';
import '@testing-library/jest-dom';

const window = new GlobalWindow({ url: 'http://localhost:3000' });
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
global.window = window;
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
global.document = window.document;
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
global.navigator = window.navigator;
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
global.location = window.location;

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
global.matchMedia = (() => ({
    matches: false,
    addListener: () => {},
    removeListener: () => {}
}));
