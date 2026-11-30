import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PORTRAIT_QUERY } from '../src/ui/portrait';

describe('téléphone tenu debout', () => {
  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');

  it("le combat se met en pause exactement quand « Tourne ton téléphone » s'affiche", () => {
    expect(css).toContain(`@media ${PORTRAIT_QUERY} { body.en-combat .tourner { display: flex; } }`);
  });

  it('la fiche de la carte ne passe sous le plan qu’en portrait (en paysage, les quartiers restaient empilés)', () => {
    expect(css).toContain('@media (max-width: 760px) and (orientation: portrait) {\n  .carte .corps { flex-direction: column;');
  });
});
