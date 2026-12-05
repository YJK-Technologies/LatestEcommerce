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
router.post("/product_highlightsInsert", dataController.product_highlightsInsert);
router.post("/product_highlightsUpdate", dataController.product_highlightsUpdate);
router.post("/product_highlightsDelete", dataController.product_highlightsDelete);
router.post("/product_highlightsLoopInsert", dataController.product_highlightsLoopInsert);
router.post("/product_highlightsLoopUpdate", dataController.product_highlightsLoopUpdate);
router.post("/product_highlightsLoopDelete", dataController.product_highlightsLoopDelete);
router.post("/product_specificationsInsert", dataController.product_specificationsInsert);
router.post("/product_specificationsUpdate", dataController.product_specificationsUpdate);
router.post("/product_specificationsDelete", dataController.product_specificationsDelete);
router.post("/product_specificationsLoopInsert", dataController.product_specificationsLoopInsert);
router.post("/product_specificationsLoopUpdate", dataController.product_specificationsLoopUpdate);
router.post("/product_specificationsLoopDelete", dataController.product_specificationsLoopDelete);
router.post("/product_colorsInsert", dataController.product_colorsInsert);
router.post("/product_colorsUpdate", dataController.product_colorsUpdate);
router.post("/product_colorsDelete", dataController.product_colorsDelete);
router.post("/product_colorsLoopInsert", dataController.product_colorsLoopInsert);
router.post("/product_colorsLoopUpdate", dataController.product_colorsLoopUpdate);
router.post("/product_colorsLoopDelete", dataController.product_colorsLoopDelete);
router.post("/product_variantsInsert", dataController.product_variantsInsert);
router.post("/product_variantsUpdate", dataController.product_variantsUpdate);
router.post("/product_variantsDelete", dataController.product_variantsDelete);
router.post("/product_variantsLoopInsert", dataController.product_variantsLoopInsert);
router.post("/product_variantsLoopUpdate", dataController.product_variantsLoopUpdate);
router.post("/product_variantsLoopDelete", dataController.product_variantsLoopDelete);
router.post("/cart_itemsInsert", dataController.cart_itemsInsert);
router.post("/cart_itemsUpdate", dataController.cart_itemsUpdate);
router.post("/cart_itemsDelete", dataController.cart_itemsDelete);
router.post("/cart_itemsLoopInsert", dataController.cart_itemsLoopInsert);
router.post("/cart_itemsLoopUpdate", dataController.cart_itemsLoopUpdate);
router.post("/cart_itemsLoopDelete", dataController.cart_itemsLoopDelete);
router.post("/compare_itemsInsert", dataController.compare_itemsInsert);
router.post("/compare_itemsUpdate", dataController.compare_itemsUpdate);
router.post("/compare_itemsDelete", dataController.compare_itemsDelete);
router.post("/compare_itemsLoopInsert", dataController.compare_itemsLoopInsert);
router.post("/compare_itemsLoopUpdate", dataController.compare_itemsLoopUpdate);
router.post("/compare_itemsLoopDelete", dataController.compare_itemsLoopDelete);
router.post("/getUserRecentSearches", verifyToken, dataController.getUserRecentSearches);
router.post("/user_recent_searchesInsert", verifyToken, dataController.user_recent_searchesInsert);
router.post("/user_recent_searchesUpdate", verifyToken, dataController.user_recent_searchesUpdate);
router.post("/user_recent_searchesDelete", verifyToken, dataController.user_recent_searchesDelete);
router.post("/subcategoriesInsert", dataController.subcategoriesInsert);
router.post("/subcategoriesUpdate", dataController.subcategoriesUpdate);
router.post("/subcategoriesDelete", dataController.subcategoriesDelete);
router.post("/subcategoriesLoopInsert", dataController.subcategoriesLoopInsert);
router.post("/subcategoriesLoopUpdate", dataController.subcategoriesLoopUpdate);
router.post("/subcategoriesLoopDelete", dataController.subcategoriesLoopDelete);
router.post("/categoryGetAll", dataController.categoryGetAll);
router.post("/categoryInsert", verifyToken, dataController.categoryInsert);
router.post("/categoryUpdate", verifyToken, dataController.categoryUpdate);
router.post("/categoryDelete", verifyToken, dataController.categoryDelete);
router.post("/userRegister", dataController.userRegister);
router.post("/getCountry", dataController.getCountry);
router.post("/searchBrands", dataController.searchBrands);
router.post("/categorySearch", dataController.categorySearch);
router.post("/getCategoriesCodeName", dataController.getCategoriesCodeName);
router.post("/getStatus", dataController.getStatus);
router.post("/getuom", dataController.getuom);
router.post("/getourbrand", dataController.getourbrand);
router.post("/getItemGroupCode", dataController.getItemGroupCode);
router.post("/searchSubcategories", dataController.searchSubcategories);
router.post("/getSubCategoriesCodeName", dataController.getSubCategoriesCodeName);
router.post("/getBrandName", dataController.getBrandName);
router.post("/gettaxitemsales", dataController.gettaxitemsales);
router.post("/getotherpurtax", dataController.getotherpurtax);
router.post("/getothersalestax", dataController.getothersalestax);
router.post("/gettaxitempur", dataController.gettaxitempur);
router.post("/productInsert", verifyToken, dataController.productInsert);
router.post("/productUpdate", verifyToken, dataController.productUpdate);
router.post("/productDelete", verifyToken, dataController.productDelete);
router.post("/productGetAll", dataController.productGetAll);
router.post("/productSearch", dataController.productSearch);
router.post("/searchProductGallery", dataController.searchProductGallery);
router.post("/searchProductSpecifications", dataController.searchProductSpecifications);
router.post("/getItemCode", dataController.getItemCode);
router.post("/searchProductHighlights", dataController.searchProductHighlights);
router.post("/searchProductVariants", dataController.searchProductVariants);
router.post("/getMeasurementType", dataController.getMeasurementType);
router.post("/searchProductColors", dataController.searchProductColors);
router.post("/cartGetAll", verifyToken, dataController.cartGetAll);
router.post("/cartInsert", verifyToken, dataController.cartInsert);
router.post("/cartUpdate", verifyToken, dataController.cartUpdate);
router.post("/cartDelete", verifyToken, dataController.cartDelete);
router.post("/productStorefrontGetAll", dataController.productStorefrontGetAll);

// Attach verifyToken / requireRole("admin") on future protected endpoints:
// router.post("/exampleProtected", verifyToken, requireRole("admin"), handler);

module.exports = router;