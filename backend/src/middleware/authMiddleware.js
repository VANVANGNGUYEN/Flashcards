const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Bạn cần đăng nhập để tiếp tục." });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || "flashcard_secret_key");
    return next();
  } catch {
    return res.status(401).json({ message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." });
  }
}

module.exports = authMiddleware;
