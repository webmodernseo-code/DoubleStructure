"""Offline tests for multi-account MT5 queue and account checks (no MT5 import required)."""
import ast
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock


def load_scanner_functions(names, env):
    source = Path(__file__).with_name("scanner.py").read_text(encoding="utf-8-sig")
    tree = ast.parse(source)
    tree.body = [n for n in tree.body if getattr(n, "name", "") in names]
    exec(compile(tree, "scanner.py", "exec"), env)
    return env


def make_mt5_mock():
    mt = MagicMock()
    mt.ACCOUNT_TRADE_MODE_DEMO = 0
    mt.ACCOUNT_TRADE_MODE_CONTEST = 1
    mt.ACCOUNT_TRADE_MODE_REAL = 2
    mt.SYMBOL_FILLING_FOK = 1
    mt.SYMBOL_FILLING_IOC = 2
    mt.ORDER_FILLING_FOK = 0
    mt.ORDER_FILLING_IOC = 1
    mt.ORDER_FILLING_RETURN = 2
    mt.ORDER_TYPE_BUY = 0
    mt.ORDER_TYPE_SELL = 1
    mt.POSITION_TYPE_BUY = 0
    mt.POSITION_TYPE_SELL = 1
    mt.DEAL_ENTRY_OUT = 1
    mt.TRADE_ACTION_DEAL = 1
    mt.TRADE_ACTION_SLTP = 6
    mt.ORDER_TIME_GTC = 0
    mt.TRADE_RETCODE_DONE = 10009
    mt.TRADE_RETCODE_DONE_PARTIAL = 10010
    mt.TRADE_RETCODE_NO_CHANGES = 10025
    mt.initialize.return_value = True
    mt.symbol_info.return_value = SimpleNamespace(
        visible=True, volume_min=0.01, volume_max=100, volume_step=0.01, filling_mode=2
    )
    mt.symbol_info_tick.return_value = SimpleNamespace(ask=1.1, bid=1.099)
    mt.order_calc_profit.return_value = -100.0
    mt.order_calc_margin.return_value = 100.0
    mt.order_check.return_value = SimpleNamespace(retcode=0, comment="Done")
    mt.order_send.return_value = SimpleNamespace(retcode=mt.TRADE_RETCODE_DONE, order=123, deal=123)
    return mt


class QueueTests(unittest.TestCase):
    def setUp(self):
        self.mt = make_mt5_mock()
        self.api = MagicMock()
        self.api.RequestException = Exception

        self.account = SimpleNamespace(
            login=1001,
            trade_mode=0,
            server="MetaQuotes-Demo",
            currency="EUR",
            balance=25000.0,
            margin_free=5000.0,
        )
        self.mt.account_info.return_value = self.account

        self.credentials_by_id = {
            10: {"id": 10, "login": "1001", "server": "MetaQuotes-Demo", "password": "secret-demo-password"},
            20: {"id": 20, "login": "2002", "server": "BrokerB-Demo", "password": "secret-second-password"},
        }
        self.order = dict(
            id=1,
            mt5_account_id=10,
            pair="EUR/USD",
            direction="Achat",
            lot_size=0.1,
            stop_loss=1.09,
            take_profit=1.125,
        )
        self.api.get.return_value.status_code = 200
        self.api.get.return_value.json.return_value = {"orders": [self.order]}
        self.api.patch.return_value.status_code = 200
        self.api.patch.return_value.json.return_value = {"order": self.order}

        self.initialize_mock = MagicMock(return_value=True)
        self.get_creds_mock = MagicMock(side_effect=lambda account_id: self.credentials_by_id[int(account_id)])

        self.env = load_scanner_functions(
            {"is_matching_mt5_account", "process_mt5_order_queue"},
            dict(
                mt5=self.mt,
                requests=self.api,
                SAAS_API_URL="https://mock.local",
                SCANNER_API_KEY="mock-key",
                MT5_ORDERS_ENABLED=True,
                PAIRS_28=["EUR/USD", "GBP/USD"],
                SYMBOL_SUFFIX="",
                datetime=datetime,
                PARIS_TZ=None,
                initialize_mt5=self.initialize_mock,
                get_mt5_account_credentials=self.get_creds_mock,
                is_valid_paris_window=lambda _now: True,
                get_worker_config=lambda force=False: {
                    "can_take_new_trade": True,
                    "current_risk_amount_eur": 250.0,
                    "current_risk_pct": 1.0,
                },
            ),
        )
        self.process = self.env["process_mt5_order_queue"]

    def test_orders_disabled(self):
        self.env["MT5_ORDERS_ENABLED"] = False
        self.process()
        self.api.get.assert_not_called()
        self.mt.order_send.assert_not_called()

    def test_executes_for_selected_account(self):
        self.process()
        self.get_creds_mock.assert_called_once_with(10)
        self.initialize_mock.assert_called_once_with(self.credentials_by_id[10])
        self.mt.order_send.assert_called_once()
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["status"], "executed")
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["mt5_ticket"], 123)
        self.mt.shutdown.assert_called_once()

    def test_wrong_login(self):
        self.account.login = 9999
        self.process()
        self.api.patch.assert_not_called()
        self.mt.order_send.assert_not_called()

    def test_wrong_server(self):
        self.account.server = "MetaQuotes-Live"
        self.process()
        self.api.patch.assert_not_called()
        self.mt.order_send.assert_not_called()

    def test_initialize_failure(self):
        self.initialize_mock.return_value = False
        self.process()
        self.api.patch.assert_not_called()
        self.mt.order_send.assert_not_called()

    def test_order_account_id_mismatch_after_claim(self):
        self.api.patch.return_value.json.return_value = {
            "order": {**self.order, "mt5_account_id": 20}
        }
        self.process()
        self.mt.order_send.assert_not_called()
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["status"], "failed")

    def test_account_changed_before_send(self):
        other_account = SimpleNamespace(
            login=2002,
            trade_mode=0,
            server="BrokerB-Demo",
            currency="EUR",
            balance=25000.0,
            margin_free=5000.0,
        )
        self.mt.account_info.side_effect = [self.account, other_account]
        self.process()
        self.mt.order_send.assert_not_called()
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["status"], "failed")

    def test_already_claimed(self):
        self.api.patch.return_value.status_code = 409
        self.process()
        self.mt.order_send.assert_not_called()

    def test_non_eur_account(self):
        self.account.currency = "USD"
        self.process()
        self.mt.order_send.assert_not_called()
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["status"], "failed")

    def test_low_ratio(self):
        self.order["take_profit"] = 1.12
        self.process()
        self.mt.order_send.assert_not_called()
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["status"], "failed")

    def test_risk_cap_config(self):
        self.mt.order_calc_profit.return_value = -251.0
        self.process()
        self.mt.order_send.assert_not_called()
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["status"], "failed")

    def test_risk_cap_balance_pct(self):
        self.account.balance = 10000.0  # 1% = 100 EUR
        self.mt.order_calc_profit.return_value = -105.0
        self.process()
        self.mt.order_send.assert_not_called()
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["status"], "failed")

    def test_outside_trade_window(self):
        self.env["is_valid_paris_window"] = lambda _now: False
        self.process()
        self.mt.order_send.assert_not_called()
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["status"], "failed")

    def test_multiple_orders_different_accounts(self):
        order_2 = dict(
            id=2,
            mt5_account_id=20,
            pair="GBP/USD",
            direction="Achat",
            lot_size=0.1,
            stop_loss=1.09,
            take_profit=1.125,
        )
        account_2 = SimpleNamespace(
            login=2002,
            trade_mode=0,
            server="BrokerB-Demo",
            currency="EUR",
            balance=30000.0,
            margin_free=8000.0,
        )
        self.api.get.return_value.json.return_value = {"orders": [self.order, order_2]}

        patch_responses = [
            SimpleNamespace(status_code=200, json=lambda: {"order": self.order}),
            SimpleNamespace(status_code=200, json=lambda: {"order": self.order}),
            SimpleNamespace(status_code=200, json=lambda: {"order": order_2}),
            SimpleNamespace(status_code=200, json=lambda: {"order": order_2}),
        ]
        self.api.patch.side_effect = patch_responses
        self.mt.account_info.side_effect = [self.account, self.account, account_2, account_2]
        self.mt.order_send.side_effect = [
            SimpleNamespace(retcode=self.mt.TRADE_RETCODE_DONE, order=111, deal=111),
            SimpleNamespace(retcode=self.mt.TRADE_RETCODE_DONE, order=222, deal=222),
        ]

        self.process()

        self.assertEqual([c.args[0] for c in self.get_creds_mock.call_args_list], [10, 20])
        self.assertEqual(self.mt.order_send.call_count, 2)
        executed_payloads = [
            c.kwargs["json"] for c in self.api.patch.call_args_list
            if c.kwargs["json"].get("status") == "executed"
        ]
        self.assertEqual(executed_payloads, [
            {"id": 1, "status": "executed", "mt5_ticket": 111},
            {"id": 2, "status": "executed", "mt5_ticket": 222},
        ])

    def test_modify_sltp_on_open_position(self):
        mod_order = dict(
            id=5,
            mt5_account_id=10,
            action_type="modify_sltp",
            target_ticket=777001,
            pair="EUR/USD",
            direction="Achat",
            lot_size=0.1,
            stop_loss=1.1005,
            take_profit=1.1300,
        )
        self.api.get.return_value.json.return_value = {"orders": [mod_order]}
        self.api.patch.return_value.json.return_value = {"order": mod_order}
        self.mt.positions_get.return_value = [SimpleNamespace(ticket=777001, symbol="EURUSD", type=0, volume=0.1)]
        self.process()
        self.mt.order_send.assert_called_once()
        sent_req = self.mt.order_send.call_args.args[0]
        self.assertEqual(sent_req["action"], self.mt.TRADE_ACTION_SLTP)
        self.assertEqual(sent_req["position"], 777001)
        self.assertEqual(sent_req["sl"], 1.1005)
        self.assertEqual(sent_req["tp"], 1.1300)
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["status"], "executed")

    def test_close_open_position_and_report_profit(self):
        close_order = dict(
            id=6,
            mt5_account_id=10,
            action_type="close",
            target_ticket=777002,
            pair="EUR/USD",
            direction="Achat",
            lot_size=0.1,
            stop_loss=1.09,
            take_profit=1.125,
        )
        self.api.get.return_value.json.return_value = {"orders": [close_order]}
        self.api.patch.return_value.json.return_value = {"order": close_order}
        self.mt.positions_get.return_value = [
            SimpleNamespace(ticket=777002, symbol="EURUSD", type=0, volume=0.1, profit=310.0, swap=-2.5)
        ]
        self.mt.history_deals_get.return_value = [
            SimpleNamespace(entry=0, profit=0.0, swap=0.0, commission=-1.0),
            SimpleNamespace(entry=1, profit=315.5, swap=-2.5, commission=-1.0),
        ]
        self.process()
        self.mt.order_send.assert_called_once()
        sent_req = self.mt.order_send.call_args.args[0]
        self.assertEqual(sent_req["action"], self.mt.TRADE_ACTION_DEAL)
        self.assertEqual(sent_req["position"], 777002)
        self.assertEqual(sent_req["type"], self.mt.ORDER_TYPE_SELL)
        payload = self.api.patch.call_args.kwargs["json"]
        self.assertEqual(payload["status"], "executed")
        self.assertEqual(payload["closed_profit_eur"], 311.0)


class AccountChecksTests(unittest.TestCase):
    def setUp(self):
        self.mt = make_mt5_mock()
        self.api = MagicMock()
        self.api.RequestException = Exception
        self.initialize_mock = MagicMock(return_value=True)
        self.pending_account = {
            "id": 10,
            "login": "1001",
            "server": "MetaQuotes-Demo",
            "password": "super-secret-password",
        }
        self.api.get.return_value.json.return_value = {"accounts": [self.pending_account]}
        self.env = load_scanner_functions(
            {"is_matching_mt5_account", "account_mode_name", "process_mt5_account_checks"},
            dict(
                mt5=self.mt,
                requests=self.api,
                SAAS_API_URL="https://mock.local",
                SCANNER_API_KEY="mock-key",
                initialize_mt5=self.initialize_mock,
            ),
        )
        self.check_accounts = self.env["process_mt5_account_checks"]

    def test_account_check_connected(self):
        self.mt.account_info.return_value = SimpleNamespace(
            login=1001, trade_mode=0, server="MetaQuotes-Demo", currency="EUR", balance=25000.0
        )
        self.check_accounts()
        payload = self.api.patch.call_args.kwargs["json"]
        self.assertEqual(payload, {
            "account_id": 10,
            "status": "connected",
            "account_mode": "demo",
            "currency": "EUR",
            "balance": 25000.0,
            "equity": 25000.0,
            "margin_free": 25000.0,
            "margin_used": 0.0,
            "floating_profit": 0.0,
        })
        self.assertNotIn("super-secret-password", str(payload))
        self.mt.shutdown.assert_called_once()

    def test_account_check_mismatch_fails_without_leaking_secret(self):
        self.mt.account_info.return_value = SimpleNamespace(
            login=9999, trade_mode=0, server="Other-Server", currency="EUR", balance=25000.0
        )
        self.check_accounts()
        payload = self.api.patch.call_args.kwargs["json"]
        self.assertEqual(payload, {"account_id": 10, "status": "failed"})
        self.assertNotIn("super-secret-password", str(payload))
        self.mt.shutdown.assert_called_once()

    def test_account_check_init_failed(self):
        self.initialize_mock.return_value = False
        self.check_accounts()
        payload = self.api.patch.call_args.kwargs["json"]
        self.assertEqual(payload, {"account_id": 10, "status": "failed"})
        self.mt.shutdown.assert_called_once()


if __name__ == "__main__":
    unittest.main()
