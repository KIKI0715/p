import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { Types } from 'mongoose';
import { Call } from '../models/Call';
import { audioDuration, splitAudio, UserFacingError } from './audio';
import { summarize, transcribe } from './callSummary';

async function fail(callId: Types.ObjectId, err: unknown): Promise<void> {
  console.error(`Call ${callId} failed:`, err);
  const error =
    err instanceof UserFacingError ? err.message : '처리 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.';
  await Call.updateOne({ _id: callId }, { status: 'failed', error });
}

async function summarizeCall(callId: Types.ObjectId): Promise<void> {
  const call = await Call.findById(callId);
  if (!call) return; // deleted while it was being processed
  const { title, ...summary } = await summarize(call.transcript, call.callDate);
  await Call.updateOne(
    { _id: callId },
    { ...summary, title: call.title || title, status: 'done', $unset: { error: 1 } }
  );
}

/** Transcribes and summarizes an uploaded recording, then deletes the audio whatever happens. */
export async function processRecording(callId: Types.ObjectId, upload: string): Promise<void> {
  let workDir: string | undefined;
  try {
    workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'call-'));
    const chunks = await splitAudio(upload, workDir);
    const texts: string[] = [];
    let durationSec = 0;
    for (const chunk of chunks) {
      durationSec += await audioDuration(chunk);
      texts.push(await transcribe(chunk));
    }
    const transcript = texts.filter(Boolean).join('\n');
    if (!transcript) throw new UserFacingError('녹음에서 말소리를 찾지 못했어요.');

    // Saved before summarizing so that a failed summary can be retried without the audio.
    await Call.updateOne(
      { _id: callId },
      { transcript, durationSec: Math.round(durationSec), status: 'summarizing' }
    );
    await summarizeCall(callId);
  } catch (err) {
    await fail(callId, err);
  } finally {
    await fs.rm(upload, { force: true });
    if (workDir) await fs.rm(workDir, { recursive: true, force: true });
  }
}

export async function retrySummary(callId: Types.ObjectId): Promise<void> {
  try {
    await summarizeCall(callId);
  } catch (err) {
    await fail(callId, err);
  }
}

/**
 * Processing runs inside this server process, so anything unfinished at startup was cut off.
 * This assumes a single server instance; running several needs a job queue instead.
 */
export async function failInterruptedCalls(): Promise<void> {
  await Call.updateMany(
    { status: { $in: ['transcribing', 'summarizing'] } },
    { status: 'failed', error: '서버가 다시 시작되어 처리가 중단됐어요.' }
  );
}
