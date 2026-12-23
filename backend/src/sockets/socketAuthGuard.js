'use strict';
const jwt = require('jsonwebtoken');

const JWT_VERIFY_OPTIONS = {
  issuer: 'krushimitra-api',
  audience: 'krushimitra-app',
};

/**
 * Verify Socket.IO handshake token and return decoded identity.
 */
function verifySocketToken(token, secret = process.env.JWT_SECRET) {
  if (!token || !secret) {
    throw new Error('Authentication token required');
  }
  return jwt.verify(token, secret, JWT_VERIFY_OPTIONS);
}

/**
 * Verify that `userId` is a participant of `conversationId` before allowing room join/emit.
 */
async function verifyConversationMember(ConversationModel, conversationId, userId) {
  if (!conversationId || !userId) return false;
  const convo = await ConversationModel.findById(conversationId)
    .select('participants')
    .lean();
  if (!convo || !Array.isArray(convo.participants)) return false;

  const targetId = String(userId);
  return convo.participants.some((p) => String(p?._id || p) === targetId);
}

module.exports = {
  verifySocketToken,
  verifyConversationMember,
};
