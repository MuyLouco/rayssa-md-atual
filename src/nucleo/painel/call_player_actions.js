import { listCallPlayerSnapshots, controlCallPlayer, stopGroupCallMusic } from '../../sistemas/call_music.js';

export function registerCallPlayerActions({register,getConn,tokenFor}) {
  // The HTTP endpoint sets owner-panel only after requireOwner. Public actions may not control calls.
  const requireCallOwner = context => {
    if (context?.source !== 'owner-panel') throw new Error('Player de call exclusivo do proprietário.');
  };
  const callToken = state => tokenFor(state.groupJid + ':' + state.callId);
  const safeCall = state => {
    const { groupJid, callId, ...safe } = state;
    return { ...safe, token: callToken(state) };
  };
  register('call.player.list', {
    description: 'Lista somente as calls de áudio gerenciadas, com posição real.',
    handler: async (_args, context) => {
      requireCallOwner(context);
      const conn = getConn();
      if (!conn) throw new Error('WhatsApp desconectado.');
      return { calls: listCallPlayerSnapshots(conn).map(safeCall) };
    },
  });
  register('call.player.control', {
    description: 'Controla uma call gerenciada atual: pausa, retomada, salto ou encerramento.',
    dangerous: true,
    handler: async (args, context) => {
      requireCallOwner(context);
      const conn = getConn();
      if (!conn) throw new Error('WhatsApp desconectado.');
      const token = String(args.token || '').trim();
      const action = String(args.action || '');
      if (!/^[a-f0-9]{32}$/.test(token) || !['pause','resume','skip','stop'].includes(action)) throw new Error('Controle inválido.');
      const current = listCallPlayerSnapshots(conn).find(s => callToken(s) === token);
      if (!current) throw new Error('Call encerrada ou alterada. Atualize o player.');
      if (action === 'stop') {
        if (!await stopGroupCallMusic(conn,current.groupJid,current.callId)) throw new Error('Call encerrada ou alterada.');
        return { stopped:true, token };
      }
      if (action === 'skip' && (typeof args.seconds !== 'number' || !Number.isFinite(args.seconds))) throw new Error('Salto inválido.');
      const next = controlCallPlayer(conn,current.groupJid,current.callId,action,args.seconds);
      return { call: safeCall(next) };
    },
  });

}
