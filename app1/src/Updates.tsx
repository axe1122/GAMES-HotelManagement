import { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import type { UpdateState } from '../../shared/types.ts';
import { api } from '../../shared/client.ts';
import { updateBusy, updateText } from '../../shared/updates.ts';
import { Dialog } from './ui.tsx';

/** Versão instalada, estado da procura e botão para agir. */
export function UpdatePanel({ u }: { u: UpdateState }) {
  return (
    <div className="update"><p role="status">Versão {u.current}. {updateText(u)}</p>
      {u.status === 'pronta' ? <InstallButton u={u} className="btn" /> : <button type="button" className="btn quiet" disabled={updateBusy(u)} onClick={() => api('POST', '/update/check')}><RefreshCw aria-hidden />Procurar atualizações</button>}
    </div>
  );
}
export function InstallButton({ u, className }: { u: UpdateState; className?: string }) {
  const [ask, setAsk] = useState(false), [going, setGoing] = useState(false);
  return <>
    <button type="button" className={className} onClick={() => setAsk(true)}><Download aria-hidden />Atualizar para {u.version}</button>
    {ask && <Dialog label="Atualizar o jogo" onClose={() => !going && setAsk(false)}>
      <h2>{going ? 'A instalar…' : `Instalar a versão ${u.version}?`}</h2>
      <p className="story">{going ? 'O jogo vai fechar e voltar a abrir sozinho. Pode demorar um minuto.' : 'O hotel fica guardado. O jogo fecha, atualiza-se e volta a abrir sozinho.'}</p>
      {!going && <div className="row"><button type="button" className="btn" autoFocus onClick={() => { setGoing(true); void api('POST', '/update/install'); }}>Atualizar agora</button><button type="button" className="btn quiet" onClick={() => setAsk(false)}>Ao sair do jogo</button></div>}
    </Dialog>}
  </>;
}
