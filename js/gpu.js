// Garde-fous pour les cartes graphiques : elles ne réagissent pas toutes de la même façon
export function guard(renderer) {
  const gl = renderer.getContext(), src = gl.shaderSource.bind(gl);
  // pow() d'un nombre à peine négatif donne « pas un nombre » sur certaines cartes ; un seul point suffit alors à noircir tout l'écran
  gl.shaderSource = (s, code) => src(s, code.replace(/\bpow\s*\(/g, 'powS(').replace(/^(\s*#version[^\n]*\n)?/, '$1#define powS(a,b) pow(max(a,1e-9),b)\n'));
  // mémoire graphique perdue (carte saturée, mise en veille) : la page repart d'elle-même, en qualité allégée
  renderer.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault(); let n = 0; try { n = +sessionStorage.getItem('reprise') || 0; sessionStorage.setItem('reprise', n + 1); } catch { n = 9; }
    if (n < 2) setTimeout(() => location.reload(), 400);
  });
  let again = 0; try { again = +sessionStorage.getItem('reprise') || 0; } catch { /* stockage refusé : tant pis */ }
  return { light: again > 0 };
}
