function adminMiddleware(req, res, next) {
  if (req.user?.role !== "Admin") {
    return res.status(403).json({ message: "Chức năng này chỉ dành cho quản trị viên." });
  }
  return next();
}

module.exports = adminMiddleware;
