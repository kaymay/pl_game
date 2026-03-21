import type { RealtimeChannel } from '@supabase/supabase-js';
import type { CEFRLevel, MultipleChoiceQuestion } from '@/types';
import { createClient } from '@/lib/supabase';

const ROOM_ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_ID_LENGTH = 6;

export interface BattleAnswerPayload {
  playerId: string;
  questionIndex: number;
  answerIndex: number;
  isCorrect: boolean;
}

export interface BattleStartPayload {
  hostId: string;
  cefrLevel: CEFRLevel;
  questions: MultipleChoiceQuestion[];
  startedAt: number;
}

export interface BattlePresencePayload {
  playerId: string;
}

export interface BattleEndPayload {
  playerId: string;
  correct: number;
  total: number;
}

export interface NextQuestionPayload {
  questionIndex: number;
  timestamp: number;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

function assertSupabaseConfigured() {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
  }
}

function randomRoomId(): string {
  return Array.from({ length: ROOM_ID_LENGTH })
    .map(() => ROOM_ID_CHARS[Math.floor(Math.random() * ROOM_ID_CHARS.length)])
    .join('');
}

function subscribeChannel(channel: RealtimeChannel): Promise<void> {
  return new Promise((resolve, reject) => {
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') resolve();
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        reject(new Error(`Realtime channel subscription failed: ${status}`));
      }
    });
  });
}

export async function createBattleRoom(cefrLevel: CEFRLevel): Promise<string> {
  assertSupabaseConfigured();
  const client = createClient();
  const roomId = randomRoomId();
  const channel = client.channel(`battle-room-${roomId}`, {
    config: {
      broadcast: { self: false, ack: true },
    },
  });

  await subscribeChannel(channel);

  await channel.send({
    type: 'broadcast',
    event: 'room-created',
    payload: { cefrLevel },
  });

  await channel.unsubscribe();
  return roomId;
}

export async function joinBattleRoom(roomId: string): Promise<RealtimeChannel> {
  assertSupabaseConfigured();
  const client = createClient();
  const channel = client.channel(`battle-room-${roomId.toUpperCase()}`, {
    config: {
      broadcast: { self: false, ack: true },
    },
  });

  await subscribeChannel(channel);
  return channel;
}

export async function broadcastAnswer(
  channel: RealtimeChannel,
  playerId: string,
  questionIndex: number,
  answerIndex: number,
  isCorrect: boolean
): Promise<void> {
  assertSupabaseConfigured();

  await channel.send({
    type: 'broadcast',
    event: 'answer',
    payload: {
      playerId,
      questionIndex,
      answerIndex,
      isCorrect,
    } satisfies BattleAnswerPayload,
  });
}

export function onOpponentAnswer(
  channel: RealtimeChannel,
  callback: (payload: BattleAnswerPayload) => void
): () => void {
  if (!isSupabaseConfigured()) {
    return () => undefined;
  }

  channel.on('broadcast', { event: 'answer' }, ({ payload }) => {
    const parsed = payload as BattleAnswerPayload;
    callback(parsed);
  });

  return () => undefined;
}

export function onBattleStart(
  channel: RealtimeChannel,
  callback: (payload: BattleStartPayload) => void
): () => void {
  if (!isSupabaseConfigured()) {
    return () => undefined;
  }

  channel.on('broadcast', { event: 'battle-start' }, ({ payload }) => {
    callback(payload as BattleStartPayload);
  });

  return () => undefined;
}

export function onPlayerJoined(
  channel: RealtimeChannel,
  callback: (payload: BattlePresencePayload) => void
): () => void {
  if (!isSupabaseConfigured()) {
    return () => undefined;
  }

  channel.on('broadcast', { event: 'player-joined' }, ({ payload }) => {
    callback(payload as BattlePresencePayload);
  });

  return () => undefined;
}

export async function broadcastBattleStart(
  channel: RealtimeChannel,
  payload: BattleStartPayload
): Promise<void> {
  assertSupabaseConfigured();
  await channel.send({
    type: 'broadcast',
    event: 'battle-start',
    payload,
  });
}

export async function broadcastPlayerJoined(channel: RealtimeChannel, payload: BattlePresencePayload): Promise<void> {
  assertSupabaseConfigured();
  await channel.send({
    type: 'broadcast',
    event: 'player-joined',
    payload,
  });
}

export async function closeBattleRoom(channel: RealtimeChannel): Promise<void> {
  if (!isSupabaseConfigured()) return;
  await channel.unsubscribe();
}

export async function broadcastBattleEnd(
  channel: RealtimeChannel,
  payload: BattleEndPayload
): Promise<void> {
  assertSupabaseConfigured();
  await channel.send({
    type: 'broadcast',
    event: 'battle-end',
    payload,
  });
}

export function onBattleEnd(
  channel: RealtimeChannel,
  callback: (payload: BattleEndPayload) => void
): () => void {
  if (!isSupabaseConfigured()) return () => undefined;

  channel.on('broadcast', { event: 'battle-end' }, ({ payload }) => {
    callback(payload as BattleEndPayload);
  });

  return () => undefined;
}

export async function broadcastNextQuestion(
  channel: RealtimeChannel,
  payload: NextQuestionPayload
): Promise<void> {
  assertSupabaseConfigured();
  await channel.send({
    type: 'broadcast',
    event: 'next-question',
    payload,
  });
}

export function onNextQuestion(
  channel: RealtimeChannel,
  callback: (payload: NextQuestionPayload) => void
): () => void {
  if (!isSupabaseConfigured()) return () => undefined;

  channel.on('broadcast', { event: 'next-question' }, ({ payload }) => {
    callback(payload as NextQuestionPayload);
  });

  return () => undefined;
}
