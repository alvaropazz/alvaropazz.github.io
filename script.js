// A small command line under the session. The page reads the same without it.
(function () {
  const form = document.getElementById('prompt');
  const input = document.getElementById('command-input');
  const session = document.getElementById('session');
  if (!form || !input || !session) return;

  const link = (text, href) => ({ text, href });
  const commands = {
    help: () => ['commands: whoami, now, lab, work, photos, hello, links, clear'],
    whoami: () => [
      'alvaro. I build digital products and follow ideas that bring people a little closer.',
      'I care about how things work, how they feel, and what they make possible.',
    ],
    now: () => [['running ', link('tnkoo', 'https://tnkoo.com'), ', a small software lab.']],
    lab: () => [[link('tnkoo/', 'https://hola.tnkoo.com'), '  ', link('inmobiliaria/', 'https://inmobiliaria.tnkoo.com'), '  ', link('muscle-atlas/', 'https://muscleatlas.tnkoo.com')], ['all of it lives at ', link('tnkoo.com', 'https://tnkoo.com')]],
    work: () => [
      ['creative director at ', link('biothree.ec', 'https://biothree.ec'), '.'],
      'software engineer, 6+ years across fintech, healthcare, retail and telecom. product decisions to the code that makes them real, mostly react and node.',
    ],
    photos: () => [['the camera roll is on ', link('vsco', 'https://vsco.co/alvapazz')]],
    hello: () => [['write me: ', link('say hello', 'mailto:alvaroipazr@gmail.com')]],
    links: () => [[
      link('linkedin', 'https://linkedin.com/in/alvaropaz'), '  ',
      link('github', 'https://github.com/alvar0paz'), '  ',
      link('instagram', 'https://instagram.com/alvapazz'), '  ',
      link('vsco', 'https://vsco.co/alvapazz'), '  ',
      link('testimonials', 'https://my.searchlight.ai/alvaropaz'),
    ]],
    android: () => ['no. but thanks for asking.'],
  };
  const aliases = { ls: 'lab', 'cat now.txt': 'now', 'cat work.txt': 'work', contact: 'hello', elsewhere: 'links' };

  function line(parts) {
    const p = document.createElement('p');
    for (const part of [].concat(parts)) {
      if (typeof part === 'string') {
        p.append(part);
      } else {
        const a = document.createElement('a');
        a.href = part.href;
        a.textContent = part.text;
        p.append(a);
      }
    }
    return p;
  }

  function respond(raw) {
    const typed = raw.trim().replace(/\s+/g, ' ');
    if (!typed) return;
    const name = typed.toLowerCase();
    if (name === 'clear') {
      session.replaceChildren();
      return;
    }
    const entry = document.createElement('div');
    entry.className = 'entry typed';
    const echo = document.createElement('p');
    echo.className = 'command';
    echo.textContent = '$ ' + typed;
    entry.append(echo);
    const key = aliases[name] || name;
    let output;
    if (commands[key]) output = commands[key]();
    else if (name.startsWith('sudo')) output = ['nice try.'];
    else output = ['command not found: ' + typed + '. try help'];
    for (const parts of output) entry.append(line(parts));
    session.append(entry);
  }

  const history = [];
  let cursor = 0;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = input.value;
    if (value.trim()) history.push(value);
    cursor = history.length;
    respond(value);
    input.value = '';
    form.scrollIntoView({ block: 'nearest' });
  });

  input.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    if (!history.length) return;
    event.preventDefault();
    cursor = Math.max(0, Math.min(history.length, cursor + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = history[cursor] || '';
  });

  form.hidden = false;
})();
