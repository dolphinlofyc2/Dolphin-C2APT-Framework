import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const root = resolve(scriptDir, '../..');
const releaseRoot = join(root, 'release');
const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const v13Dir = join(root, 'packages/discordjs-v13-adapter');
const v13PackageJson = JSON.parse(await readFile(join(v13Dir, 'package.json'), 'utf8'));

function requestedVersion(args) {
  const versionIndex = args.indexOf('--version');
  if (versionIndex === -1) return packageJson.version;
  const version = args[versionIndex + 1];
  if (!version) throw new Error('Uso: pnpm run release:prepare -- --version X.Y.Z');
  return version.replace(/^v/, '');
}

function run(command, args, cwd = root) {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  execFileSync(command, args, { cwd, stdio: 'inherit' });
}

function runTar(outputFile, sourceDirectory, entries) {
  const args = [
    '-czf', outputFile,
    '--exclude=.git',
    '--exclude=node_modules',
    '--exclude=dist',
    '--exclude=coverage',
    '--exclude=./release',
    '--exclude=.env',
    '--exclude=.env.*',
    '--exclude=.npmrc',
    '-C', sourceDirectory,
    ...entries
  ];
  run('tar', args);
}

const version = requestedVersion(process.argv.slice(2));
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  throw new Error(`Versão inválida: ${version}. Use Semantic Versioning, por exemplo 1.1.1.`);
}
if (version !== packageJson.version) {
  throw new Error(`Versão solicitada ${version} difere de package.json (${packageJson.version}). Atualize a versão e o lockfile antes de preparar a release.`);
}

const output = join(releaseRoot, `v${version}`);
try {
  await access(output);
  throw new Error(`O diretório ${output} já existe. Preserve ou remova manualmente os artefatos anteriores antes de repetir.`);
} catch (error) {
  if (error instanceof Error && error.message.startsWith('O diretório ')) throw error;
}

await mkdir(join(output, 'npm'), { recursive: true });
await mkdir(join(output, 'github'), { recursive: true });
await mkdir(join(output, 'dependencies'), { recursive: true });

run('pnpm', ['install', '--frozen-lockfile']);
run('pnpm', ['test:coverage']);
run('pnpm', ['typecheck']);
run('pnpm', ['lint']);
run('pnpm', ['build']);
run('pnpm', ['run', 'docs']);
run('pnpm', ['audit']);
run('pnpm', ['pack', '--pack-destination', join(output, 'npm')]);
run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], v13Dir);
run('npm', ['test'], v13Dir);
run('npm', ['run', 'typecheck'], v13Dir);
run('npm', ['run', 'build'], v13Dir);
run('npm', ['pack', '--pack-destination', join(output, 'npm')], v13Dir);

const npmNames = await readdir(join(output, 'npm'));
const npmSlug = packageJson.name.replace(/^@/, '').replace('/', '-');
const tgz = npmNames.find((file) => file === `${npmSlug}-${version}.tgz`);
const v13Slug = v13PackageJson.name.replace(/^@/, '').replace('/', '-');
const v13Tgz = npmNames.find((file) => file === `${v13Slug}-${v13PackageJson.version}.tgz`);
if (!tgz || !v13Tgz) throw new Error('A preparação não criou os tarballs npm principal e/ou v13.');
const mainTarballPath = join(output, 'npm', tgz);
const mainTarballEntries = execFileSync('tar', ['-tzf', mainTarballPath], { encoding: 'utf8' }).trim().split('\n');
const requiredMainEntries = [
  'package/dist/index.js',
  'package/dist/index.d.ts',
  'package/src/index.ts',
  'package/tests/unit/discord.test.ts',
  'package/scripts/release/prepare.mjs',
  'package/tsconfig.json',
  'package/pnpm-workspace.yaml',
  'package/packages/discordjs-v13-adapter/src/index.ts',
  'package/packages/discordjs-v13-adapter/dist/index.js',
  'package/packages/discordjs-v13-adapter/test/adapter.test.mjs',
  'package/packages/discordjs-v13-adapter/package-lock.json'
];
const missingMainEntries = requiredMainEntries.filter((entry) => !mainTarballEntries.includes(entry));
if (missingMainEntries.length > 0) {
  throw new Error(`O tarball principal está sem arquivos-fonte essenciais: ${missingMainEntries.join(', ')}`);
}
if (mainTarballEntries.some((entry) => entry.includes('/node_modules/')
  || entry.startsWith('package/coverage/')
  || entry.startsWith('package/release/'))) {
  throw new Error('O tarball principal contém node_modules, coverage ou artefatos locais de release.');
}

const installRoot = await mkdtemp(join(tmpdir(), 'dolphin-install-check-'));
try {
  const mainInstall = join(installRoot, 'main');
  const v13Install = join(installRoot, 'v13');
  await mkdir(mainInstall);
  await mkdir(v13Install);
  await writeFile(join(mainInstall, 'package.json'), '{"private":true}\n', 'utf8');
  await writeFile(join(v13Install, 'package.json'), '{"private":true}\n', 'utf8');

  run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', join(output, 'npm', tgz)], mainInstall);
  run('node', ['--input-type=module', '-e', "import * as p from '@dolphin-lofy-framework/c2-apt-framework'; for (const k of ['Dolphin','ComponentsV2','ModerationService','TicketService','CommerceService','SQLiteAdapter','MySQLAdapter','PostgreSQLAdapter','MemoryCache','RedisCache','PluginManager','parseDuration']) if (!(k in p)) throw new Error('missing export: '+k);"], mainInstall);
  run('node', ['-e', "const p=require('@dolphin-lofy-framework/c2-apt-framework'); for (const k of ['Dolphin','ComponentsV2','MemoryCache','parseDuration']) if (!(k in p)) throw new Error('missing CJS export: '+k);"], mainInstall);
  await writeFile(join(mainInstall, 'consumer.mts'), "import { Dolphin, MemoryCache, type SQLiteConnection, type MySqlPool, type PostgresPool } from '@dolphin-lofy-framework/c2-apt-framework';\nconst app = new Dolphin();\nconst cache = new MemoryCache();\nconst driverTypes: unknown[] = [undefined as unknown as SQLiteConnection, undefined as unknown as MySqlPool, undefined as unknown as PostgresPool];\nvoid app; void cache; void driverTypes;\n", 'utf8');
  run(join(root, 'node_modules/.bin/tsc'), ['--noEmit', '--skipLibCheck', '--strict', '--target', 'ES2023', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', 'consumer.mts'], mainInstall);

  run('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', join(output, 'npm', v13Tgz)], v13Install);
  run('node', ['--input-type=module', '-e', "import { version } from 'discord.js'; import { DiscordJsV13Adapter } from '@dolphin-lofy/discordjs-v13-adapter'; if (version !== '13.16.0') throw new Error('wrong discord.js version: '+version); const c = new DiscordJsV13Adapter().createClient({ intents: [] }); c.destroy();"], v13Install);
} finally {
  await rm(installRoot, { recursive: true, force: true });
}

await writeFile(join(root, 'DISTRIBUTION_REPORT.md'), `# Relatório de distribuição local\n\nBuild local da candidata ${version}. A preparação automatizada concluiu os testes, lint, typecheck, cobertura, build, verificação documental, auditoria de dependências e testes isolados de discord.js v13. O tarball principal contém runtime compilado, declarações, fonte, testes, scripts e configurações do projeto; o adapter v13 permanece um subpacote e tarball independentes. Os dois tarballs foram instalados em diretórios temporários e os exports ESM/CommonJS e declarações TypeScript do pacote principal foram verificados.\n\nOs nomes e caminhos concretos dos arquivos estão no arquivo release/v${version}/manifest.json após a preparação. Nenhum node_modules é distribuído. O pacote v13 é um adapter legado de baixo nível; não tem paridade funcional com o pacote principal. Os testes não fazem login Discord nem acessam bancos, Redis ou gateways reais. Nenhuma publicação npm ou alteração remota ao GitHub foi feita.\n`, 'utf8');

const sourceArchive = join(output, 'github', `dolphin-c2-apt-framework-${version}-source.tar.gz`);
runTar(sourceArchive, root, ['.']);
const sourceZip = join(output, 'github', `dolphin-c2-apt-framework-${version}-source.zip`);
const stagingDir = await mkdtemp(join(tmpdir(), 'dolphin-c2-source-'));
try {
  run('tar', ['-xzf', sourceArchive, '-C', stagingDir]);
  run('zip', ['-qr', sourceZip, '.'], stagingDir);
} finally {
  await rm(stagingDir, { recursive: true, force: true });
}

const dependenciesDir = join(output, 'dependencies');
for (const file of ['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml']) {
  await copyFile(join(root, file), join(dependenciesDir, file));
}
const v13DependenciesDir = join(dependenciesDir, 'discordjs-v13-adapter');
await mkdir(v13DependenciesDir, { recursive: true });
for (const file of ['package.json', 'package-lock.json']) {
  await copyFile(join(v13Dir, file), join(v13DependenciesDir, file));
}
const dependencyGuide = `# Dependências do Dolphin C2 APT Framework ${version}\n\nEste pacote de metadados contém package.json e lockfiles; ele não contém node_modules. node_modules é específico do sistema/arquitetura e deve ser criado localmente.\n\nCom Node.js instalado, extraia o código-fonte e execute na pasta do projeto:\n\n\`\`\`bash\ncorepack enable\ncorepack prepare pnpm@11.25.0 --activate\npnpm install --frozen-lockfile\n\`\`\`\n\nPara instalar somente o pacote publicado e suas dependências de runtime em um projeto consumidor, use \`npm install @dolphin-lofy-framework/c2-apt-framework\` ou \`pnpm add @dolphin-lofy-framework/c2-apt-framework\`.\n`;
await writeFile(join(dependenciesDir, 'DEPENDENCIES.md'), dependencyGuide, 'utf8');
const dependenciesArchive = join(output, 'github', `dolphin-c2-apt-framework-${version}-dependency-manifests.tar.gz`);
runTar(dependenciesArchive, dependenciesDir, ['.']);

const artifacts = {
  npm: `npm/${tgz}`,
  discordJsV13Adapter: `npm/${v13Tgz}`,
  githubSource: `github/${sourceArchive.split('/').at(-1)}`,
  githubZip: `github/${sourceZip.split('/').at(-1)}`,
  dependencyManifests: `github/${dependenciesArchive.split('/').at(-1)}`
};
const sha256 = {};
for (const artifactPath of Object.values(artifacts)) {
  const contents = await readFile(join(output, artifactPath));
  sha256[artifactPath] = createHash('sha256').update(contents).digest('hex');
}
const manifest = {
  name: packageJson.name,
  version,
  createdAt: new Date().toISOString(),
  status: 'prepared-not-published',
  artifacts,
  sha256,
  nodeModules: 'not-included; install locally from the lockfile'
};
await writeFile(join(output, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
await writeFile(join(output, 'SHA256SUMS'), `${Object.entries(sha256).map(([path, hash]) => `${hash}  ${path}`).join('\n')}\n`, 'utf8');

console.log('\nArtefatos gerados (nenhum foi enviado ou publicado):');
console.log(`NPM: ${join(output, 'npm', tgz)}`);
console.log(`Adapter v13 separado: ${join(output, 'npm', v13Tgz)}`);
console.log(`GitHub source: ${sourceArchive}`);
console.log(`GitHub source ZIP: ${sourceZip}`);
console.log(`Manifestos de dependências: ${dependenciesArchive}`);
console.log(`Manifest: ${join(output, 'manifest.json')}`);
console.log(`SHA-256 checksums: ${join(output, 'SHA256SUMS')}`);
console.log('node_modules não foi empacotado; use pnpm install --frozen-lockfile no computador de destino.');
