'use strict';
const { Queue, Worker } = require('bullmq');
const Crop = require('../models/Crop');
const AuditLog = require('../models/AuditLog');
const logger = require('../utils/logger');

const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
};

// Queue for buffering non-critical DB writes
const dbWriteBufferQueue = new Queue('db-write-buffer', {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  },
});

/**
 * Fast Non-Blocking Async View Logger
 */
async function bufferCropView(cropId, userId) {
  await dbWriteBufferQueue.add('log-crop-view', {
    cropId,
    userId,
    timestamp: new Date(),
  });
}

/**
 * Fast Non-Blocking Async Audit Logger
 */
async function bufferAuditLog(data) {
  await dbWriteBufferQueue.add('log-audit-event', data);
}

// Background Batch Worker
const dbWriteWorker = new Worker(
  'db-write-buffer',
  async (job) => {
    try {
      if (job.name === 'log-crop-view') {
        const { cropId } = job.data;
        await Crop.updateOne({ _id: cropId }, { $inc: { viewCount: 1 } });
      } else if (job.name === 'log-audit-event') {
        await AuditLog.create(job.data);
      }
    } catch (error) {
      logger.error(`Failed async DB write worker job ${job.id}: ${error.message}`);
      throw error;
    }
  },
  {
    connection,
    concurrency: 20, // High throughput async DB writes
  }
);

dbWriteWorker.on('completed', (job) => {
  logger.debug(`Async DB Write completed for job: ${job.id}`);
});

module.exports = {
  bufferCropView,
  bufferAuditLog,
  dbWriteBufferQueue,
};
