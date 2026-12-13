const STORAGE_KEY = 'robot-kitchen.u1-02.v2';
const OLD_KEY = 'robot-kitchen.u1-02.v1';

export function createProgress(storage, levels) {
  const maximum = new Map(levels.map(({ id, stars }) => [id, stars]));
  let memory = { last: null, levels: {} };
  let available = true;

  function migrate(old) {
    // Keep the stage mapping and the three-star completion marker from the
    // V0.1.2 migration. Current saves use the v2 IDs and their real star counts.
    const records = old?.levels ?? {};
    for (const id of ['l01', 'l02', 'l03', 'l04', 'l08']) {
      if (records[id]) {
        memory.levels[id] = { ...records[id], stars: records[id].stars === 3 ? maximum.get(id) : 0 };
      }
    }
    if (records.l07?.program) memory.levels.l06 = { program: records.l07.program };
    if (old?.last === 'l07') memory.last = 'l06';
    else if (['l05', 'l06'].includes(old?.last)) memory.last = 'l05';
    else if (maximum.has(old?.last)) memory.last = old.last;
  }

  function write(target) {
    if (!available) return;
    try { target?.setItem(STORAGE_KEY, JSON.stringify(memory)); } catch { available = false; }
  }

  function read() {
    if (!available) return memory;
    try {
      const target = storage();
      const raw = target?.getItem(STORAGE_KEY);
      if (raw === null) {
        memory = { last: null, levels: {} };
        const old = target.getItem(OLD_KEY);
        if (old) migrate(JSON.parse(old));
        write(target);
      } else if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.levels && typeof saved.levels === 'object' && !Array.isArray(saved.levels)) memory = saved;
      }
    } catch { /* Browser storage can be unavailable. */ }
    return memory;
  }

  function storedStars(record, id) {
    return record?.stars === maximum.get(id) ? record?.stars ?? 0 : 0;
  }

  function update(id, changes, latest = false) {
    const current = read();
    const previous = current.levels[id] ?? {};
    memory = { last: latest ? id : current.last, levels: { ...current.levels, [id]: { ...previous, ...changes } } };
    try { write(storage()); } catch { available = false; }
  }

  return {
    last: () => read().last,
    stars: (id) => storedStars(read().levels[id], id),
    program: (id) => read().levels[id]?.program,
    dishName: (id) => read().levels[id]?.dishName,
    choices: (id) => read().levels[id]?.choices,
    remember: (id) => update(id, {}, true),
    saveProgram: (id, program) => update(id, { program }),
    saveChoices: (id, choices) => update(id, { choices }),
    award: (id, amount, dishName) => {
      const first = storedStars(read().levels[id], id) < amount;
      if (first || dishName) update(id, { stars: amount, ...(dishName ? { dishName } : {}) });
      return first;
    },
  };
}
