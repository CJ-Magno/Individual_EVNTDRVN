import { Op } from "sequelize";
import { Product } from "../models/Product.js";
import { daysUntilExpiration, getExpiryBoundaries } from "../utils/expiration.js";

export const dashboardPage = async (req, res) => {
  const { oneMonth, twoMonths } = getExpiryBoundaries();
  const expiredWhere = { [Op.lte]: oneMonth };
  const warningWhere = { [Op.gt]: oneMonth, [Op.lte]: twoMonths };
  const goodWhere = { [Op.gt]: twoMonths };

  const [total, expired, warning, good] = await Promise.all([
    Product.count({ where: { archived: false } }),
    Product.count({ where: { archived: false, expirationDate: expiredWhere } }),
    Product.count({ where: { archived: false, expirationDate: warningWhere } }),
    Product.count({ where: { archived: false, expirationDate: goodWhere } }),
  ]);

  const nearExpiry = await Product.findAll({
    where: { archived: false, expirationDate: warningWhere },
    order: [["expirationDate", "ASC"]],
    limit: 6,
  });

  const dueForRemoval = await Product.findAll({
    where: { archived: false, expirationDate: expiredWhere },
    order: [["expirationDate", "ASC"]],
    limit: 6,
  });

  res.render("dashboard", {
    title: "Dashboard",
    total, expired, warning, good,
    nearExpiry: nearExpiry.map(p => ({ ...p.toJSON(), daysLeft: daysUntilExpiration(p.expirationDate) })),
    dueForRemoval: dueForRemoval.map(p => {
      const daysLeft = daysUntilExpiration(p.expirationDate);
      return { ...p.toJSON(), daysLeft, isPastDate: daysLeft < 0, daysAgo: Math.abs(daysLeft) };
    }),
    isAdmin:   req.session.userRole === "admin",
    isStaff:   req.session.userRole === "staff",
    userName:  req.session.userName,
    userRole:  req.session.userRole,
  });
};
