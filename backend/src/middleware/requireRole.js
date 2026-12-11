function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.mustChangePassword) {
      return res.status(403).json({ error: 'Change your temporary password before continuing' });
    }
    if (!req.user || (req.user.role !== role && !(role === 'admin' && req.user.role === 'owner'))) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    return next();
  };
}

module.exports = requireRole;
