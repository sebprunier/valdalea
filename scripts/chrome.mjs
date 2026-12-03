// Un Chrome sans fenêtre, piloté par son protocole de débogage, pour photographier ou filmer le jeu en développement
// (scripts/captures.mjs, scripts/video.mjs). Il a un profil à lui, vide, effacé à la fin : la partie de votre
// navigateur n'est ni lue ni touchée.
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Lance Chrome et se connecte à sa page.
 * @returns `send` (une commande du protocole), `once` (attendre un événement), `evaluate` (une expression dans la
 *   page, attendue si c'est une promesse), `dir` (un dossier temporaire, effacé avec le profil) et `close`.
 */
export async function launchChrome(port) {
  const dir = await mkdtemp(join(tmpdir(), 'valdalea-chrome-'));
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(dir, 'profil')}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', 'about:blank'], {
    stdio: 'ignore',
  });
  let socket;
  const close = async () => {
    socket?.close();
    chrome.kill();
    await sleep(300);
    await rm(dir, { recursive: true, force: true });
  };

  let targets;
  try {
    for (let attempt = 0; attempt < 40 && !targets; attempt++) {
      try {
        targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      } catch {
        await sleep(250);
      }
    }
    if (!targets) throw new Error(`Chrome ne répond pas : ${CHROME}`);
    socket = new WebSocket(targets.find((target) => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
  } catch (error) {
    await close();
    throw error;
  }

  let next = 0;
  const waiting = new Map();
  const listeners = new Set();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    const pending = waiting.get(message.id);
    if (pending) {
      waiting.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    } else for (const listener of listeners) listener(message);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++next;
      waiting.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const once = (method) =>
    new Promise((resolve) => {
      const listener = (message) => {
        if (message.method !== method) return;
        listeners.delete(listener);
        resolve(message.params);
      };
      listeners.add(listener);
    });
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  await send('Page.enable');
  return { send, once, evaluate, dir, close };
}
