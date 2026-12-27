const paths = {
  git:'M9 22v-4c-4 1-4-2-6-3m12 7v-4a3 3 0 0 0-1-2.2C18 15.3 21 14 21 9a6 6 0 0 0-1.6-4.1A5 5 0 0 0 19 1.7a9 9 0 0 0-4 1.6 15 15 0 0 0-6 0 9 9 0 0 0-4-1.6 5 5 0 0 0-.4 3.2A6 6 0 0 0 3 9c0 5 3 6.3 7 6.8A3 3 0 0 0 9 18',
  list:'M8 5h12M8 12h12M8 19h12M3 5h.5M3 12h.5M3 19h.5',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',undo:'M9 4 3 10l6 6M3 10h11q7 0 7 6 0 5-6 5',
  tag:'M3 3h9l10 10-9 9L3 12ZM8 8h.1',
  common:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  variants:'M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4',
  pokemon:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h7m6 0h7m-7 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  crossover:'m8 3 2 6 6 2-6 2-2 7-2-7-5-2 5-2Zm10-2v6m-3-3h6m-3 11v7m-3-3h6',
  memes:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M7 14q5 7 10 0M7 9h.3m7.7 0h2',
  plus:'M5 12h14M12 5v14', x:'M6 6l12 12M6 18 18 6',check:'m4 12 5 5L20 6',
  out:'M7 17 18 6M8 6h10v10',download:'M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5',
};
export function icon(key) {
  const i = document.createElement('i');
  i.setAttribute('aria-hidden', 'true');
  i.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + paths[key] + '"/></svg>';
  return i;
}
