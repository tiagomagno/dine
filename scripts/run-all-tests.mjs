// Roda os testes do backend (Jest) e do frontend (Vitest) e combina o
// resultado num único JSON, no formato que `onp-spec verify` espera
// (testResults[].assertionResults[]) — mesmo shape em Jest e Vitest.
import { spawnSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import path from 'path';

const root = process.cwd();
const verificationDir = path.join(root, '.spec', 'verification');
mkdirSync(verificationDir, { recursive: true });

const backendOut = path.join(verificationDir, 'raw-backend.json');
const frontendOut = path.join(verificationDir, 'raw-frontend.json');
const mergedOut = path.join(verificationDir, 'raw.json');

function run(cwd, args) {
    const relOut = path.relative(cwd, args.outputFile);
    console.log(`\n> npm test -- ${args.reporterFlag} --outputFile=${relOut}  (em ${cwd})`);
    spawnSync('npm', ['test', '--', args.reporterFlag, `--outputFile=${relOut}`], {
        cwd,
        shell: true,
        stdio: 'inherit',
    });
}

run(path.join(root, 'backend'), { reporterFlag: '--json', outputFile: backendOut });
run(path.join(root, 'frontend'), { reporterFlag: '--reporter=json', outputFile: frontendOut });

const merged = { testResults: [] };
for (const file of [backendOut, frontendOut]) {
    if (!existsSync(file)) {
        console.error(`aviso: ${file} não foi gerado (suíte pode ter falhado antes de escrever o relatório)`);
        continue;
    }
    try {
        const data = JSON.parse(readFileSync(file, 'utf-8'));
        if (Array.isArray(data.testResults)) merged.testResults.push(...data.testResults);
    } catch (e) {
        console.error(`falha ao ler ${file}: ${e.message}`);
    }
}

writeFileSync(mergedOut, JSON.stringify(merged, null, 2));
console.log(`\nResultado combinado: ${merged.testResults.length} suíte(s) em ${mergedOut}`);
