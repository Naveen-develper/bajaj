// graph-engine.js - processes edge arrays into tree hierarchies

const VALID_EDGE = /^([A-Z])->([A-Z])$/;

function validate(data) {
  let valid = [], invalid = [];
  for (let item of data) {
    let s = (typeof item === 'string' ? item : String(item)).trim();
    let m = s.match(VALID_EDGE);
    if (m && m[1] !== m[2]) {
      valid.push({ from: m[1], to: m[2] });
    } else {
      invalid.push(s);
    }
  }
  return { valid, invalid };
}

function removeDuplicates(edges) {
  let seen = new Set(), dupSeen = new Set();
  let unique = [], dups = [];

  edges.forEach(e => {
    let k = e.from + '->' + e.to;
    if (seen.has(k)) {
      if (!dupSeen.has(k)) { dupSeen.add(k); dups.push(k); }
    } else {
      seen.add(k);
      unique.push(e);
    }
  });
  return { unique, dups };
}

// union-find for grouping connected nodes
function makeUF() {
  let p = {}, r = {};
  function find(x) {
    if (!p[x]) { p[x] = x; r[x] = 0; }
    if (p[x] !== x) p[x] = find(p[x]);
    return p[x];
  }
  function union(a, b) {
    let ra = find(a), rb = find(b);
    if (ra === rb) return;
    if (r[ra] < r[rb]) p[ra] = rb;
    else if (r[ra] > r[rb]) p[rb] = ra;
    else { p[rb] = ra; r[ra]++; }
  }
  return { find, union };
}

function buildGraph(edges) {
  let parent = {};  // who is the parent of each child
  let kids = {};    // adjacency: parent -> children list
  let kept = [];
  let nodes = new Set();

  for (let e of edges) {
    nodes.add(e.from);
    nodes.add(e.to);
    // multi-parent rule: first parent wins
    if (parent[e.to] !== undefined) continue;
    parent[e.to] = e.from;
    if (!kids[e.from]) kids[e.from] = [];
    kids[e.from].push(e.to);
    kept.push(e);
  }
  return { parent, kids, kept, nodes };
}

function getComponents(kept, nodes) {
  let uf = makeUF();
  nodes.forEach(n => uf.find(n));
  kept.forEach(e => uf.union(e.from, e.to));

  // group by component rep, maintain order of first appearance
  let groups = new Map();
  let order = [];

  kept.forEach(e => {
    let rep = uf.find(e.from);
    if (!groups.has(rep)) { groups.set(rep, new Set()); order.push(rep); }
  });

  nodes.forEach(n => {
    let rep = uf.find(n);
    if (!groups.has(rep)) { groups.set(rep, new Set()); order.push(rep); }
    groups.get(rep).add(n);
  });

  return order.map(k => [...groups.get(k)]);
}

// build nested tree obj like { "A": { "B": {}, "C": {} } }
function nestTree(node, kids) {
  let out = {};
  let ch = (kids[node] || []).slice().sort();
  ch.forEach(c => { out[c] = nestTree(c, kids); });
  return out;
}

function treeDepth(node, kids) {
  let ch = kids[node] || [];
  if (!ch.length) return 1;
  return 1 + Math.max(...ch.map(c => treeDepth(c, kids)));
}

function processComponent(compNodes, parent, kids) {
  // root = node with no parent in this component
  let roots = compNodes.filter(n => parent[n] === undefined);

  if (roots.length === 0) {
    // pure cycle - all nodes have parents
    let sorted = [...compNodes].sort();
    return { root: sorted[0], tree: {}, has_cycle: true };
  }

  let root = roots.sort()[0];
  let tree = { [root]: nestTree(root, kids) };
  let depth = treeDepth(root, kids);
  return { root, tree, depth };
}

// main export
function analyzeHierarchies(data, creds) {
  if (!Array.isArray(data)) throw new Error('"data" must be an array');

  let { valid, invalid } = validate(data);
  let { unique, dups } = removeDuplicates(valid);
  let { parent, kids, kept, nodes } = buildGraph(unique);
  let components = getComponents(kept, nodes);

  let hierarchies = [];
  components.forEach(comp => {
    let hasEdge = comp.some(n => (kids[n] && kids[n].length) || parent[n] !== undefined);
    if (!hasEdge) return;
    hierarchies.push(processComponent(comp, parent, kids));
  });

  // summary
  let trees = hierarchies.filter(h => !h.has_cycle);
  let cycleCount = hierarchies.filter(h => h.has_cycle).length;
  let bestRoot = '', bestDepth = 0;

  trees.forEach(t => {
    if (t.depth > bestDepth || (t.depth === bestDepth && t.root < bestRoot)) {
      bestDepth = t.depth;
      bestRoot = t.root;
    }
  });

  return {
    user_id: creds.userId,
    email_id: creds.emailId,
    college_roll_number: creds.rollNumber,
    hierarchies,
    invalid_entries: invalid,
    duplicate_edges: dups,
    summary: {
      total_trees: trees.length,
      total_cycles: cycleCount,
      largest_tree_root: bestRoot
    }
  };
}

module.exports = { analyzeHierarchies };
