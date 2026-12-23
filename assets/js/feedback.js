(() => {
  'use strict';
  const section = document.querySelector('.feedback');
  if (!section) return;

  const issue = section.querySelector('.feedback__thread').pathname.split('/').pop();
  if (!/^\d+$/.test(issue)) return;
  const api = 'https://api.github.com/repos/onurbarut/onurbarut.github.io/issues/' + issue;
  const status = section.querySelector('.feedback__status');
  const list = section.querySelector('ol');
  const reactions = section.querySelector('.feedback__reactions');
  const symbols = [['+1', '👍', 'Like'], ['heart', '❤️', 'Love'],
    ['hooray', '🎉', 'Celebrate'], ['rocket', '🚀', 'Rocket']];

  async function get(path) {
    const response = await fetch(api + path, {
      credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('GitHub unavailable');
    return response.json();
  }

  function displayComment(comment) {
    const body = comment.body || '';
    if (!body.trim() || Array.from(body).length > 160 || comment.user?.type !== 'User') return;
    const item = document.createElement('li');
    const header = document.createElement('header');
    const author = document.createElement('strong');
    author.textContent = '@' + comment.user.login;
    const date = document.createElement('time');
    date.dateTime = comment.created_at;
    date.textContent = new Date(comment.created_at).toLocaleDateString('en', { dateStyle: 'medium' });
    const message = document.createElement('p');
    message.dir = 'auto';
    message.textContent = body.trim();
    header.append(author, date);
    item.append(header, message);
    list.append(item);
  }

  async function load() {
    status.textContent = 'Loading responses…';
    try {
      const thread = await get('');
      for (const [key, emoji, label] of symbols) {
        const badge = document.createElement('span');
        const count = thread.reactions[key];
        badge.setAttribute('role', 'img');
        badge.setAttribute('aria-label', label + ': ' + count);
        badge.textContent = emoji + ' ' + count;
        reactions.append(badge);
      }
      if (!thread.comments) {
        status.textContent = 'No comments yet. Be the first to respond.';
        return;
      }
      const page = Math.ceil(thread.comments / 100);
      const pages = [get('/comments?per_page=100&page=' + page)];
      if (page > 1 && thread.comments % 100 < 10 && thread.comments % 100 !== 0) {
        pages.push(get('/comments?per_page=100&page=' + (page - 1)));
      }
      const batches = await Promise.all(pages);
      for (const batch of batches) {
        for (const comment of batch.reverse()) {
          displayComment(comment);
          if (list.childElementCount === 10) break;
        }
        if (list.childElementCount === 10) break;
      }
      status.textContent = list.childElementCount ? 'Recent short comments' : 'No recent short comments to display.';
    } catch {
      status.textContent = 'Responses unavailable here. Open the GitHub thread to read them.';
    }
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      load();
    }, { rootMargin: '300px' });
    observer.observe(section);
  } else {
    load();
  }
})();
