import express from "express";
import { upload } from "../middleware/upload.js";
import { requireAdmin, requireLogin, requireStaff } from "../middleware/auth.js";

import {
  loginPage, registerPage, forgotPasswordPage, resetPassword,
  loginUser, registerUser, logoutUser,
} from "../controllers/authController.js";

import { dashboardPage } from "../controllers/dashboardController.js";

import {
  productList, adminProducts, monitorPage,
  createProduct, updateProduct, deleteProduct, updateStatus,
  archivedProducts, restoreProduct,
} from "../controllers/productController.js";

import { adminUsers, createUser, updateUser, deleteUser } from "../controllers/userController.js";
import { getFinding, receiveComplaintReferral } from "../controllers/integrationController.js";
import { requireResolveReferralAuth } from "../middleware/integrationAuth.js";

const router = express.Router();

router.get("/", (req, res) => res.redirect("/login"));


router.get("/login",           loginPage);
router.post("/login",          loginUser);
router.get("/register",        registerPage);
router.post("/register",       registerUser);
router.get("/forgot-password", forgotPasswordPage);
router.post("/forgot-password", resetPassword);
router.get("/logout",          logoutUser);


router.get("/dashboard", requireLogin, dashboardPage);
router.get("/products",  requireLogin, productList);
router.get("/monitor",   requireLogin, monitorPage);


router.get("/admin",                       requireAdmin, adminProducts);
router.post("/admin/products",             requireAdmin, upload.single("image"), createProduct);
router.post("/admin/products/:id/update",  requireAdmin, upload.single("image"), updateProduct);
router.post("/admin/products/:id/delete",  requireAdmin, deleteProduct);
router.get("/admin/archive",               requireAdmin, archivedProducts);
router.post("/admin/products/:id/restore", requireAdmin, restoreProduct);
router.post("/admin/products/:id/status",  requireStaff, updateStatus);


router.get("/admin/users",              requireAdmin, adminUsers);
router.post("/admin/users",             requireAdmin, createUser);
router.post("/admin/users/:id/update",  requireAdmin, updateUser);
router.post("/admin/users/:id/delete",  requireAdmin, deleteUser);

router.post("/api/integration/v1/complaint-referrals", requireResolveReferralAuth, receiveComplaintReferral);
router.get("/api/integration/v1/findings/:findingRef", requireResolveReferralAuth, getFinding);

export default router;
