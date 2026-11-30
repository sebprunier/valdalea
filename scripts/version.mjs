// Les versions du jeu, au moment de les publier. Le journal des nouveautés
// (src/content/nouveautes.json) est la seule source : le jeu l'affiche, et les
// notes de chaque version publiée sur GitHub en sont tirées.
//
// Usage :
//   node scripts/version.mjs verifier v1.0.0-beta.1   l'étiquette peut-elle être publiée ?
//   node scripts/version.mjs titre v1.0.0-beta.1      titre de la publication GitHub
//   node scripts/version.mjs notes v1.0.0-beta.1      notes de version, en Markdown
import { readFile } from 'node:fs/promises';

const read = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const pkg = await read('../package.json');
const releases = await read('../src/content/nouveautes.json');

const [command, tag = ''] = process.argv.slice(2);
const version = tag.replace(/^v/, '');
const release = releases.find((entry) => entry.version === version);

/** « 4 décembre 2026 », à partir d'une date AAAA-MM-JJ. */
const longDate = (date) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

function fail(message) {
  console.error(message);
  process.exit(1);
}

switch (command) {
  case 'verifier': {
    const problems = [];
    if (!/^v\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(tag)) problems.push(`« ${tag} » n'est pas une étiquette de version : v1.0.0, v1.0.0-beta.2…`);
    if (version !== pkg.version) problems.push(`L'étiquette ${tag} ne correspond pas à la version de package.json (${pkg.version}).`);
    if (!release) problems.push(`Le journal des nouveautés (src/content/nouveautes.json) n'a pas d'entrée pour la version ${version}.`);
    else if (!release.date) problems.push(`L'entrée ${version} du journal des nouveautés n'a pas de date de publication.`);
    else if (releases[0] !== release) problems.push(`L'entrée ${version} n'est pas la première du journal des nouveautés : la plus récente vient en premier.`);
    if (problems.length > 0) fail(problems.join('\n'));
    console.log(`${tag} : prête à être publiée.`);
    break;
  }
  case 'titre':
    if (!release) fail(`Aucune entrée pour la version ${version} dans le journal des nouveautés.`);
    console.log(`${release.nom} (${release.version})`);
    break;
  case 'notes':
    if (!release) fail(`Aucune entrée pour la version ${version} dans le journal des nouveautés.`);
    console.log(
      [
        `**${release.nom}**${release.date ? `, publiée le ${longDate(release.date)}` : ''}.`,
        '',
        ...release.changements.map((change) => `- ${change}`),
        '',
        'Jouer : <https://www.valdalea.fr>',
      ].join('\n'),
    );
    break;
  default:
    fail('Usage : node scripts/version.mjs verifier|titre|notes v1.0.0-beta.1');
}
