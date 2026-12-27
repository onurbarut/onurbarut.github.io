// Print the newest release's notes as Markdown: node tools/release_notes.js
import { RELEASES, toMarkdown } from '../releases.js';
process.stdout.write(toMarkdown(RELEASES[0]));
