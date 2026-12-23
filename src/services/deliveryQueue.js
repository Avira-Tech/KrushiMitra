'use strict';
const { Queue } = require('bullmq');
const { REDIS_URL, isRedisEnabled } = require('../config/redis');
const logger = require('../utils/logger');

let deliveryQueue;

if (isRedisEnabled) {
  deliveryQueue = new Queue('delivery-scheduling', {
    connection: {
      url: REDIS_URL,
    },
    defaultJobOptions: {
      attempts: 5,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
      removeOnComplete: true,
      removeOnFail: false,
    },
  });

  deliveryQueue.on('error', (err) => {
    logger.warn('⚠️ Delivery Queue Error:', err.message);
  });
} else {
  deliveryQueue = {
    async add(name, data) {
      logger.info(`[DeliveryQueue] Skipped async queue (${name}) — Redis not configured`, {
        contractId: data?.contractId,
      });
      return null;
    },
  };
}

module.exports = { deliveryQueue };
