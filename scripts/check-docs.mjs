import { access, readFile } from 'node:fs/promises';

const required = [
  'README.md',
  'IMPLEMENTATION_PLAN.md',
  'DISTRIBUTION_REPORT.md',
  'DEPENDENCIES.md',
  'RELEASE_AND_DOWNLOAD.md',
  'docs/architecture.md',
  'docs/implementation-roadmap.md',
  'docs/decisions/0001-core-decoupling.md'
];
const missing = [];

for (const file of required) {
  try {
    const url = new URL(`../${file}`, import.meta.url);
    await access(url);
    const content = await readFile(url, 'utf8');
    if (content.trim().length < 20) missing.push(`${file} (vazio ou incompleto)`);
  } catch {
    missing.push(file);
  }
}

if (missing.length > 0) {
  console.error(`Documentação ausente/incompleta: ${missing.join(', ')}`);
  process.exitCode = 1;
} else {
  console.log(`Documentação mínima presente (${required.length} arquivos).`);
}
