/**
 * Ignore le prochain clic (phase de capture) : le toucher qui fait changer d'écran ne doit pas
 * cliquer aussi le bouton qui apparaît sous le doigt (le clic arrive au relâchement, après le
 * changement). Sans clic dans le délai, plus rien n'est ignoré.
 */
export function swallowNextClick(target: EventTarget = window, ms = 700): void {
  const stop = (ev: Event) => {
    ev.stopPropagation();
    ev.preventDefault();
    done();
  };
  const done = () => {
    target.removeEventListener('click', stop, { capture: true });
    clearTimeout(timer);
  };
  const timer = setTimeout(done, ms);
  target.addEventListener('click', stop, { capture: true });
}
