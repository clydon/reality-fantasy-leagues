// `run` with every show that has a secret role read as one whose viewers have to guess it too (a rulebook's viewersGuess): the only kind whose roles are kept from them.
// Pass each copy of the engine the check reads through (jiti's, and require's own).
module.exports.whileGuessed = (engines, run) => {
  const was = engines.map((e) => e.formatOf);
  engines.forEach((e, i) => {
    e.formatOf = (state) => {
      const f = was[i](state);
      return f.roles ? Object.assign(Object.create(f), { roles: { ...f.roles, viewersGuess: true } }) : f;
    };
  });
  try {
    return run();
  } finally {
    engines.forEach((e, i) => (e.formatOf = was[i]));
  }
};
