/**
 * Where the game is served from. `npm run build:pages` makes the public version for GitHub Pages
 * (mode `pages`): it lives in a subfolder and there is no server behind it.
 */

/** Without a server the characters speak their static words, and nothing is asked over the network. */
export const HAS_SERVER = import.meta.env.MODE !== 'pages';

/** The folder with the models and sounds, wherever the page itself is. */
export const ASSETS = `${import.meta.env.BASE_URL}assets`;
