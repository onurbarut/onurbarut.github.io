(() => {
  const lab = document.getElementById('route-lab');
  const choices = [...lab.querySelectorAll('select')];
  const labels = document.querySelectorAll('#verdicts text');
  const summary = document.getElementById('checks-desc');

  function review() {
    const routes = choices.map(choice => choice.selectedIndex);
    const load = routes.every(route => route !== 2);
    const agree = load && new Set(routes).size === 1;
    const intended = routes.every(route => route === 0);
    const results = [load, agree, intended].map((pass, i) => {
      labels[i].textContent = pass ? 'Pass' : 'Fail';
      labels[i].setAttribute('fill', pass ? 'var(--accent-2)' : 'var(--accent)');
      return labels[i].textContent;
    });
    summary.textContent = 'Load: ' + results[0] + '. Load and agree: ' + results[1] +
      '. Reach this essay: ' + results[2] + '.';
    lab.querySelector('output').textContent = summary.textContent;
  }

  lab.addEventListener('change', review);
  lab.hidden = false;
  review();
})();
