import { NextRequest, NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { sendResendEmail } from "@/lib/email";
import { computeRiskSummary, estimateLotSize, type AccountSettings, type TradeRow } from "@/lib/risk";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function isAuthorizedScanner(req: NextRequest): boolean {
  const key = req.headers.get("x-scanner-key");
  return Boolean(key && process.env.SCANNER_API_KEY && key === process.env.SCANNER_API_KEY);
}

const VALID_CONDITIONS = new Set(["above", "below", "zone", "breakeven", "sl_watch", "tp_watch"]);

function conditionLabel(cond: string, price: number, priceHigh?: number | null): string {
  switch (cond) {
    case "above":
      return `Prix ≥ ${price}`;
    case "below":
      return `Prix ≤ ${price}`;
    case "zone":
      return `Zone touchée (${price} – ${priceHigh ?? price})`;
    case "breakeven":
      return `Break-Even atteint (${price})`;
    case "sl_watch":
      return `Approche / Contact SL (${price})`;
    case "tp_watch":
      return `Approche / Contact TP (${price})`;
    default:
      return `Prix cible ${price}`;
  }
}

export async function GET(req: NextRequest) {
  try {
    const sql = getSql();
    const status = req.nextUrl.searchParams.get("status");
    const rows =
      status && ["active", "triggered", "paused"].includes(status)
        ? await sql`SELECT * FROM price_alerts WHERE status = ${status} ORDER BY created_at DESC LIMIT 100`
        : await sql`SELECT * FROM price_alerts ORDER BY CASE status WHEN 'active' THEN 1 WHEN 'triggered' THEN 2 ELSE 3 END, created_at DESC LIMIT 100`;

    return NextResponse.json({ alerts: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erreur de lecture des alertes" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const pair = typeof body.pair === "string" ? body.pair.trim().toUpperCase() : "";
    const timeframe = typeof body.timeframe === "string" ? body.timeframe.trim().toUpperCase() : "H1";
    const conditionType = typeof body.condition_type === "string" && VALID_CONDITIONS.has(body.condition_type)
      ? body.condition_type
      : "above";
    const targetPrice = Number(body.target_price);
    const targetPriceHigh =
      body.target_price_high !== undefined && body.target_price_high !== null && body.target_price_high !== ""
        ? Number(body.target_price_high)
        : null;
    const alertCategory =
      typeof body.alert_category === "string" && body.alert_category.trim()
        ? body.alert_category.trim().slice(0, 32)
        : "Entrée / Cassure";
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 500) : "";
    const opportunityId = Number.isSafeInteger(Number(body.opportunity_id)) && Number(body.opportunity_id) > 0
      ? Number(body.opportunity_id)
      : null;
    const tradeId = Number.isSafeInteger(Number(body.trade_id)) && Number(body.trade_id) > 0
      ? Number(body.trade_id)
      : null;

    // Optional armed auto-execution on MT5 DEMO account only: 'notify' | 'open_trade' | 'modify_sltp'
    const rawAction = typeof body.auto_action === "string" ? body.auto_action : body.auto_execute ? "open_trade" : "notify";
    const autoAction: "notify" | "open_trade" | "modify_sltp" =
      rawAction === "open_trade" || rawAction === "modify_sltp" ? rawAction : "notify";
    const autoExecute = autoAction !== "notify";
    const waitCandleClose = autoAction === "open_trade" ? body.wait_candle_close !== false : false;
    const direction = body.direction === "Achat" || body.direction === "Vente" ? body.direction : null;
    const stopLoss = body.stop_loss !== undefined && body.stop_loss !== null && body.stop_loss !== ""
      ? Number(body.stop_loss)
      : null;
    const takeProfit = body.take_profit !== undefined && body.take_profit !== null && body.take_profit !== ""
      ? Number(body.take_profit)
      : null;
    const mt5AccountId = Number.isSafeInteger(Number(body.mt5_account_id)) && Number(body.mt5_account_id) > 0
      ? Number(body.mt5_account_id)
      : null;

    if (!pair || !Number.isFinite(targetPrice) || targetPrice <= 0) {
      return NextResponse.json({ error: "Paire et prix cible valides requis." }, { status: 400 });
    }

    const sql = getSql();

    if (autoAction === "open_trade") {
      if (opportunityId) {
        const [linkedOpp] = await sql`SELECT id, phase FROM opportunities WHERE id = ${opportunityId}`;
        if (linkedOpp && (linkedOpp.phase === "Construction" || linkedOpp.phase === "En consultation")) {
          return NextResponse.json(
            {
              error:
                "Sécurité Double Structure : impossible d'armer l'ouverture auto sur un setup En construction. Passe-le d'abord en Surveillance dans le Pipeline (ou laisse Notification seule).",
            },
            { status: 400 }
          );
        }
      }
      if (!direction || !stopLoss || !takeProfit || !Number.isFinite(stopLoss) || !Number.isFinite(takeProfit)) {
        return NextResponse.json(
          { error: "Pour armer l'ouverture auto MT5, renseigne Sens (Achat/Vente), SL et TP." },
          { status: 400 }
        );
      }
      if (!mt5AccountId) {
        return NextResponse.json({ error: "Sélectionne un compte MT5 DÉMO cible." }, { status: 400 });
      }
      const [acc] = await sql`SELECT id, account_mode FROM mt5_accounts WHERE id = ${mt5AccountId}`;
      if (!acc) {
        return NextResponse.json({ error: "Compte MT5 introuvable." }, { status: 404 });
      }
      if (acc.account_mode !== "demo") {
        return NextResponse.json(
          { error: "Sécurité Double Structure : l'exécution automatique armée est strictement réservée aux comptes DÉMO." },
          { status: 403 }
        );
      }
      const riskDist = direction === "Achat" ? targetPrice - stopLoss : stopLoss - targetPrice;
      const rewardDist = direction === "Achat" ? takeProfit - targetPrice : targetPrice - takeProfit;
      if (riskDist <= 0 || rewardDist <= 0) {
        return NextResponse.json({ error: "Cohérence SL/TP invalide pour ce sens de trade." }, { status: 400 });
      }
      const rr = rewardDist / riskDist;
      if (rr < 2.5) {
        return NextResponse.json(
          { error: `Ratio R:R insuffisant (${rr.toFixed(2)} < 2,5 obligatoire) — exécution auto refusée.` },
          { status: 400 }
        );
      }
    }

    if (autoAction === "modify_sltp") {
      if (!tradeId) {
        return NextResponse.json({ error: "Sélectionne le trade ouvert à gérer automatiquement." }, { status: 400 });
      }
      if ((stopLoss === null || !Number.isFinite(stopLoss)) && (takeProfit === null || !Number.isFinite(takeProfit))) {
        return NextResponse.json({ error: "Renseigne au moins un nouveau SL (ex. Break-Even) ou un nouveau TP." }, { status: 400 });
      }
      const [tr] = await sql`SELECT id, status, mt5_ticket, mt5_account_id FROM trades WHERE id = ${tradeId}`;
      if (!tr || tr.status !== "En cours") {
        return NextResponse.json({ error: "Le trade sélectionné n'est pas en cours." }, { status: 400 });
      }
      if (!tr.mt5_ticket || !tr.mt5_account_id) {
        return NextResponse.json({ error: "Ce trade n'est pas encore lié à un ticket MT5 actif." }, { status: 400 });
      }
      const [acc] = await sql`SELECT id, account_mode FROM mt5_accounts WHERE id = ${Number(tr.mt5_account_id)}`;
      if (acc?.account_mode !== "demo") {
        return NextResponse.json(
          { error: "Sécurité Double Structure : la gestion SL/TP automatique est réservée aux comptes DÉMO." },
          { status: 403 }
        );
      }
    }

    let linkedOpportunityId = opportunityId;
    if (autoAction === "open_trade" && !linkedOpportunityId && direction && stopLoss && takeProfit) {
      const riskDist = direction === "Achat" ? targetPrice - stopLoss : stopLoss - targetPrice;
      const rewardDist = direction === "Achat" ? takeProfit - targetPrice : targetPrice - takeProfit;
      const estRr = riskDist > 0 && rewardDist > 0 ? Number((rewardDist / riskDist).toFixed(2)) : 2.5;
      const condSummary = conditionLabel(conditionType, targetPrice, targetPriceHigh);
      const [createdOpp] = await sql`
        INSERT INTO opportunities (
          pair, phase, direction, timeframe, foundation, structure_1, structure_2, s2_type,
          psych_zone, trigger_condition, entry_price, stop_loss, take_profit, estimated_rr,
          ema_note, management_zones, swap_status, news_warning, comment, tv_chart_url
        ) VALUES (
          ${pair}, 'Surveillance', ${direction}, ${timeframe}, 'Structure détachée',
          'Alerte armée manuellement', 'Setup en surveillance (alerte auto MT5 DÉMO)', 'Consolidation',
          ${`Seuil ${targetPrice}`},
          ${`Alerte auto MT5 DÉMO : ${condSummary}${waitCandleClose ? " (clôture bougie anti-doji)" : ""}`},
          ${targetPrice}, ${stopLoss}, ${takeProfit}, ${estRr},
          'Vérifié avant armement', '', 'Neutre', '',
          ${note || "Créé automatiquement depuis l'onglet Alertes."}, ''
        )
        RETURNING id
      `;
      if (createdOpp?.id) linkedOpportunityId = Number(createdOpp.id);
    }

    const [created] = await sql`
      INSERT INTO price_alerts (
        pair, timeframe, condition_type, target_price, target_price_high,
        alert_category, note, opportunity_id, trade_id, status,
        auto_execute, auto_action, wait_candle_close, direction, stop_loss, take_profit, mt5_account_id
      ) VALUES (
        ${pair}, ${timeframe}, ${conditionType}, ${targetPrice}, ${targetPriceHigh},
        ${alertCategory}, ${note}, ${linkedOpportunityId}, ${tradeId}, 'active',
        ${autoExecute}, ${autoAction}, ${waitCandleClose}, ${direction}, ${stopLoss}, ${takeProfit}, ${mt5AccountId}
      )
      RETURNING *
    `;

    return NextResponse.json({ alert: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Impossible de créer l'alerte" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ error: "ID d'alerte invalide." }, { status: 400 });
    }

    const sql = getSql();
    const fromScanner = isAuthorizedScanner(req);
    const nextStatus = typeof body.status === "string" ? body.status : null;

    if (nextStatus === "triggered" && fromScanner) {
      const triggeredPrice = Number(body.triggered_price);
      const [updated] = await sql`
        UPDATE price_alerts
        SET status = 'triggered',
            triggered_price = ${Number.isFinite(triggeredPrice) ? triggeredPrice : null},
            triggered_at = NOW(),
            updated_at = NOW()
        WHERE id = ${id} AND status = 'active'
        RETURNING *
      `;
      if (!updated) {
        return NextResponse.json({ ok: true, skipped: true });
      }

      // If alert is armed for DEMO auto-execution (open_trade OR modify_sltp), verify guardrails and enqueue MT5 action
      let autoExecSummary = "";
      const effAction = String(updated.auto_action || (updated.auto_execute ? "open_trade" : "notify"));

      if (
        effAction === "open_trade" &&
        updated.mt5_account_id &&
        (updated.direction === "Achat" || updated.direction === "Vente") &&
        updated.stop_loss &&
        updated.take_profit
      ) {
        const [settingsRows, allTrades, accRows] = await Promise.all([
          sql`SELECT * FROM account_settings WHERE id = 1`,
          sql`SELECT * FROM trades`,
          sql`SELECT id, label, account_mode FROM mt5_accounts WHERE id = ${Number(updated.mt5_account_id)}`,
        ]);
        const settingsRow = settingsRows[0] as AccountSettings | undefined;
        const acc = accRows[0];
        const entryExec = Number.isFinite(triggeredPrice) && triggeredPrice > 0 ? triggeredPrice : Number(updated.target_price);
        const slNum = Number(updated.stop_loss);
        const tpNum = Number(updated.take_profit);
        const riskDist = updated.direction === "Achat" ? entryExec - slNum : slNum - entryExec;
        const rewardDist = updated.direction === "Achat" ? tpNum - entryExec : entryExec - tpNum;
        const liveRR = riskDist > 0 && rewardDist > 0 ? rewardDist / riskDist : 0;

        const oppIdCheck = updated.opportunity_id ? Number(updated.opportunity_id) : null;
        let oppStillConstruction = false;
        if (oppIdCheck) {
          const [linkedOpp] = await sql`SELECT phase FROM opportunities WHERE id = ${oppIdCheck}`;
          if (linkedOpp && (linkedOpp.phase === "Construction" || linkedOpp.phase === "En consultation")) {
            oppStillConstruction = true;
          }
        }

        if (oppStillConstruction) {
          autoExecSummary = "Exécution auto ignorée (l'opportunité est en phase Construction — notification seule envoyée).";
        } else if (settingsRow && acc?.account_mode === "demo" && liveRR >= 2.5) {
          const riskSummary = computeRiskSummary(settingsRow, allTrades as TradeRow[]);
          if (riskSummary.canTakeNewTrade) {
            const { lotSize } = estimateLotSize(String(updated.pair), entryExec, slNum, riskSummary.currentRiskAmount);
            const oppIdNum = updated.opportunity_id ? Number(updated.opportunity_id) : null;
            const [createdTrade] = await sql`
              INSERT INTO trades (
                opportunity_id, title, pair, timeframe, direction, structure_2, foundation, entry_type,
                status, entry_price, stop_loss, take_profit, lot_size, risk_pct, risk_amount,
                mt5_account_id, notes_entry
              ) VALUES (
                ${oppIdNum},
                ${`${String(updated.pair)} · ${String(updated.direction)} (Alerte auto)`},
                ${String(updated.pair)}, ${String(updated.timeframe)}, ${String(updated.direction)},
                'Consolidation', 'Structure détachée', 'Cassure directe',
                'En cours', ${entryExec}, ${slNum}, ${tpNum}, ${lotSize},
                ${riskSummary.currentRiskPct}, ${riskSummary.currentRiskAmount},
                ${Number(updated.mt5_account_id)},
                ${`Exécution automatique armée sur alerte #${updated.id}. ${String(updated.note || "")}`.trim()}
              )
              RETURNING id
            `;

            if (oppIdNum) {
              await sql`UPDATE opportunities SET phase = 'En cours', updated_at = NOW() WHERE id = ${oppIdNum}`;
            }

            await sql`
              INSERT INTO mt5_order_queue (
                trade_id, pair, direction, lot_size, stop_loss, take_profit,
                risk_cap_eur, status, mt5_account_id, action_type
              ) VALUES (
                ${Number(createdTrade.id)}, ${String(updated.pair)}, ${String(updated.direction)},
                ${lotSize}, ${slNum}, ${tpNum}, ${riskSummary.currentRiskAmount},
                'pending', ${Number(updated.mt5_account_id)}, 'open'
              )
            `;
            autoExecSummary = `Ordre MT5 DÉMO (${acc.label}) mis en file : ${updated.direction} ${lotSize} lot(s) · SL ${slNum} · TP ${tpNum} · Fiche Journal #${createdTrade.id} créée.`;
          } else {
            autoExecSummary = `Exécution auto bloquée par garde-fou risque : ${riskSummary.blockReason || "quota / plafond atteint"}.`;
          }
        } else {
          autoExecSummary = `Exécution auto refusée (compte non-démo ou R:R live ${liveRR.toFixed(2)} < 2,5).`;
        }
      } else if (effAction === "modify_sltp" && updated.trade_id) {
        const [tr] = await sql`
          SELECT id, pair, direction, status, stop_loss, take_profit, mt5_ticket, mt5_account_id
          FROM trades WHERE id = ${Number(updated.trade_id)}
        `;
        if (tr && tr.status === "En cours" && tr.mt5_ticket && tr.mt5_account_id) {
          const [acc] = await sql`SELECT id, label, account_mode FROM mt5_accounts WHERE id = ${Number(tr.mt5_account_id)}`;
          if (acc?.account_mode === "demo") {
            const nextSl = updated.stop_loss != null ? Number(updated.stop_loss) : Number(tr.stop_loss);
            const nextTp = updated.take_profit != null ? Number(updated.take_profit) : Number(tr.take_profit);
            await sql`
              UPDATE trades SET stop_loss = ${nextSl}, take_profit = ${nextTp}, updated_at = NOW()
              WHERE id = ${Number(tr.id)}
            `;
            await sql`
              INSERT INTO mt5_order_queue (
                trade_id, pair, direction, lot_size, stop_loss, take_profit,
                risk_cap_eur, status, mt5_account_id, action_type, target_ticket
              ) VALUES (
                ${Number(tr.id)}, ${String(tr.pair)}, ${String(tr.direction)},
                0, ${nextSl}, ${nextTp}, 0,
                'pending', ${Number(tr.mt5_account_id)}, 'modify_sltp', ${Number(tr.mt5_ticket)}
              )
            `;
            autoExecSummary = `Déplacement auto SL/TP mis en file sur MT5 DÉMO (${acc.label}, ticket #${tr.mt5_ticket}) : SL → ${nextSl} · TP → ${nextTp}.`;
          } else {
            autoExecSummary = "Modification SL/TP auto refusée (compte non-démo).";
          }
        } else {
          autoExecSummary = "Modification SL/TP auto ignorée (trade déjà clôturé ou non lié à MT5).";
        }
      }

      // Send email + record notification in alert_logs
      const [settings] = await sql`SELECT alert_email, email_alerts_enabled FROM account_settings WHERE id = 1`;
      const condText = conditionLabel(
        String(updated.condition_type),
        Number(updated.target_price),
        updated.target_price_high != null ? Number(updated.target_price_high) : null
      );
      const subject = `[ALERTE PRIX · ${updated.pair}] ${condText} (Prix live : ${triggeredPrice})${autoExecSummary ? " · AUTO MT5" : ""}`;
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://doublestructure.webmodernseo.co";

      if (settings?.email_alerts_enabled && settings?.alert_email) {
        const html = `
          <div style="font-family:Poppins,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#ffffff;border:1px solid #e2e6ec;border-radius:14px;">
            <p style="font-size:12px;color:#2b6b61;font-weight:600;margin:0 0 6px;">DOUBLE STRUCTURE · ALERTE DE PRIX H24</p>
            <h2 style="font-size:18px;color:#111315;margin:0 0 12px;">${updated.pair} (${updated.timeframe}) — Condition atteinte</h2>
            <p style="font-size:14px;color:#374151;margin:0 0 8px;"><strong>Condition :</strong> ${condText}</p>
            <p style="font-size:14px;color:#374151;margin:0 0 8px;"><strong>Prix MT5 détecté :</strong> ${triggeredPrice}</p>
            <p style="font-size:14px;color:#374151;margin:0 0 8px;"><strong>Catégorie :</strong> ${updated.alert_category}</p>
            ${autoExecSummary ? `<p style="font-size:13.5px;color:#16423c;background:#edf5f4;border:1px solid #c5e2dc;padding:10px 12px;border-radius:8px;margin:12px 0;"><strong>Exécution MT5 :</strong> ${autoExecSummary}</p>` : ""}
            ${updated.note ? `<p style="font-size:13.5px;color:#4b5563;background:#f5f6f8;padding:10px 12px;border-radius:8px;margin:12px 0;"><strong>Note :</strong> ${updated.note}</p>` : ""}
            <a href="${appUrl}" style="display:inline-block;margin-top:12px;padding:10px 18px;background:#16423c;color:#ffffff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">Ouvrir le Dashboard</a>
          </div>
        `;
        const emailRes = await sendResendEmail({ to: String(settings.alert_email), subject, html });
        await sql`
          INSERT INTO alert_logs (alert_type, pair, recipient, subject, status, error_message)
          VALUES ('price_alert', ${updated.pair}, ${String(settings.alert_email)}, ${subject}, ${emailRes.ok ? "sent" : "error"}, ${emailRes.error ?? null})
        `;
      } else {
        await sql`
          INSERT INTO alert_logs (alert_type, pair, recipient, subject, status)
          VALUES ('price_alert', ${updated.pair}, 'dashboard', ${subject}, 'sent')
        `;
      }

      return NextResponse.json({ ok: true, alert: updated });
    }

    if (nextStatus === "active") {
      const [updated] = await sql`
        UPDATE price_alerts
        SET status = 'active',
            triggered_price = NULL,
            triggered_at = NULL,
            updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `;
      return NextResponse.json({ alert: updated });
    }

    if (nextStatus === "paused") {
      const [updated] = await sql`
        UPDATE price_alerts
        SET status = 'paused',
            updated_at = NOW()
        WHERE id = ${id}
        RETURNING *
      `;
      return NextResponse.json({ alert: updated });
    }

    return NextResponse.json({ error: "Action non supportée." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Mise à jour impossible" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isSafeInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID invalide." }, { status: 400 });
  }
  try {
    const sql = getSql();
    await sql`DELETE FROM price_alerts WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Suppression impossible" },
      { status: 500 }
    );
  }
}
