"""Offline tests. Load only the queue function, without importing MT5."""
import ast
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock


class QueueTests(unittest.TestCase):
    def setUp(self):
        source = Path(__file__).with_name("scanner.py").read_text(encoding="utf-8-sig")
        tree = ast.parse(source)
        tree.body = [n for n in tree.body if getattr(n, "name", "") == "process_mt5_order_queue"]
        self.mt = MagicMock()
        self.api = MagicMock()
        self.account = SimpleNamespace(login=1, trade_mode=0, server="MetaQuotes-Demo", currency="EUR", margin_free=5000)
        self.mt.ACCOUNT_TRADE_MODE_DEMO = 0
        self.mt.initialize.return_value = True
        self.mt.account_info.return_value = self.account
        self.mt.symbol_info.return_value = SimpleNamespace(visible=True, volume_min=0.01, volume_max=100, volume_step=0.01)
        self.mt.symbol_info_tick.return_value = SimpleNamespace(ask=1.1, bid=1.099)
        self.mt.order_calc_profit.return_value = -100
        self.mt.order_calc_margin.return_value = 100
        self.mt.order_check.return_value = SimpleNamespace(retcode=0, comment="Done")
        self.mt.order_send.return_value = SimpleNamespace(retcode=self.mt.TRADE_RETCODE_DONE, order=123)
        self.order = dict(id=1, pair="EUR/USD", direction="Achat", lot_size=0.1,
                          stop_loss=1.09, take_profit=1.125)
        self.api.get.return_value.status_code = 200
        self.api.get.return_value.json.return_value = {"orders": [self.order]}
        self.api.patch.return_value.status_code = 200
        self.api.patch.return_value.json.return_value = {"order": self.order}
        env = dict(
            mt5=self.mt, requests=self.api, SAAS_API_URL="mock", SCANNER_API_KEY="mock",
            PAIRS_28=["EUR/USD"], SYMBOL_SUFFIX="", datetime=datetime, PARIS_TZ=None,
            is_expected_demo_account=lambda account: bool(account and account.trade_mode == 0 and account.server == "MetaQuotes-Demo" and account.login == 1),
            is_valid_paris_window=lambda _now: True,
            get_worker_config=lambda force=False: {"can_take_new_trade": True, "current_risk_amount_eur": 250},
        )
        exec(compile(tree, "scanner.py", "exec"), env)
        self.process = env["process_mt5_order_queue"]

    def test_real_account(self):
        self.account.trade_mode = 2
        self.process()
        self.api.patch.assert_not_called()
        self.mt.order_send.assert_not_called()

    def test_already_claimed(self):
        self.api.patch.return_value.status_code = 409
        self.process()
        self.mt.order_send.assert_not_called()

    def test_low_ratio(self):
        self.order["take_profit"] = 1.12
        self.process()
        self.mt.order_send.assert_not_called()

    def test_demo(self):
        self.process()
        self.mt.order_send.assert_called_once()
        self.assertEqual(self.api.patch.call_args.kwargs["json"]["mt5_ticket"], 123)

    def test_wrong_server(self):
        self.account.server = "MetaQuotes-Live"
        self.process()
        self.mt.order_send.assert_not_called()

    def test_risk_cap(self):
        self.mt.order_calc_profit.return_value = -251
        self.process()
        self.mt.order_send.assert_not_called()

    def test_outside_trade_window(self):
        self.process.__globals__["is_valid_paris_window"] = lambda _now: False
        self.process()
        self.mt.order_send.assert_not_called()


if __name__ == "__main__":
    unittest.main()
