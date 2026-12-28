/**
 * Load test script: simulates N concurrent viewers joining a live quiz and answering.
 * Usage:
 *   1. Start server & open a Quiz Lobby (with PIN disabled) from /admin/quiz
 *   2. Run: node scripts/loadtest-quiz.mjs 300 http://localhost:4000
 */
import { io } from 'socket.io-client';

const BOT_COUNT = Number(process.argv[2] ?? 200);
const SERVER_URL = process.argv[3] ?? 'http://localhost:4000';

console.log(`🚀 Starting load test: ${BOT_COUNT} bots -> ${SERVER_URL}`);

let connected = 0;
let joined = 0;
let answered = 0;
const sockets = [];

async function createBot(i) {
  const res = await fetch(`${SERVER_URL}/api/guest/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ displayName: `LookMee_Bot_${i}` })
  });
  const guest = await res.json();

  const socket = io(SERVER_URL, {
    transports: ['websocket'],
    auth: { guestToken: guest.sessionToken }
  });

  socket.on('connect', () => {
    connected++;
    socket.emit('quiz:join', { guestToken: guest.sessionToken }, (ack) => {
      if (ack?.ok) joined++;
    });
  });

  socket.on('quiz:state', (state) => {
    if (state.phase === 'QUESTION' && state.currentQuestion) {
      const delay = Math.floor(Math.random() * 4000);
      setTimeout(() => {
        const opt = Math.floor(Math.random() * state.currentQuestion.options.length);
        socket.emit('quiz:answer', { optionIndex: opt }, (ack) => {
          if (ack?.ok) answered++;
        });
      }, delay);
    }
  });

  sockets.push(socket);
}

for (let i = 1; i <= BOT_COUNT; i++) {
  createBot(i).catch(() => {});
  if (i % 50 === 0) {
    await new Promise((r) => setTimeout(r, 150));
  }
}

setInterval(() => {
  console.log(
    `[Stats] Connected: ${connected}/${BOT_COUNT} | Joined Quiz: ${joined} | Answers Sent: ${answered}`
  );
}, 2000);
