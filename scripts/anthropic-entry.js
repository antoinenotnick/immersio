// Entry point for `npm run build:vendor`: bundles the official Anthropic SDK into
// src/vendor/anthropic.js so the extension's service worker can import it without a build step.
export { default } from '@anthropic-ai/sdk';
