import { Resend } from "resend";

export interface AlertEmailPayload {
  to: string;
  subject: string;
  html: string;
}

export async function sendResendEmail(payload: AlertEmailPayload): Promise<{ ok: boolean; error?: string; id?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY non configurée dans les variables d'environnement." };
  }

  const from = process.env.RESEND_FROM || "Double Structure <onboarding@resend.dev>";
  const resend = new Resend(apiKey);

  try {
    const res = await resend.emails.send({
      from,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
    });
    if (res.error) {
      return { ok: false, error: res.error.message };
    }
    return { ok: true, id: res.data?.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Erreur d'envoi Resend" };
  }
}

export function buildOpportunityEmailHtml(params: {
  pair: string;
  timeframe: string;
  direction: string;
  foundation: string;
  triggerCondition: string;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  rr: number;
  slPips: number;
  lotSize: number;
  riskPct: number;
  riskAmount: number;
  managementZones: string;
  newsWarning: string;
  weeklyTaken: number;
  weeklyQuota: number;
  appUrl: string;
}): string {
  const badgeColor = params.direction === "Achat" ? "#059669" : "#dc2626";
  return `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f9fafb;padding:24px;color:#111827;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <div style="padding:20px 24px;border-bottom:1px solid #e5e7eb;">
        <div style="font-size:12px;color:#6b7280;margin-bottom:4px;">Double Structure · Quota semaine ${params.weeklyTaken}/${params.weeklyQuota}</div>
        <div style="font-size:20px;font-weight:700;color:#111827;">
          ${params.pair} <span style="font-size:13px;font-weight:600;color:${badgeColor};margin-left:8px;">${params.direction} · ${params.timeframe}</span>
        </div>
        <div style="font-size:13px;color:#4b5563;margin-top:4px;">${params.foundation}</div>
      </div>

      <div style="padding:20px 24px;">
        <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:12px 14px;margin-bottom:16px;font-size:13px;line-height:1.5;color:#111827;">
          <strong>Condition de déclenchement :</strong><br />${params.triggerCondition}
        </div>

        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
          <tr>
            <td style="padding:8px 0;color:#6b7280;border-bottom:1px solid #f3f4f6;">Entrée théorique</td>
            <td style="padding:8px 0;text-align:right;font-weight:600;border-bottom:1px solid #f3f4f6;">${params.entryPrice}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#6b7280;border-bottom:1px solid #f3f4f6;">Stop Loss (${params.slPips} pips)</td>
            <td style="padding:8px 0;text-align:right;font-weight:600;color:#dc2626;border-bottom:1px solid #f3f4f6;">${params.stopLoss}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#6b7280;border-bottom:1px solid #f3f4f6;">Take Profit (Début S1)</td>
            <td style="padding:8px 0;text-align:right;font-weight:600;color:#059669;border-bottom:1px solid #f3f4f6;">${params.takeProfit}</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#6b7280;border-bottom:1px solid #f3f4f6;">Ratio Risque / Récompense</td>
            <td style="padding:8px 0;text-align:right;font-weight:700;border-bottom:1px solid #f3f4f6;">${params.rr.toFixed(2)} R</td>
          </tr>
          <tr>
            <td style="padding:8px 0;color:#6b7280;">Lot MT5 conseillé (${params.riskPct} % = ${params.riskAmount} €)</td>
            <td style="padding:8px 0;text-align:right;font-weight:700;color:#111827;">${params.lotSize} lot</td>
          </tr>
        </table>

        ${params.managementZones ? `<div style="font-size:12px;color:#4b5563;margin-bottom:8px;"><strong>Zones de management :</strong> ${params.managementZones}</div>` : ""}
        ${params.newsWarning ? `<div style="font-size:12px;color:#b45309;margin-bottom:16px;"><strong>Vigilance calendrier :</strong> ${params.newsWarning}</div>` : ""}

        <a href="${params.appUrl}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;">
          Ouvrir la fiche dans Double Structure
        </a>
      </div>
    </div>
  </div>`;
}
