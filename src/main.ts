import '@fontsource/anton/400.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/barlow/600.css';
import './ui/styles.css';
import { Game } from './game/game';
import { parseParams } from './game/params';

const canvas = document.getElementById('jeu') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const game = new Game(canvas, ui, parseParams(location.search));
(window as unknown as { __kevpulse: () => Record<string, unknown> }).__kevpulse = () => game.debug();
void game.boot();
