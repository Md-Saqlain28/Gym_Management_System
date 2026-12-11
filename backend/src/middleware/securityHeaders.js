function noStore(req, res, next) {
  res.set('Cache-Control', 'no-store, private');
  res.set('Pragma', 'no-cache');
  return next();
}
module.exports = { noStore };
