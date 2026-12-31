import type { UpdateState } from './types.ts';

export function updateText(u: UpdateState): string {
  switch (u.status) {
    case 'procurar': return 'A procurar atualizações…';
    case 'descarregar': return `A descarregar a versão ${u.version}: ${u.percent ?? 0} %. Pode continuar a jogar.`;
    case 'pronta': return `A versão ${u.version} está pronta. Instala-se agora ou quando sair do jogo.`;
    case 'atual': return 'Tem a versão mais recente.';
    case 'erro': return 'Não foi possível procurar atualizações. Verifique a ligação à internet.';
    default: return 'As atualizações procuram-se sozinhas ao abrir o jogo.';
  }
}
export const updateBusy = (u: UpdateState) => u.status === 'procurar' || u.status === 'descarregar';
