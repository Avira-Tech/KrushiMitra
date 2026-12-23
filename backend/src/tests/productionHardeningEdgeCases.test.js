'use strict';
const crypto = require('crypto');
const { verifyStripeEvent } = require('../middlewares/webhookVerification');
const { verifyLogisticsHmac } = require('../middlewares/logisticsHmacGuard');
const {
  computeCanonicalContractHash,
  verifyContractIntegrity,
  assertContractUnlocked,
  validateDisputeResolution,
} = require('../services/contractIntegrityService');
const {
  haversineDistanceMeters,
  verifyDeliveryCompletionProof,
} = require('../services/deliveryProofService');
const { withDistributedLock } = require('../services/escrowLedgerService');
const { redis } = require('../config/redis');
const { encryptField, decryptField } = require('../utils/envelopeCrypto');
const {
  issueTokenFamily,
  rotateTokenInFamily,
} = require('../services/tokenFamilyService');

describe('KrushiMitra Production Hardening Edge-Case Suite', () => {
  describe('Replay Attacks & Stale Timestamps', () => {
    it('rejects stale Stripe webhook events older than 5 minutes', () => {
      const staleCreated = Math.floor(Date.now() / 1000) - 600;
      const mockStripe = {
        webhooks: {
          constructEvent: () => ({ id: 'evt_stale', type: 'payment_intent.succeeded', created: staleCreated }),
        },
      };

      expect(() =>
        verifyStripeEvent(mockStripe, Buffer.from('{}'), 'sig_123', 'whsec_123'),
      ).toThrow('Stale Stripe webhook event rejected');
    });

    it('verifies logistics HMAC callbacks and rejects stale or tampered payloads', () => {
      const secret = 'logistics_hmac_secret';
      const mw = verifyLogisticsHmac(secret);
      const body = { shipmentId: 'shp_1', status: 'picked_up' };
      const nowTs = Math.floor(Date.now() / 1000);
      const sig = crypto
        .createHmac('sha256', secret)
        .update(`${nowTs}.${JSON.stringify(body)}`)
        .digest('hex');

      const mockRes = () => ({
        statusCode: 0,
        status(code) {
          this.statusCode = code;
          return this;
        },
        json() {
          return this;
        },
      });

      const nextOk = jest.fn();
      mw(
        {
          headers: { 'x-logistics-signature': sig, 'x-logistics-timestamp': String(nowTs) },
          body,
        },
        mockRes(),
        nextOk,
      );
      expect(nextOk).toHaveBeenCalledTimes(1);

      const staleRes = mockRes();
      const nextStale = jest.fn();
      mw(
        {
          headers: {
            'x-logistics-signature': sig,
            'x-logistics-timestamp': String(nowTs - 600),
          },
          body,
        },
        staleRes,
        nextStale,
      );
      expect(staleRes.statusCode).toBe(401);
      expect(nextStale).not.toHaveBeenCalled();
    });
  });

  describe('Contract Tamper-Proofing & Dual-Admin Disputes', () => {
    it('detects tampered contract terms via canonical SHA-256 hash', () => {
      const contract = {
        cropId: 'crop1',
        farmerId: 'f1',
        buyerId: 'b1',
        quantity: 500,
        agreedPricePerKg: 40,
        logisticsFee: 1200,
      };
      contract.termsHash = computeCanonicalContractHash(contract);
      expect(verifyContractIntegrity(contract)).toBe(true);

      contract.agreedPricePerKg = 10; // tamper
      expect(verifyContractIntegrity(contract)).toBe(false);
    });

    it('blocks edits to locked contract fields post-signature', () => {
      const signedContract = {
        agreedPricePerKg: 40,
        quantity: 500,
        farmerSignedAt: new Date(),
        buyerSignedAt: new Date(),
      };
      expect(() =>
        assertContractUnlocked(signedContract, { agreedPricePerKg: 35 }),
      ).toThrow(/sealed post-signature/);
    });

    it('requires dual-admin sign-off for disputes above INR threshold', () => {
      expect(() =>
        validateDisputeResolution({
          totalEscrowPaise: 6_000_000, // ₹60,000 > ₹50,000
          farmerPayoutPaise: 3_000_000,
          buyerRefundPaise: 3_000_000,
          approvingAdminIds: ['admin_1'],
          thresholdInr: 50000,
        }),
      ).toThrow(/Dual-admin sign-off required/);

      const ok = validateDisputeResolution({
        totalEscrowPaise: 6_000_000,
        farmerPayoutPaise: 3_000_000,
        buyerRefundPaise: 3_000_000,
        approvingAdminIds: ['admin_1', 'admin_2'],
        thresholdInr: 50000,
      });
      expect(ok.approved).toBe(true);
    });
  });

  describe('Delivery Proof & Geofencing', () => {
    it('allows delivery only when OTP, geofence (<=500m), and Cloudinary proof pass', () => {
      expect(haversineDistanceMeters(23.0225, 72.5714, 23.023, 72.5718)).toBeLessThan(100);

      const ok = verifyDeliveryCompletionProof({
        expectedOtp: '4829',
        providedOtp: '4829',
        dropCoords: { lat: 23.0225, lng: 72.5714 },
        driverCoords: { lat: 23.023, lng: 72.5718 },
        proofImageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/proofs/pod.jpg',
      });
      expect(ok.verified).toBe(true);

      expect(() =>
        verifyDeliveryCompletionProof({
          expectedOtp: '4829',
          providedOtp: '4829',
          dropCoords: { lat: 23.0225, lng: 72.5714 },
          driverCoords: { lat: 23.1, lng: 72.7 }, // ~15km away
          proofImageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/proofs/pod.jpg',
        }),
      ).toThrow(/away from drop location/);
    });
  });

  describe('Concurrent Escrow Release Contention', () => {
    it('rejects concurrent release when Redis distributed lock is already held', async () => {
      const spy = jest.spyOn(redis, 'set').mockResolvedValueOnce(null);
      await expect(
        withDistributedLock('lock:escrow:c1', 15, async () => 'released'),
      ).rejects.toThrow(/already in progress/);
      spy.mockRestore();
    });
  });

  describe('Envelope Encryption & Refresh Token Family Reuse', () => {
    it('encrypts and decrypts KYC/bank fields with AES-256-GCM and rejects tampering', () => {
      const secret = 'super_secret_master_key_32_chars_min';
      const cipher = encryptField('998877665544', secret);
      expect(cipher).not.toContain('998877665544');
      expect(decryptField(cipher, secret)).toBe('998877665544');

      const tampered = cipher.slice(0, -2) + (cipher.endsWith('ff') ? '00' : 'ff');
      expect(() => decryptField(tampered, secret)).toThrow();
    });

    it('revokes entire token family on refresh token reuse', async () => {
      const store = new Map();
      const setSpy = jest.spyOn(redis, 'set').mockImplementation(async (k, v) => {
        store.set(k, v);
        return 'OK';
      });
      const getSpy = jest.spyOn(redis, 'get').mockImplementation(async (k) => store.get(k) || null);
      const delSpy = jest.spyOn(redis, 'del').mockImplementation(async (k) => {
        store.delete(k);
        return 1;
      });

      const fam = await issueTokenFamily('user_1', 'rt_1');
      await rotateTokenInFamily(fam, 'rt_1', 'rt_2');
      // Replaying old rt_1 must trigger family revocation
      await expect(rotateTokenInFamily(fam, 'rt_1', 'rt_3')).rejects.toThrow(/reuse detected/);
      expect(store.size).toBe(0);

      setSpy.mockRestore();
      getSpy.mockRestore();
      delSpy.mockRestore();
    });
  });
});
