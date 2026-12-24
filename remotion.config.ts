import {Config} from '@remotion/cli/config';
import {existsSync} from 'node:fs';

// Navigateur déjà installé dans le conteneur cloud. Ailleurs, Remotion télécharge le sien.
const navigateur = '/opt/pw-browsers/chromium_headless_shell';
if (existsSync(navigateur)) Config.setBrowserExecutable(navigateur);
