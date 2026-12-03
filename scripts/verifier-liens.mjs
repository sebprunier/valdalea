// Vérifie que les pages officielles citées par le jeu répondent toujours.
// Usage : npm run liens [-- --rapport rapport.md]
//
// Avec --rapport, écrit aussi un compte rendu en Markdown : les pages disparues (404, 410), puis celles qui ne
// répondent pas pour l'instant (site indisponible, refus des lectures automatiques), avec, pour chacune, les fichiers
// du jeu qui la citent. La vérification de chaque semaine (.github/workflows/sources.yml) s'en sert pour ouvrir une
// issue, seulement quand une page a disparu : une indisponibilité passagère ne mérite pas d'alerte.
import { execFile } from 'node:child_process';
import { appendFile, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sources = JSON.parse(await readFile(join(ROOT, 'src/content/sources.json'), 'utf8'));
const reportArg = process.argv.indexOf('--rapport');
const reportFile = reportArg > 0 ? process.argv[reportArg + 1] : null;

/** Une page disparue, et non simplement injoignable : le serveur répond qu'elle n'existe pas, ou plus. */
const GONE = new Set([404, 410]);

/** Code HTTP de la page, ou un texte décrivant l'erreur. */
async function check(url) {
  try {
    const response = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(30_000) });
    return response.status;
  } catch (error) {
    // Certains serveurs envoient une chaîne de certificats incomplète, que Node refuse
    // alors que les navigateurs la complètent : on redemande alors la page avec curl.
    try {
      const { stdout } = await run('curl', ['-s', '-o', '/dev/null', '-L', '--max-time', '30', '-w', '%{http_code}', url]);
      return Number(stdout);
    } catch {
      return `erreur (${error.cause?.code ?? error.name})`;
    }
  }
}

/** Les fichiers du jeu qui citent une source, par son identifiant entre guillemets. */
async function citations() {
  const files = [];
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (/\.(ts|json)$/.test(entry.name) && entry.name !== 'sources.json') files.push(path);
    }
  };
  await walk(join(ROOT, 'src'));
  const texts = await Promise.all(files.map(async (file) => [relative(ROOT, file), await readFile(file, 'utf8')]));
  return (id) => texts.filter(([, text]) => text.includes(`'${id}'`) || text.includes(`"${id}"`)).map(([file]) => file);
}

const citedIn = await citations();
const gone = [];
const unreachable = [];
let manual = 0;
for (const [id, source] of Object.entries(sources)) {
  const status = await check(source.url);
  // Certaines pages refusent les lectures automatiques (403) : elles sont marquées « manuel » et se relisent dans un navigateur.
  const byHand = source.manuel === true && status === 403;
  const ok = status === 200;
  if (byHand) manual++;
  else if (GONE.has(status)) gone.push({ id, source, status });
  else if (!ok) unreachable.push({ id, source, status });
  console.log(`${ok ? 'OK  ' : byHand ? 'MAIN' : 'KO  '} ${String(status).padEnd(5)} ${id}\n      ${source.url}`);
}

const broken = gone.length + unreachable.length;
if (manual > 0) console.log(`\n${manual} source(s) à relire à la main : la page refuse les lectures automatiques.`);
console.log(broken === 0 ? '\nToutes les autres sources répondent.' : `\n${broken} source(s) à vérifier à la main, dont ${gone.length} disparue(s).`);

if (reportFile) {
  const line = ({ id, source, status }) => {
    const where = citedIn(id);
    return `- **${source.editeur}, « ${source.titre} »** (\`${id}\`) : ${status}\n  ${source.url}\n  Citée dans : ${where.length > 0 ? where.map((file) => `\`${file}\``).join(', ') : 'aucun fichier'}.`;
  };
  const today = new Date().toISOString().slice(0, 10);
  const report = [
    `## Sources officielles : vérification du ${today}`,
    '',
    `${Object.keys(sources).length} sources vérifiées.`,
    ...(gone.length > 0 ? ['', '### Pages disparues (404 ou 410)', '', 'À remplacer : trouver la nouvelle adresse de la page, ou une autre source officielle, puis mettre à jour `src/content/sources.json` (et la date de consultation).', '', ...gone.map(line)] : []),
    ...(unreachable.length > 0 ? ['', '### Pages qui ne répondent pas pour l’instant', '', 'Site indisponible, ou qui refuse les lectures automatiques : à relire dans un navigateur si cela dure.', '', ...unreachable.map(line)] : []),
    ...(manual > 0 ? ['', `${manual} source(s) marquée(s) « manuel » : elles refusent les lectures automatiques, et se relisent dans un navigateur.`] : []),
    ...(broken === 0 ? ['', manual > 0 ? 'Toutes les autres sources répondent.' : 'Toutes les sources répondent.'] : []),
    '',
  ].join('\n');
  await writeFile(reportFile, report);
  // Dans GitHub Actions : le nombre de pages disparues, pour décider d'ouvrir une issue.
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `disparues=${gone.length}\n`);
}

process.exitCode = broken === 0 ? 0 : 1;
