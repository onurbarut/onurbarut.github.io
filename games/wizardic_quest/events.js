// events.js: the simulation announces what happened; effects, audio and UI listen.
const listeners = [];
export function onEvent(fn) { listeners.push(fn); }
export function emit(type, data = {}) { for (const fn of listeners) fn(type, data); }
