import { Schema, model, Document, Types } from 'mongoose';

export type CallStatus = 'transcribing' | 'summarizing' | 'done' | 'failed';
export type ActionOwner = 'me' | 'other' | 'unknown';

export interface ActionItem {
  task: string;
  owner: ActionOwner;
  dueDate: string | null; // YYYY-MM-DD
  done: boolean;
}

export interface Appointment {
  what: string;
  date: string | null; // YYYY-MM-DD
  time: string | null; // HH:mm
  quote: string; // what was actually said, so the resolved date can be checked
}

export interface ICall extends Document {
  userId: Types.ObjectId;
  title: string;
  callDate: string; // the caller's local calendar date, YYYY-MM-DD
  status: CallStatus;
  error?: string;
  durationSec?: number;
  transcript: string;
  summary: string;
  keyPoints: string[];
  decisions: string[];
  actionItems: ActionItem[];
  appointments: Appointment[];
  createdAt: Date;
  updatedAt: Date;
}

const callSchema = new Schema<ICall>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: '', trim: true },
    callDate: { type: String, required: true },
    status: {
      type: String,
      enum: ['transcribing', 'summarizing', 'done', 'failed'],
      default: 'transcribing',
    },
    error: { type: String },
    durationSec: { type: Number },
    transcript: { type: String, default: '' },
    summary: { type: String, default: '' },
    keyPoints: [{ type: String }],
    decisions: [{ type: String }],
    actionItems: [
      {
        _id: false,
        task: { type: String, required: true },
        owner: { type: String, enum: ['me', 'other', 'unknown'], default: 'unknown' },
        dueDate: { type: String, default: null },
        done: { type: Boolean, default: false },
      },
    ],
    appointments: [
      {
        _id: false,
        what: { type: String, required: true },
        date: { type: String, default: null },
        time: { type: String, default: null },
        quote: { type: String, default: '' },
      },
    ],
  },
  { timestamps: true }
);

export const Call = model<ICall>('Call', callSchema);
