import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const apply = args.includes('--apply');
const repository = args.find((arg) => !arg.startsWith('--')) ?? process.env.DOLPHIN_GITHUB_REPOSITORY;

if (!repository || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
  console.error('Uso: pnpm run github:connect -- <OWNER>/<REPOSITORY> [--apply]');
  console.error('Ou defina DOLPHIN_GITHUB_REPOSITORY=OWNER/REPOSITORY. Sem --apply, somente valida e mostra a ação.');
  process.exit(2);
}

const expected = `https://github.com/${repository}.git`;
let existing;
try {
  existing = execFileSync('git', ['remote', 'get-url', 'origin'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore']
  }).trim();
} catch {
  existing = undefined;
}

if (existing) {
  const normalized = existing.replace(/\.git$/, '');
  const expectedNormalized = expected.replace(/\.git$/, '');
  const expectedSsh = `git@github.com:${repository}`;
  if (normalized !== expectedNormalized && normalized !== expectedSsh) {
    console.error(`Remote origin já aponta para outro repositório: ${existing}`);
    console.error('Nenhuma alteração foi feita. Revise o remote manualmente antes de continuar.');
    process.exit(1);
  }
  console.log(`Remote origin já configurado para ${repository}.`);
  console.log('Este script não faz push, não cria o repositório remoto e não configura credenciais.');
  process.exit(0);
}

if (!apply) {
  console.log(`Dry-run: git remote add origin ${expected}`);
  console.log('Para aplicar somente a configuração local, repita com --apply. Isso não cria o repositório nem envia commits.');
  process.exit(0);
}

execFileSync('git', ['remote', 'add', 'origin', expected], { stdio: 'inherit' });
console.log(`Remote origin configurado: ${expected}`);
console.log('Nenhum push foi executado. Revise o remote e os commits antes de enviar código ao GitHub.');
