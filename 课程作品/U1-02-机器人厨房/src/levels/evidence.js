export function actionIndex(trace, key, from = 0) {
  return trace.findIndex((event, index) => index >= from && event.kind === 'action' && event.key === key && event.ok);
}

export function actionId(trace, key) {
  return trace.findLast((event) => event.kind === 'action' && event.key === key)?.id;
}

export function effectiveUntil(trace, condition, action, start = 0, end = trace.length) {
  if (start < 0 || end < 0) return null;
  const entered = new Map();
  for (let index = start; index < end; index++) {
    const event = trace[index];
    if (event.kind !== 'until' || event.key !== condition) continue;
    if (!event.pass) {
      if (!entered.has(event.id)) entered.set(event.id, index);
      continue;
    }
    const begin = entered.get(event.id);
    entered.delete(event.id);
    if (begin === undefined) continue;
    const affected = trace.slice(begin + 1, index).some((step) =>
      step.kind === 'action' && step.key === action && step.ok && step.parents.some(({ id }) => id === event.id));
    if (affected) return event.id;
  }
  return null;
}
