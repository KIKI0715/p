import { execFile } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { promisify } from 'util';

const run = promisify(execFile);

const CHUNK_SECONDS = 600;

/** A failure whose message is safe and useful to show to the user. */
export class UserFacingError extends Error {}

/**
 * Converts any recording (m4a, amr, 3gp, ...) to small mono MP3 chunks in `outDir`.
 * Chunking keeps hour-long calls under the transcription API's per-file limits.
 */
export async function splitAudio(input: string, outDir: string): Promise<string[]> {
  try {
    await run('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-nostdin',
      // The upload is untrusted: only ever read local files, never URLs in a playlist.
      '-protocol_whitelist', 'file',
      '-i', input,
      '-map', '0:a:0', '-ac', '1', '-ar', '16000', '-b:a', '48k',
      '-f', 'segment', '-segment_time', String(CHUNK_SECONDS), '-reset_timestamps', '1',
      path.join(outDir, 'chunk-%04d.mp3'),
    ]);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error('ffmpeg is not installed on the server');
    }
    console.error('ffmpeg failed:', err);
    throw new UserFacingError('오디오를 읽을 수 없는 파일이에요. 다른 녹음 파일로 시도해 주세요.');
  }
  const files = (await fs.readdir(outDir)).filter((f) => f.startsWith('chunk-')).sort();
  return files.map((f) => path.join(outDir, f));
}

export async function audioDuration(file: string): Promise<number> {
  const { stdout } = await run('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file,
  ]);
  return parseFloat(stdout) || 0;
}
