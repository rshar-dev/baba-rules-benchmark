importScripts('engine.js', 'solver.js');
onmessage = e => {
  const { rows, opts } = e.data, t = Date.now();
  const r = self.Solver.solve(self.Engine.parseLevel(rows), opts);
  postMessage(Object.assign(r, { ms: Date.now() - t }));
};
