import { DataTypes } from "sequelize";
import { sequelize } from "./db.js";

export const QualityFinding = sequelize.define("QualityFinding", {
  findingRef: { type: DataTypes.STRING(64), allowNull: false, unique: true },
  eventId: { type: DataTypes.UUID, allowNull: false, unique: true },
  complaintRef: { type: DataTypes.UUID, allowNull: false },
  ticketNo: { type: DataTypes.STRING(64), allowNull: false },
  branchCode: { type: DataTypes.STRING(40), allowNull: false },
  sku: { type: DataTypes.STRING(64), allowNull: false },
  categoryCode: { type: DataTypes.STRING(40), allowNull: true },
  summary: { type: DataTypes.STRING(500), allowNull: false },
  occurredAt: { type: DataTypes.DATE, allowNull: false },
  status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: "OPEN" },
});

export const IntegrationEvent = sequelize.define("IntegrationEvent", {
  eventId: { type: DataTypes.UUID, allowNull: false, unique: true },
  eventType: { type: DataTypes.STRING(80), allowNull: false },
  payloadHash: { type: DataTypes.STRING(64), allowNull: false },
  responseBody: { type: DataTypes.JSON, allowNull: false },
});

export { sequelize };
