// // controllers/dataController.js
// const sql = require("mssql");
// const connection = require("../connection/connection");
// const dbConfig = require("../config/dbConfig");


// const getCategoriesMaster = async (req, res) => {
//   const { company_code } = req.body;

//   try {
//     const pool = await connection.connectToDatabase();
//     const result = await pool
//       .request()
//       .input("mode", sql.NVarChar, "ICF")
//       .input("company_code", sql.NVarChar, company_code)
//       .query(`EXEC sp_Item_Category_Master @mode,'','','','   ','','','',0,0,0,0,'','','','','',@company_code,'','','',''`);
//     if (result.recordset.length > 0) {
//       res.status(200).json(result.recordset);
//     } else {
//       res.status(404).json("Data not found");
//     }
//   } catch (err) {
//     console.error("Error", err);
//     res.status(500).json({ message: err.message || 'Internal Server Error' });
//   }
// };

// const loginWithEmail = async (req, res) => {
//   const { email_id, user_password } = req.body;

//   try {
//     const pool = await connection.connectToDatabase();
//     const result = await pool
//       .request()
//       .input("mode", sql.NVarChar, "ELUC")
//       .input("user_password", sql.NVarChar, user_password)
//       .input("email_id", sql.NVarChar, email_id)
//       .query("EXEC sp_user_info_hdr_Pavun @mode,'','','','','',@user_password,'','','',@email_id,'','','','','','','','','','','','','','',''");
//     const userRow = result.recordset?.[0];
//     return res.status(200).json({
//       success: true,
//       user: userRow,
//     });

//   } catch (err) {
//     console.error("Error", err);
//     res.status(500).json({ message: err.message || 'Internal Server Error' });
//   }
// };

// module.exports = {
//   getCategoriesMaster,
//   loginWithEmail
// };

const sql = require("mssql");
const jwt = require("jsonwebtoken");
const connection = require("../connection/connection");
const { getRefreshCookieOptions } = require("../config/securityConfig");

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || "15m";
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || "7d";

const dbConfig = require("../config/dbConfig.js");

function resolveAppRole(userRow) {
  const roleStr = String(userRow.role_id ?? "").trim().toLowerCase();
  const isSuperAdmin = String(userRow.super_admin ?? "").trim().toLowerCase() === "yes";
  if (isSuperAdmin || roleStr === "ad" || roleStr === "admin" || roleStr === "1") {
    return "admin";
  }
  return "customer";
}

function issueTokens(res, payload) {
  const accessToken = jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRES_IN });
  const refreshToken = jwt.sign(payload, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES_IN });
  res.cookie("aura_refresh_token", refreshToken, getRefreshCookieOptions());
  return { accessToken, refreshToken };
}

const getCategoriesMaster = async (req, res) => {
  const { company_code } = req.body;

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "ICF")
      .input("company_code", sql.NVarChar, company_code)
      .query(`EXEC sp_Item_Category_Master @mode,'','','','   ','','','',0,0,0,0,'','','','','',@company_code,'','','',''`);

    if (result.recordset.length > 0) {
      return res.status(200).json(result.recordset);
    }
    return res.status(404).json({ message: "Data not found" });
  } catch (err) {
    console.error("getCategoriesMaster Error:", err);
    return res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const loginWithEmail = async (req, res) => {
  const { email_id, user_password } = req.body;

  if (!email_id || !user_password) {
    return res.status(400).json({
      success: false,
      message: "Email ID and password are required",
    });
  }

  try {
    const pool = await connection.connectToDatabase();
    const result = await pool
      .request()
      .input("mode", sql.NVarChar, "ELUC")
      .input("user_password", sql.NVarChar, user_password)
      .input("email_id", sql.NVarChar, email_id)
      .query("EXEC sp_user_info_hdr @mode,'','','','','',@user_password,'','','',@email_id,'','','','','','','','','','','','','','',''");

    const userRow = result.recordset?.[0];
    if (!userRow) {
      return res.status(401).json({
        success: false,
        message: "Invalid Email ID or Password",
      });
    }

    const payload = {
      user_code: String(userRow.user_code || "").trim(),
      email_id: String(userRow.email_id || email_id).trim(),
      company_code: String(userRow.company_code || "").trim(),
      role: resolveAppRole(userRow),
    };

    const { accessToken, refreshToken } = issueTokens(res, payload);

    return res.status(200).json({
      success: true,
      accessToken,
      refreshToken,
      expiresIn: 900,
      user: userRow,
    });
  } catch (err) {
    console.error("loginWithEmail Error:", err);
    const msg = err?.originalError?.info?.message || err.message || "Internal Server Error";
    const isAuthErr = /invalid|closed|inactive|required/i.test(msg);
    return res.status(isAuthErr ? 401 : 500).json({
      success: false,
      message: msg,
    });
  }
};

const refreshTokenHandler = async (req, res) => {
  const token = req.cookies?.aura_refresh_token || req.body?.refreshToken;
  if (!token) {
    return res.status(401).json({ success: false, message: "Refresh token missing" });
  }

  try {
    const decoded = jwt.verify(token, REFRESH_SECRET);
    const payload = {
      user_code: decoded.user_code,
      email_id: decoded.email_id,
      company_code: decoded.company_code,
      role: decoded.role,
    };
    const tokens = issueTokens(res, payload);
    return res.status(200).json({ success: true, ...tokens, expiresIn: 900 });
  } catch {
    res.clearCookie("aura_refresh_token", { path: "/" });
    return res.status(401).json({ success: false, message: "Invalid or expired refresh token" });
  }
};

const logoutUser = (req, res) => {
  res.clearCookie("aura_refresh_token", { path: "/" });
  return res.status(200).json({ success: true, message: "Logged out" });
};

// Code added by Dinesh Gokul on 02-12-2026
const brandsInsert = async (req, res) => {
  const { brand_id, brand_name, primary_category, origin_country, product_count, is_featured, brand_status, company_code, location_code, created_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("brand_id", sql.NVarChar, brand_id)
      .input("brand_name", sql.NVarChar, brand_name)
      .input("primary_category", sql.NVarChar, primary_category)
      .input("origin_country", sql.NVarChar, origin_country)
      .input("product_count", sql.Int, product_count)
      .input("is_featured", sql.Bit, is_featured)
      .input("brand_status", sql.NVarChar, brand_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_brands @mode, @brand_id, @brand_name, @primary_category, @origin_country, @product_count, @is_featured, @brand_status, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "brands inserted successfully" });
  } catch (err) {
    console.error("Error during brands insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const brandsUpdate = async (req, res) => {
  const { brand_id, brand_name, primary_category, origin_country, product_count, is_featured, brand_status, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("brand_id", sql.NVarChar, brand_id)
      .input("brand_name", sql.NVarChar, brand_name)
      .input("primary_category", sql.NVarChar, primary_category)
      .input("origin_country", sql.NVarChar, origin_country)
      .input("product_count", sql.Int, product_count)
      .input("is_featured", sql.Bit, is_featured)
      .input("brand_status", sql.NVarChar, brand_status)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_brands @mode, @brand_id, @brand_name, @primary_category, @origin_country, @product_count, @is_featured, @brand_status, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "brands updated successfully" });
  } catch (err) {
    console.error("Error during brands update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const brandsDelete = async (req, res) => {
  const { brand_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("brand_id", sql.NVarChar, brand_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_brands @mode, @brand_id, '', '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "brands deleted successfully" });
  } catch (err) {
    console.error("Error during brands delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const brandsLoopInsert = async (req, res) => {
  const brandsData = req.body.brandsData;
  if (!brandsData || !brandsData.length) {
    return res.status(400).json("Invalid or empty brandsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of brandsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("brand_name", sql.NVarChar, item.brand_name)
        .input("primary_category", sql.NVarChar, item.primary_category)
        .input("origin_country", sql.NVarChar, item.origin_country)
        .input("product_count", sql.Int, item.product_count)
        .input("is_featured", sql.Bit, item.is_featured)
        .input("brand_status", sql.NVarChar, item.brand_status)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_brands @mode, @brand_id, @brand_name, @primary_category, @origin_country, @product_count, @is_featured, @brand_status, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("brands data inserted successfully");
  } catch (err) {
    console.error("Error in brandsLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated brandsLoopUpdate API for sp_brands
const brandsLoopUpdate = async (req, res) => {
  const brandsData = req.body.brandsData;
  if (!brandsData || !brandsData.length) {
    return res.status(400).json("Invalid or empty brandsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of brandsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("brand_name", sql.NVarChar, item.brand_name)
        .input("primary_category", sql.NVarChar, item.primary_category)
        .input("origin_country", sql.NVarChar, item.origin_country)
        .input("product_count", sql.Int, item.product_count)
        .input("is_featured", sql.Bit, item.is_featured)
        .input("brand_status", sql.NVarChar, item.brand_status)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_brands @mode, @brand_id, @brand_name, @primary_category, @origin_country, @product_count, @is_featured, @brand_status, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("brands data updated successfully");
  } catch (err) {
    console.error("Error in brandsLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated brandsLoopDelete API for sp_brands
const brandsLoopDelete = async (req, res) => {
  const brandsData = req.body.brandsData;
  if (!brandsData || !brandsData.length) {
    return res.status(400).json("Invalid or empty brandsData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of brandsData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_brands @mode, @brand_id, '', '', '', 0, '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("brands data deleted successfully");
  } catch (err) {
    console.error("Error in brandsLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_galleryInsert = async (req, res) => {
  const { product_id, image_url, sort_order, company_code, location_code, created_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("product_id", sql.NVarChar, product_id)
      .input("image_url", sql.NVarChar, image_url)
      .input("sort_order", sql.Int, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_product_gallery @mode, 0, @product_id, @image_url, @sort_order, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "product gallery inserted successfully" });
  } catch (err) {
    console.error("Error during product gallery insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_galleryUpdate = async (req, res) => {
  const { gallery_id, product_id, image_url, sort_order, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("gallery_id", sql.Int, gallery_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("image_url", sql.NVarChar, image_url)
      .input("sort_order", sql.Int, sort_order)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_product_gallery @mode, @gallery_id, @product_id, @image_url, @sort_order, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "product gallery updated successfully" });
  } catch (err) {
    console.error("Error during product gallery update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_galleryDelete = async (req, res) => {
  const { gallery_id, product_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("gallery_id", sql.Int, gallery_id)
      .input("product_id", sql.NVarChar, product_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_product_gallery @mode, @gallery_id, @product_id, '', 0, @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "product gallery deleted successfully" });
  } catch (err) {
    console.error("Error during product gallery delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const product_galleryLoopInsert = async (req, res) => {
  const product_galleryData = req.body.product_galleryData;
  if (!product_galleryData || !product_galleryData.length) {
    return res.status(400).json("Invalid or empty product_galleryData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_galleryData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("gallery_id", sql.Int, item.gallery_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("image_url", sql.NVarChar, item.image_url)
        .input("sort_order", sql.Int, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_product_gallery @mode, @gallery_id, @product_id, @image_url, @sort_order, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("product_gallery data inserted successfully");
  } catch (err) {
    console.error("Error in product_galleryLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated product_galleryLoopUpdate API for sp_product_gallery
const product_galleryLoopUpdate = async (req, res) => {
  const product_galleryData = req.body.product_galleryData;
  if (!product_galleryData || !product_galleryData.length) {
    return res.status(400).json("Invalid or empty product_galleryData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_galleryData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("gallery_id", sql.Int, item.gallery_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("image_url", sql.NVarChar, item.image_url)
        .input("sort_order", sql.Int, item.sort_order)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_product_gallery @mode, @gallery_id, @product_id, @image_url, @sort_order, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("product_gallery data updated successfully");
  } catch (err) {
    console.error("Error in product_galleryLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated product_galleryLoopDelete API for sp_product_gallery
const product_galleryLoopDelete = async (req, res) => {
  const product_galleryData = req.body.product_galleryData;
  if (!product_galleryData || !product_galleryData.length) {
    return res.status(400).json("Invalid or empty product_galleryData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of product_galleryData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("gallery_id", sql.Int, item.gallery_id)
        .input("product_id", sql.NVarChar, item.product_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_product_gallery @mode, @gallery_id, @product_id, '', 0, @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("product_gallery data deleted successfully");
  } catch (err) {
    console.error("Error in product_galleryLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoInsert = async (req, res) => {
  const { Item_code, brand_id, subcategory_id, in_stock, stock_count, is_best_seller, is_new_arrival, is_limited_offer, free_delivery, delivery_estimate, product_description, company_code, location_code, created_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("Item_code", sql.NVarChar, Item_code)
      .input("brand_id", sql.NVarChar, brand_id)
      .input("subcategory_id", sql.Int, subcategory_id)
      .input("in_stock", sql.Bit, in_stock)
      .input("stock_count", sql.Int, stock_count)
      .input("is_best_seller", sql.Bit, is_best_seller)
      .input("is_new_arrival", sql.Bit, is_new_arrival)
      .input("is_limited_offer", sql.Bit, is_limited_offer)
      .input("free_delivery", sql.Bit, free_delivery)
      .input("delivery_estimate", sql.NVarChar, delivery_estimate)
      .input("product_description", sql.NVarChar, product_description)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer, @free_delivery, @delivery_estimate, @product_description, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "item add info inserted successfully" });
  } catch (err) {
    console.error("Error during item add info insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoUpdate = async (req, res) => {
  const { Item_code, brand_id, subcategory_id, in_stock, stock_count, is_best_seller, is_new_arrival, is_limited_offer, free_delivery, delivery_estimate, product_description, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("Item_code", sql.NVarChar, Item_code)
      .input("brand_id", sql.NVarChar, brand_id)
      .input("subcategory_id", sql.Int, subcategory_id)
      .input("in_stock", sql.Bit, in_stock)
      .input("stock_count", sql.Int, stock_count)
      .input("is_best_seller", sql.Bit, is_best_seller)
      .input("is_new_arrival", sql.Bit, is_new_arrival)
      .input("is_limited_offer", sql.Bit, is_limited_offer)
      .input("free_delivery", sql.Bit, free_delivery)
      .input("delivery_estimate", sql.NVarChar, delivery_estimate)
      .input("product_description", sql.NVarChar, product_description)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer, @free_delivery, @delivery_estimate, @product_description, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "item add info updated successfully" });
  } catch (err) {
    console.error("Error during item add info update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoDelete = async (req, res) => {
  const { Item_code, brand_id, subcategory_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("Item_code", sql.NVarChar, Item_code)
      .input("brand_id", sql.NVarChar, brand_id)
      .input("subcategory_id", sql.Int, subcategory_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, '', 0, '', '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "item add info deleted successfully" });
  } catch (err) {
    console.error("Error during item add info delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const item_add_infoLoopInsert = async (req, res) => {
  const item_add_infoData = req.body.item_add_infoData;
  if (!item_add_infoData || !item_add_infoData.length) {
    return res.status(400).json("Invalid or empty item_add_infoData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of item_add_infoData) {
      await pool.request()
        .input("mode", sql.NVarChar, "I")
        .input("Item_code", sql.NVarChar, item.Item_code)
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("subcategory_id", sql.Int, item.subcategory_id)
        .input("in_stock", sql.Bit, item.in_stock)
        .input("stock_count", sql.Int, item.stock_count)
        .input("is_best_seller", sql.Bit, item.is_best_seller)
        .input("is_new_arrival", sql.Bit, item.is_new_arrival)
        .input("is_limited_offer", sql.Bit, item.is_limited_offer)
        .input("free_delivery", sql.Bit, item.free_delivery)
        .input("delivery_estimate", sql.NVarChar, item.delivery_estimate)
        .input("product_description", sql.NVarChar, item.product_description)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("created_by", sql.NVarChar, item.created_by)
        .input("created_date", sql.DateTime, item.created_date)
        .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer, @free_delivery, @delivery_estimate, @product_description, @company_code, @location_code, @created_by, @created_date, '', ''`);
    }
    res.status(200).json("item_add_info data inserted successfully");
  } catch (err) {
    console.error("Error in item_add_infoLoopInsert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated item_add_infoLoopUpdate API for sp_item_add_info
const item_add_infoLoopUpdate = async (req, res) => {
  const item_add_infoData = req.body.item_add_infoData;
  if (!item_add_infoData || !item_add_infoData.length) {
    return res.status(400).json("Invalid or empty item_add_infoData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of item_add_infoData) {
      await pool.request()
        .input("mode", sql.NVarChar, "U")
        .input("Item_code", sql.NVarChar, item.Item_code)
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("subcategory_id", sql.Int, item.subcategory_id)
        .input("in_stock", sql.Bit, item.in_stock)
        .input("stock_count", sql.Int, item.stock_count)
        .input("is_best_seller", sql.Bit, item.is_best_seller)
        .input("is_new_arrival", sql.Bit, item.is_new_arrival)
        .input("is_limited_offer", sql.Bit, item.is_limited_offer)
        .input("free_delivery", sql.Bit, item.free_delivery)
        .input("delivery_estimate", sql.NVarChar, item.delivery_estimate)
        .input("product_description", sql.NVarChar, item.product_description)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .input("modified_by", sql.NVarChar, item.modified_by)
        .input("modified_date", sql.DateTime, item.modified_date)
        .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, @in_stock, @stock_count, @is_best_seller, @is_new_arrival, @is_limited_offer, @free_delivery, @delivery_estimate, @product_description, @company_code, @location_code, '', '', @modified_by, @modified_date`);
    }
    res.status(200).json("item_add_info data updated successfully");
  } catch (err) {
    console.error("Error in item_add_infoLoopUpdate:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

// Auto-generated item_add_infoLoopDelete API for sp_item_add_info
const item_add_infoLoopDelete = async (req, res) => {
  const item_add_infoData = req.body.item_add_infoData;
  if (!item_add_infoData || !item_add_infoData.length) {
    return res.status(400).json("Invalid or empty item_add_infoData array.");
  }

  try {
    const pool = await sql.connect(dbConfig);
    for (const item of item_add_infoData) {
      await pool.request()
        .input("mode", sql.NVarChar, "D")
        .input("Item_code", sql.NVarChar, item.Item_code)
        .input("brand_id", sql.NVarChar, item.brand_id)
        .input("subcategory_id", sql.Int, item.subcategory_id)
        .input("company_code", sql.NVarChar, item.company_code)
        .input("location_code", sql.NVarChar, item.location_code)
        .query(`EXEC sp_item_add_info @mode, @Item_code, @brand_id, @subcategory_id, '', 0, '', '', '', '', '', '', @company_code, @location_code, '', '', '', ''`);
    }
    res.status(200).json("item_add_info data deleted successfully");
  } catch (err) {
    console.error("Error in item_add_infoLoopDelete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
// Code ended by Dinesh Gokul on 02-12-2026

// Code added by Dinesh Gokul on 03-12-2026
const user_recent_searchesInsert = async (req, res) => {
  const { user_id, search_query, search_category, company_code, location_code, created_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "I")
      .input("search_id", sql.Int, 0)
      .input("user_id", sql.NVarChar, user_id)
      .input("search_query", sql.NVarChar, search_query)
      .input("search_category", sql.NVarChar, search_category || "All")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("created_by", sql.NVarChar, created_by)
      .query(`EXEC sp_user_recent_searches @mode, @search_id, @user_id, @search_query, @search_category, @company_code, @location_code, @created_by, '', '', ''`);

    res.status(200).json({ success: true, message: "user recent search inserted successfully" });
  } catch (err) {
    console.error("Error during user_recent_searches insert:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const user_recent_searchesUpdate = async (req, res) => {
  const { search_id, user_id, search_query, search_category, company_code, location_code, modified_by } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "U")
      .input("search_id", sql.Int, search_id)
      .input("user_id", sql.NVarChar, user_id)
      .input("search_query", sql.NVarChar, search_query)
      .input("search_category", sql.NVarChar, search_category || "All")
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .input("modified_by", sql.NVarChar, modified_by)
      .query(`EXEC sp_user_recent_searches @mode, @search_id, @user_id, @search_query, @search_category, @company_code, @location_code, '', '', @modified_by, ''`);

    res.status(200).json({ success: true, message: "user recent search updated successfully" });
  } catch (err) {
    console.error("Error during user_recent_searches update:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const user_recent_searchesDelete = async (req, res) => {
  const { search_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    await pool.request()
      .input("mode", sql.NVarChar, "D")
      .input("search_id", sql.Int, search_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_user_recent_searches @mode, @search_id, '', '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, message: "user recent search deleted successfully" });
  } catch (err) {
    console.error("Error during user_recent_searches delete:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};

const getUserRecentSearches = async (req, res) => {
  const { user_id, company_code, location_code } = req.body;

  try {
    const pool = await sql.connect(dbConfig);
    const result = await pool.request()
      .input("mode", sql.NVarChar, "A")
      .input("user_id", sql.NVarChar, user_id)
      .input("company_code", sql.NVarChar, company_code)
      .input("location_code", sql.NVarChar, location_code)
      .query(`EXEC sp_user_recent_searches @mode, 0, @user_id, '', '', @company_code, @location_code, '', '', '', ''`);

    res.status(200).json({ success: true, data: result.recordset || [] });
  } catch (err) {
    console.error("Error during getUserRecentSearches:", err);
    res.status(500).json({ message: err.message || "Internal Server Error" });
  }
};
// Code ended by Dinesh Gokul on 03-12-2026

module.exports = {
  getCategoriesMaster,
  loginWithEmail,
  refreshTokenHandler,
  logoutUser,
  brandsInsert, 
  brandsUpdate, 
  brandsDelete,
  brandsLoopInsert, 
  brandsLoopUpdate, 
  brandsLoopDelete,
  product_galleryInsert, 
  product_galleryUpdate, 
  product_galleryDelete,
  product_galleryLoopInsert, 
  product_galleryLoopUpdate, 
  product_galleryLoopDelete,
  item_add_infoInsert, 
  item_add_infoUpdate, 
  item_add_infoDelete,
  item_add_infoLoopInsert, 
  item_add_infoLoopUpdate, 
  item_add_infoLoopDelete,
  user_recent_searchesInsert,
  user_recent_searchesUpdate,
  user_recent_searchesDelete,
  getUserRecentSearches,
};