import { config } from "../config/env.js";
import { IntegrationEvent } from "../models/integrationModel.js";

export const deliverFindingLink = async (event, payload) => {
  const recordResult = (responseBody) =>
    IntegrationEvent.update({ responseBody }, { where: { eventId: event.eventId } });

  if (!config.integration.checkToResolveToken) {
    await recordResult({ status: "pending", code: "integration_not_configured" });
    return;
  }

  try {
    const response = await fetch(
      new URL("/api/integration/v1/quality-finding-links", config.integration.resolveUrl),
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.integration.checkToResolveToken}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        redirect: "error",
        signal: AbortSignal.timeout(config.integration.timeoutMs),
      },
    );
    const body = await response.json().catch(() => ({}));
    if (response.ok && ["accepted", "duplicate"].includes(body.status)) {
      await recordResult(body);
      return;
    }
    await recordResult({
      status: "pending",
      code: body.error || `http_${response.status}`,
    });
  } catch {
    await recordResult({ status: "pending", code: "delivery_unknown" });
  }
};
