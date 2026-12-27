
const crypto = require('crypto')

const botSockets = new Set()
const siteSockets = new Set()
const ownerSockets = new Set()

function event(type, payload = {}, source = 'api') {
  return {
    id: crypto.randomUUID(),
    type,
    source,
    payload,
    createdAt: new Date().toISOString()
  }
}

function safeSend(ws, data) {
  if (ws.readyState !== 1) return false

  try {
    ws.send(JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

function broadcast(sockets, data) {
  let delivered = 0

  for (const ws of sockets) {
    if (safeSend(ws, data)) {
      delivered++
    } else {
      sockets.delete(ws)
    }
  }

  return delivered
}

function registerSocket(sockets, ws) {
  sockets.add(ws)

  ws.on('close', () => sockets.delete(ws))
  ws.on('error', () => sockets.delete(ws))
}

function addBot(ws) {
  registerSocket(botSockets, ws)
}

function addSite(ws) {
  registerSocket(siteSockets, ws)
}

function addOwner(ws) {
  registerSocket(ownerSockets, ws)
}

function toBots(data) {
  return broadcast(botSockets, data)
}

function toSites(data) {
  return broadcast(siteSockets, data)
}

function toOwners(data) {
  return broadcast(ownerSockets, data)
}

function status() {
  return {
    api: 'online',
    botConnected: botSockets.size > 0,
    botConnections: botSockets.size,
    siteConnections: siteSockets.size,
    ownerConnections: ownerSockets.size
  }
}

module.exports = {
  event,
  addBot,
  addSite,
  addOwner,
  toBots,
  toSites,
  toOwners,
  status
}