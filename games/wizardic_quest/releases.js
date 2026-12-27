// releases.js: every published version, newest first. The "What's new" page, the title screen
// and the GitHub release notes all read this list. See "Release a version" in README.md.
export const RELEASES = [
  {
    version: '1.0.0', date: '2026-12-27', title: 'Nine Nights',
    summary: 'The arena prototype is now a complete game with a beginning, three bosses and an ending.',
    notes: {
      New: [
        'Nine nights across three lands: the Clearing, icy Frostbarrow and the lava fields of the Cinder Reach.',
        'Three staffs that play differently. Ember shoots far, Rime sprays a slowing cone, and Storm leaps between monsters.',
        'Three bosses: Grubnak, Hoarfang and Vexmaw. Endless nights follow if you beat them all.',
        'Eight monsters, each with its own attack to read and dodge.',
        'Fifteen boons to choose from as you level up, and six fusion spells made from matching pairs.',
        'A forge between nights, where gold and Essence buy upgrades.',
        'The Grimoire: every run earns stardust for permanent perks, win or lose.',
        'A daily trial with the same lands, staff and twist for everyone, and a result to copy and share.',
        'Blink to dash through danger, and Nova to clear the space around you.',
        'Play with a mouse and keyboard, a touchscreen or a gamepad.',
        'New pixel art, sound effects and music.',
      ],
      Improved: [
        'Levelling up now shows “Level up!” over the wizard for two seconds before the boon cards open. Nothing can hurt you while it shows.',
        'Spells go where you aim, and the game runs at the same speed on every screen.',
      ],
      Removed: ['The prototype’s inventory. Loot now goes straight to the forge.'],
    },
  },
];
export const VERSION = RELEASES[0].version;

/** One release as Markdown, for GitHub. */
export function toMarkdown({ summary, notes }) {
  return [summary, ...Object.entries(notes).map(([k, list]) => `## ${k}\n\n${list.map(n => `- ${n}`).join('\n')}`), 'Play it at https://onurbarut.github.io/games/wizardic_quest/'].join('\n\n') + '\n';
}
