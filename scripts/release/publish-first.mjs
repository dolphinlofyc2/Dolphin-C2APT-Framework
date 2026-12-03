import { execFileSync } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2).filter((arg) => arg !== '--');
const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const valueAfter = (flag) => {
  const index = args.indexOf(flag);
  return index < 0 ? undefined : args[index + 1];
};
const version = (valueAfter('--version') ?? '').replace(/^v/, '');
const confirm = valueAfter('--confirm');
const expectedConfirmation = `PUBLISH ${packageJson.name}@${packageJson.version}`;

if (version !== packageJson.version) {
  console.error(`Versão obrigatória: ${packageJson.version}. Informe --version ${packageJson.version}.`);
  process.exit(2);
}
if (!args.includes('--publish') || confirm !== expectedConfirmation) {
  console.error('Nenhum publish foi executado. Para a primeira publicação pública, revise o guia e use explicitamente:');
  console.error(`pnpm run release:publish:first -- --version ${packageJson.version} --publish --confirm "${expectedConfirmation}"`);
  process.exit(2);
}

const manifestPath = join(root, 'release', `v${version}`, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const tarballPath = resolve(root, 'release', `v${version}`, manifest.artifacts.npm);
if (!tarballPath.startsWith(join(root, 'release', `v${version}`, 'npm') + '/')) {
  throw new Error('O manifest aponta para um tarball fora da pasta npm esperada.');
}
await access(tarballPath);

console.warn(`ATENÇÃO: isto publicará ${packageJson.name}@${version} publicamente no npm.`);
console.warn('Confirme que você está autenticado na conta npm correta e que a versão, licença e conteúdo foram revisados.');
execFileSync('npm', ['whoami', '--registry=https://registry.npmjs.org'], { cwd: root, stdio: 'inherit' });
execFileSync('npm', ['publish', tarballPath, '--access', 'public', '--registry=https://registry.npmjs.org'], {
  cwd: root,
  stdio: 'inherit'
});
console.log('Publicação concluída pelo registro npm. Verifique a página do pacote e configure Trusted Publishing para releases futuros.');
