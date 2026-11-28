import bcrypt from "bcrypt";
import { User, sequelize } from "../models/userModel.js";
await sequelize.sync();

export const loginPage = (req, res) => res.render("login", { title: "Sign In" });
export const registerPage = (req, res) => res.render("register", { title: "Create Account" });
export const forgotPasswordPage = (req, res) => res.render("forgotpassword", { title: "Reset Password" });

export const resetPassword = async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const password = req.body.password;
  if (!email || !password || password.length < 6) {
    req.flash("error_msg", "Enter a valid email and a password of at least 6 characters.");
    return res.redirect("/forgot-password");
  }
  const user = await User.findOne({ where: { email } });
  if (!user) {
    req.flash("error_msg", "No account was found with that email.");
    return res.redirect("/forgot-password");
  }
  user.password = await bcrypt.hash(password, 10);
  await user.save();
  req.flash("success_msg", "Your password was reset successfully. You can now sign in.");
  res.redirect("/login");
};

export const dashboardPage = (req, res) => {
  if (!req.session.userId) return res.redirect("/login");
  res.redirect("/dashboard");
};

export const loginUser = async (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const { password } = req.body;
  if (!email || !password) {
    req.flash("error_msg", "Email and password are required.");
    return res.redirect("/login");
  }
  const user = await User.findOne({ where: { email } });
  if (!user) {
    req.flash("error_msg", "User not found.");
    return res.redirect("/login");
  }
  const match = await bcrypt.compare(password, user.password);
  if (!match) {
    req.flash("error_msg", "Incorrect password.");
    return res.redirect("/login");
  }
  req.session.userId   = user.id;
  req.session.userRole = user.role;
  req.session.userName = user.name;
  res.redirect("/dashboard");
};

export const registerUser = async (req, res) => {
  const name  = req.body.name?.trim();
  const email = req.body.email?.trim().toLowerCase();
  const { password, role } = req.body;
  if (!name || !email || !password || password.length < 6) {
    req.flash("error_msg", "Name, email, and a password of at least 6 characters are required.");
    return res.redirect("/register");
  }
  const existingUser = await User.findOne({ where: { email } });
  if (existingUser) {
    req.flash("error_msg", "An account with that email already exists.");
    return res.redirect("/register");
  }
  const selectedRole = ["admin", "staff"].includes(role) ? role : "customer";
  const hashed = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, password: hashed, role: selectedRole });
  req.session.userId   = user.id;
  req.session.userRole = selectedRole;
  req.session.userName = user.name;
  res.redirect("/dashboard");
};

export const logoutUser = (req, res) => {
  req.session.destroy();
  res.redirect("/login");
};
