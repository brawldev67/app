const localDate = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

export function savedMatchPicker({match, round, roundLabel, refreshButton, onChange = () => {},catalogURL='/data/saved-matches'}) {
  let matches = [], revision = 0;
  const selected = () => matches.find(row => row.id === match.value && row.ready);

  function updateRounds(preferred) {
    const rounds = selected()?.rounds ?? [];
    round.replaceChildren(...rounds.map((row, i) => new Option(
      `ラウンド ${row.roundNumber ?? i + 1}`, String(row.generation),
    )));
    if (preferred && [...round.options].some(option => option.value === preferred)) round.value = preferred;
    const only = rounds[0];
    roundLabel.hidden = !only || (rounds.length === 1 && !(only.roundNumber > 1 || selected()?.partial && only.roundNumber > 0));
    onChange();
  }

  async function refresh(preferredId = match.value, preferredRound = round.value) {
    const current = ++revision;
    refreshButton.disabled = true;
    try {
      const response = await fetch(catalogURL, {cache: 'no-store'});
      if (!response.ok) throw Error('catalog unavailable');
      const body = await response.json();
      if (current !== revision) return;
      const rows = (body.data ?? body).matches;
      if (!Array.isArray(rows)) throw Error('invalid catalog');
      matches = rows;
      const options = rows.map(row => {
        const time = Date.parse(row.createdAt);
        const state = !row.ready ? row.reason || '準備中' : row.partial ? '一部のみ保存' : '';
        const label = [Number.isFinite(time) ? localDate.format(time) : '', row.mapName, row.tag, state].filter(Boolean).join(' · ');
        const option = new Option(label || '保存したマッチ', row.id);
        option.disabled = !row.ready;
        return option;
      });
      if (!rows.some(row => row.ready)) options.unshift(new Option(rows.length ? '再生できるマッチはまだありません' : '保存したマッチはまだありません', ''));
      match.replaceChildren(...options);
      match.value = rows.find(row => row.id === preferredId && row.ready)?.id ?? rows.find(row => row.ready)?.id ?? '';
    } catch {
      if (current !== revision) return;
      matches = [];
      match.replaceChildren(new Option('保存マッチ一覧を読み込めませんでした', ''));
    }
    refreshButton.disabled = false;
    updateRounds(match.value === preferredId ? preferredRound : '');
  }

  match.addEventListener('change', () => updateRounds());
  round.addEventListener('change', onChange);
  refreshButton.addEventListener('click', () => void refresh());
  return {selected, refresh};
}
