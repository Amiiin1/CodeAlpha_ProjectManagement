import { io } from 'socket.io-client'

let socket = null

/** One authenticated socket per session; the JWT is sent in the handshake. */
export function connectSocket (token) {
  if (socket) socket.disconnect()
  socket = io({ auth: { token }, autoConnect: true })
  return socket
}

export const getSocket = () => socket

export function disconnectSocket () {
  if (socket) socket.disconnect()
  socket = null
}
