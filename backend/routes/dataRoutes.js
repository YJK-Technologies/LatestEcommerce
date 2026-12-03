// routes/dataRoutes.js
const express = require("express");
const rateLimit = require("express-rate-limit");
const dataController = require("../controllers/dataController");
const { verifyToken, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many login attempts. Try again later." },
});

router.post("/loginWithEmail", loginLimiter, dataController.loginWithEmail);
router.post("/refreshToken", dataController.refreshTokenHandler);
router.post("/logoutUser", dataController.logoutUser);
router.post("/getCategoriesMaster", dataController.getCategoriesMaster);
router.post("/brandsInsert", dataController.brandsInsert);
router.post("/brandsUpdate", dataController.brandsUpdate);
router.post("/brandsDelete", dataController.brandsDelete);
router.post("/brandsLoopInsert", dataController.brandsLoopInsert);
router.post("/brandsLoopUpdate", dataController.brandsLoopUpdate);
router.post("/brandsLoopDelete", dataController.brandsLoopDelete);
router.post("/product_galleryInsert", dataController.product_galleryInsert);
router.post("/product_galleryUpdate", dataController.product_galleryUpdate);
router.post("/product_galleryDelete", dataController.product_galleryDelete);
router.post("/product_galleryLoopInsert", dataController.product_galleryLoopInsert);
router.post("/product_galleryLoopUpdate", dataController.product_galleryLoopUpdate);
router.post("/product_galleryLoopDelete", dataController.product_galleryLoopDelete);
router.post("/item_add_infoInsert", dataController.item_add_infoInsert);
router.post("/item_add_infoUpdate", dataController.item_add_infoUpdate);
router.post("/item_add_infoDelete", dataController.item_add_infoDelete);
router.post("/item_add_infoLoopInsert", dataController.item_add_infoLoopInsert);
router.post("/item_add_infoLoopUpdate", dataController.item_add_infoLoopUpdate);
router.post("/item_add_infoLoopDelete", dataController.item_add_infoLoopDelete);
router.post("/getUserRecentSearches", verifyToken, dataController.getUserRecentSearches);
router.post("/user_recent_searchesInsert", verifyToken, dataController.user_recent_searchesInsert);
router.post("/user_recent_searchesUpdate", verifyToken, dataController.user_recent_searchesUpdate);
router.post("/user_recent_searchesDelete", verifyToken, dataController.user_recent_searchesDelete);

// Attach verifyToken / requireRole("admin") on future protected endpoints:
// router.post("/exampleProtected", verifyToken, requireRole("admin"), handler);

module.exports = router;