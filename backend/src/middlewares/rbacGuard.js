'use strict';

/**
 * Enforce that the authenticated user has one of the allowed roles.
 */
const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    const userRole = req.user?.role;
    if (!userRole || !allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: insufficient role permissions',
      });
    }
    next();
  };
};

/**
 * Prevent IDOR by verifying the authenticated user owns (or participates in)
 * the requested resource, unless they are an admin.
 *
 * @param {import('mongoose').Model} Model
 * @param {string[]} ownerFields - e.g. ['farmerId', 'buyerId']
 * @param {string} paramKey - e.g. 'id'
 */
const requireOwnership = (Model, ownerFields = ['userId'], paramKey = 'id') => {
  return async (req, res, next) => {
    try {
      if (req.user?.role === 'admin') return next();

      const resourceId = req.params[paramKey];
      if (!resourceId) {
        return res.status(400).json({ success: false, error: 'Resource ID is required' });
      }

      const selectFields = ownerFields.join(' ');
      const doc = await Model.findById(resourceId).select(selectFields).lean();
      if (!doc) {
        return res.status(404).json({ success: false, error: 'Resource not found' });
      }

      const currentUserId = String(req.user._id || req.user.id);
      const isOwner = ownerFields.some((field) => {
        const val = doc[field];
        if (Array.isArray(val)) {
          return val.some((item) => String(item?._id || item) === currentUserId);
        }
        return val && String(val?._id || val) === currentUserId;
      });

      if (!isOwner) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: you do not have access to this resource',
        });
      }

      next();
    } catch (err) {
      next(err);
    }
  };
};

/**
 * Strict schema validation middleware that blocks mass-assignment
 * (unknown/unlisted fields such as role, isVerified, status, balance are rejected).
 */
const validateStrictBody = (joiSchema) => {
  return (req, res, next) => {
    const { error, value } = joiSchema.validate(req.body, {
      abortEarly: false,
      allowUnknown: false,
      stripUnknown: false,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: error.details.map((d) => d.message),
      });
    }

    req.body = value;
    next();
  };
};

module.exports = {
  requireRole,
  requireOwnership,
  validateStrictBody,
};
