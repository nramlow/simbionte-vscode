// Self-check: o matcher do próprio activity-hook.js (extrairPlanoDoComandoBash)
// acha o plano citado num comando Bash tanto na pasta antiga
// (docs/superpowers/plans) quanto em docs/plans — e continua ignorando
// docs/other/plans. Observável: o hook grava o progresso do plano no projeto.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync, execFileSync } = require('child_process');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'simbionte-pasta-home-'));
process.env.HOME = home;
process.env.USERPROFILE = home;
const claude = path.join(home, '.claude');
fs.mkdirSync(claude, { recursive: true });
fs.copyFileSync(path.join(__dirname, '..', 'claude-hooks', 'activity-hook.js'), path.join(claude, 'activity-hook.js'));
fs.copyFileSync(path.join(__dirname, '..', 'store.js'), path.join(claude, 'simbionte-store.js'));
const HOOK = path.join(claude, 'activity-hook.js');

const { resolverProjeto, lerProjeto } = require('../store.js');

// [pasta, o hook deve reconhecer o plano?]
const casos = [
  ['docs/superpowers/plans', true],
  ['docs/plans', true],
  ['docs/other/plans', false],
];

try {
  for (const [pasta, casa] of casos) {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'simbionte-pasta-'));
    try {
      execSync('git init -q', { cwd: raiz });
      const arquivo = path.join(raiz, ...pasta.split('/'), 'x.md');
      fs.mkdirSync(path.dirname(arquivo), { recursive: true });
      fs.writeFileSync(arquivo, '- [x] a\n- [ ] b\n');
      const proj = resolverProjeto(raiz);
      const payload = JSON.stringify({ tool_name: 'Bash', cwd: raiz, tool_input: { command: `cat ${pasta}/x.md` } });
      execFileSync(process.execPath, [HOOK], { input: payload });
      const p = (lerProjeto(proj.id) || {}).progress;
      if (casa) {
        assert.ok(p, `${pasta}: o hook deveria registrar o progresso do plano citado`);
        assert.strictEqual(p.completed, 1, pasta);
        assert.strictEqual(p.total, 2, pasta);
      } else {
        assert.ok(!p, `${pasta}: fora do padrão, o hook não deveria registrar progresso`);
      }
    } finally {
      fs.rmSync(raiz, { recursive: true, force: true });
    }
  }
  console.log('OK: matcher do activity-hook reconhece docs/superpowers/plans e docs/plans, ignora docs/other/plans');
} finally {
  fs.rmSync(home, { recursive: true, force: true });
}
