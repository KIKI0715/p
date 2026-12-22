import { promises as fs } from 'fs';
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { Call } from '../models/Call';
import { processRecording, retrySummary } from '../services/callProcessor';
import { isCalendarDate } from '../utils/date';

const NOT_FOUND = { error: '통화를 찾을 수 없어요.' };

export async function listCalls(req: AuthRequest, res: Response): Promise<void> {
  const calls = await Call.find({ userId: req.userId })
    .select('-transcript')
    .sort({ callDate: -1, createdAt: -1 });
  res.json(calls);
}

export async function createCall(req: AuthRequest, res: Response): Promise<void> {
  if (!req.file) {
    res.status(400).json({ error: '녹음 파일을 첨부해 주세요.' });
    return;
  }
  const { path: upload } = req.file;
  try {
    const { title, callDate } = req.body;
    if (!isCalendarDate(callDate)) {
      await fs.rm(upload, { force: true });
      res.status(400).json({ error: '통화 날짜는 YYYY-MM-DD 형식이어야 해요.' });
      return;
    }
    const call = await Call.create({ userId: req.userId, title: String(title ?? ''), callDate });
    void processRecording(call._id as typeof call.userId, upload).catch(console.error);
    res.status(202).json(call);
  } catch (err) {
    await fs.rm(upload, { force: true });
    throw err;
  }
}

export async function getCall(req: AuthRequest, res: Response): Promise<void> {
  const call = await Call.findOne({ _id: req.params.id, userId: req.userId });
  if (!call) {
    res.status(404).json(NOT_FOUND);
    return;
  }
  res.json(call);
}

export async function retryCall(req: AuthRequest, res: Response): Promise<void> {
  // Matching on the status makes a double tap start only one retry.
  const call = await Call.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId, status: 'failed', transcript: { $ne: '' } },
    { status: 'summarizing', $unset: { error: 1 } },
    { new: true }
  );
  if (!call) {
    res.status(409).json({ error: '다시 요약할 수 없어요. 녹음 파일을 새로 올려 주세요.' });
    return;
  }
  void retrySummary(call._id as typeof call.userId).catch(console.error);
  res.status(202).json(call);
}

export async function updateActionItem(req: AuthRequest, res: Response): Promise<void> {
  const { done } = req.body;
  if (typeof done !== 'boolean' || !/^\d{1,4}$/.test(req.params.index)) {
    res.status(400).json({ error: 'done must be a boolean and index a number' });
    return;
  }
  const field = `actionItems.${Number(req.params.index)}`;
  const call = await Call.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId, [field]: { $exists: true } },
    { $set: { [`${field}.done`]: done } },
    { new: true }
  );
  if (!call) {
    res.status(404).json(NOT_FOUND);
    return;
  }
  res.json(call);
}

export async function deleteCall(req: AuthRequest, res: Response): Promise<void> {
  const call = await Call.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!call) {
    res.status(404).json(NOT_FOUND);
    return;
  }
  res.json({ message: 'Deleted' });
}
