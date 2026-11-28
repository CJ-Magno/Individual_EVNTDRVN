import crypto from "node:crypto";
import { IntegrationEvent, QualityFinding, sequelize } from "../models/integrationModel.js";
import { deliverFindingLink } from "../services/resolveIntegration.js";

await sequelize.sync();

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const code = /^[A-Za-z0-9._:-]+$/;

const error = (res, status, codeValue, message) =>
  res.status(status).json({ error: codeValue, message });

const hashPayload = (payload) =>
  crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");

const validateReferral = (body) => {
  const required = ["eventId", "complaintRef", "ticketNo", "branchCode", "sku", "summary", "occurredAt"];
  if (body.schemaVersion !== 1 || required.some((field) => typeof body[field] !== "string" || !body[field].trim())) {
    return "invalid_payload";
  }
  if (!uuid.test(body.eventId) || !uuid.test(body.complaintRef)
    || !code.test(body.branchCode) || body.branchCode.length > 40
    || !code.test(body.sku) || body.sku.length > 64
    || body.ticketNo.length > 64 || body.summary.length > 500
    || Number.isNaN(Date.parse(body.occurredAt))) {
    return "invalid_payload";
  }
  if (body.categoryCode !== undefined
    && (typeof body.categoryCode !== "string" || !code.test(body.categoryCode) || body.categoryCode.length > 40)) {
    return "invalid_payload";
  }
  return null;
};

export const receiveComplaintReferral = async (req, res, next) => {
  const payload = req.body;
  const validationError = validateReferral(payload);
  if (validationError) return error(res, 422, validationError, "The referral payload is invalid.");

  const payloadHash = hashPayload(payload);
  const existing = await IntegrationEvent.findOne({ where: { eventId: payload.eventId } });
  if (existing) {
    if (existing.payloadHash !== payloadHash) {
      return error(res, 409, "duplicate_changed_payload", "This eventId was already recorded with a different payload.");
    }
    return res.status(200).json({ ...existing.responseBody, status: "duplicate", duplicate: true });
  }

  const transaction = await sequelize.transaction();
  try {
    const findingRef = `QC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const linkEventId = crypto.randomUUID();
    const linkPayload = {
      schemaVersion: 1,
      eventId: linkEventId,
      complaintRef: payload.complaintRef,
      findingRef,
      findingStatus: "OPEN",
      occurredAt: new Date().toISOString(),
    };
    const responseBody = {
      schemaVersion: 1,
      eventId: payload.eventId,
      status: "accepted",
      complaintRef: payload.complaintRef,
      findingRef,
      findingStatus: "OPEN",
      receivedAt: new Date().toISOString(),
      duplicate: false,
    };

    await QualityFinding.create({
      findingRef,
      eventId: payload.eventId,
      complaintRef: payload.complaintRef,
      ticketNo: payload.ticketNo,
      branchCode: payload.branchCode,
      sku: payload.sku,
      categoryCode: payload.categoryCode || null,
      summary: payload.summary,
      occurredAt: new Date(payload.occurredAt),
    }, { transaction });
    await IntegrationEvent.create({
      eventId: payload.eventId,
      eventType: "complaint_referral",
      payloadHash,
      responseBody,
    }, { transaction });
    await IntegrationEvent.create({
      eventId: linkEventId,
      eventType: "quality_finding_link",
      payloadHash: hashPayload(linkPayload),
      responseBody: { status: "pending" },
    }, { transaction });
    await transaction.commit();
    await deliverFindingLink({ eventId: linkEventId }, linkPayload);
    return res.status(201).json(responseBody);
  } catch (err) {
    await transaction.rollback();
    return next(err);
  }
};

export const getFinding = async (req, res) => {
  const finding = await QualityFinding.findOne({ where: { findingRef: req.params.findingRef } });
  if (!finding) return error(res, 404, "unknown_finding", "No finding exists for that findingRef.");
  res.json({
    schemaVersion: 1,
    findingRef: finding.findingRef,
    eventId: finding.eventId,
    complaintRef: finding.complaintRef,
    findingStatus: finding.status,
    receivedAt: finding.createdAt.toISOString(),
  });
};
