const f = Math.fround;
const signedByte = value => value << 24 >> 24;

// Native86f1d4 parses '+' clauses and '#' hierarchical bone overrides;
//86f3d4 follows each bone's parent chain. Values are stored as bytes and read signed.
export function compileBonePriorities(value, nodes) {
  const priorities = new Int8Array(nodes.length);
  for (const clause of String(value ?? '').split('+').filter(Boolean)) {
    const separator = clause.indexOf('#');
    if (separator < 0) {priorities.fill(signedByte(Number.parseInt(clause, 10) || 0)); continue;}
    const name = clause.slice(0, separator), priority = signedByte(Number.parseInt(clause.slice(separator + 1), 10) || 0);
    const target = nodes.findIndex(node => node.name === name); if (target < 0) continue;
    for (let i = 0; i < nodes.length; i++) {
      let current = i, count = 0;
      while (current >= 0) {
        if (current >= nodes.length || ++count > nodes.length) throw Error('Invalid source bone hierarchy');
        if (current === target) {priorities[i] = priority; break;}
        current = nodes[current].parentIndex ?? -1;
      }
    }
  }
  return priorities;
}

// Native86d720, explicit transform-present mode: higher priority consumes the
// weight first; peers share the remainder; the default Idle fills unused weight.
export function nativeBoneWeights(layers, hasDefault = true, threshold = 1) {
  if (!layers.every(layer => Number.isFinite(layer.weight) && layer.weight >= 0 && layer.weight <= 1 && Number.isInteger(layer.priority))) throw Error('Invalid bone blend inputs');
  let sum = 0;
  const weights = layers.map(layer => {
    let higher = 0, peers = 0;
    for (const other of layers) {
      if (other.priority > layer.priority) higher = f(higher + f(other.weight));
      else if (other.priority === layer.priority) peers = f(peers + f(other.weight));
    }
    let weight = f(layer.weight);
    if (higher >= 1) weight = 0;
    else {const remaining = f(1 - higher); if (peers > remaining) weight = f(f(weight * remaining) / peers);}
    sum = f(sum + weight); return weight;
  });
  if (sum >= threshold) return {weights, defaultWeight: 0};
  if (hasDefault) return {weights, defaultWeight: f(1 - sum)};
  return {weights: sum > 0 ? weights.map(weight => f(weight * f(1 / sum))) : weights, defaultWeight: 0};
}
