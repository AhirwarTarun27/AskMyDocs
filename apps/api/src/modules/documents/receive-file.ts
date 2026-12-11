import type { RequestHandler } from 'express';
import multer from 'multer';
import type { ApiError } from '@askmydocs/shared';
import type { Config } from '../../platform/config';

/**
 * Reads the single uploaded file (form field `file`) into memory, refusing it with a
 * clear message when it is over the size limit.
 */
export function receiveFile(config: Config): RequestHandler {
  const read = multer({
    storage: multer.memoryStorage(),
    // Browsers send file names as raw UTF-8; multer's default (latin1) garbles them.
    defParamCharset: 'utf8',
    limits: { fileSize: config.MAX_FILE_MB * 1024 * 1024, files: 1 },
  }).single('file');

  return (req, res, next) => {
    read(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: `This file is over the ${config.MAX_FILE_MB} MB limit.`,
        } satisfies ApiError);
        return;
      }
      next(err);
    });
  };
}
