const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middlewares/auth');
const {
  getDashboard,
  getPendingVerifications,
  verifyUser,
  getAllUsers,
  banUser,
  resolveDispute,
  sendBroadcast,
  getActivity,
  getDisputes,
  getGeoAnalytics,
  getAuditLogs,
  updateContractTransport,
  getRevenueAnalytics,
  getPayouts,
  updatePayoutStatus,
  getPendingTrucks,
  approveTruck,
  getBankDetailsRequests,
  approveBankDetailsChange,
} = require('../controllers/adminController');
const { getSettings, updateSetting } = require('../controllers/settingController');
const {
  upsertScheme,
  deleteScheme,
  upsertArticle,
  deleteArticle,
} = require('../controllers/cmsController');
const {
  getAllTransports,
  getTransport,
  createTransport,
  updateTransport,
  deleteTransport,
} = require('../controllers/transportController');

router.use(protect, restrictTo('admin'));

router.get('/dashboard', getDashboard);
router.get('/activity', getActivity);
router.get('/analytics/geo', getGeoAnalytics);
router.get('/analytics/revenue', getRevenueAnalytics);
router.get('/disputes', getDisputes);
router.get('/users', getAllUsers);
router.get('/logs', getAuditLogs);
router.get('/settings', getSettings);
router.patch('/settings', updateSetting);

// CMS - Schemes
router.post('/cms/schemes', upsertScheme);
router.patch('/cms/schemes/:id', upsertScheme);
router.delete('/cms/schemes/:id', deleteScheme);

// CMS - Articles
router.post('/cms/articles', upsertArticle);
router.patch('/cms/articles/:id', upsertArticle);
router.delete('/cms/articles/:id', deleteArticle);

router.get('/verifications', getPendingVerifications);
router.patch('/users/:userId/verify', verifyUser);
router.patch('/users/:userId/ban', banUser);
router.get('/users/bank-requests', getBankDetailsRequests);
router.patch('/users/:userId/bank-requests', approveBankDetailsChange);
router.patch('/contracts/:contractId/dispute/resolve', resolveDispute);
router.post('/disputes/resolve-split', (req, res) => {
  try {
    const {
      validateDisputeResolution,
      verifyContractIntegrity,
    } = require('../services/contractIntegrityService');
    const { contract, ...splitInput } = req.body;
    const integrityValid = contract ? verifyContractIntegrity(contract) : true;
    const resolution = validateDisputeResolution(splitInput);
    return res.json({ success: true, data: { integrityValid, resolution } });
  } catch (err) {
    return res.status(err.statusCode || 400).json({ success: false, error: err.message });
  }
});
router.patch('/contracts/:contractId/transport', updateContractTransport);

// Transport Management
router.get('/transports', getAllTransports);
router.get('/transports/:id', getTransport);
router.post('/transports', createTransport);
router.patch('/transports/:id', updateTransport);
router.delete('/transports/:id', deleteTransport);

// Payout Management
router.get('/payouts', getPayouts);
router.patch('/payouts/:payoutId', updatePayoutStatus);

// Truck Management
router.get('/trucks/pending', getPendingTrucks);
router.patch('/trucks/:truckId/verify', approveTruck);

router.post('/broadcast', sendBroadcast);

module.exports = router;
