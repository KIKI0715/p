import os from 'os';
import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { isValidObjectId } from 'mongoose';
import multer from 'multer';
import { env } from '../config/env';
import { authenticate } from '../middleware/auth';
import {
  createCall,
  deleteCall,
  getCall,
  listCalls,
  retryCall,
  updateActionItem,
} from '../controllers/calls.controller';

const router = Router();
const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 1 },
});

// Express 4 does not catch rejected handlers; without this one would crash the server.
const handle =
  (fn: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    fn(req, res).catch(next);
  };

router.use(authenticate);

router.param('id', (_req, res, next, id) => {
  if (isValidObjectId(id)) next();
  else res.status(404).json({ error: '통화를 찾을 수 없어요.' });
});

router.get('/', handle(listCalls));
router.post('/', upload.single('audio'), handle(createCall));
router.get('/:id', handle(getCall));
router.delete('/:id', handle(deleteCall));
router.post('/:id/retry', handle(retryCall));
router.patch('/:id/action-items/:index', handle(updateActionItem));

router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({
      error: tooLarge ? `파일이 너무 커요. ${env.maxUploadMb}MB까지 올릴 수 있어요.` : '잘못된 업로드 요청이에요.',
    });
    return;
  }
  console.error(err);
  res.status(500).json({ error: '서버 오류가 발생했어요.' });
});

export default router;
