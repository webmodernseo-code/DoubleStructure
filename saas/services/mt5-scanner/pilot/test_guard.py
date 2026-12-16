import unittest
from unittest.mock import patch, call

import guard


class Limits(unittest.TestCase):
    def test_deferral(self):
        for memory, load in [(1800, 0), (2100, 1.5)]:
            with patch.object(guard, "memory", return_value=memory), \
                    patch.object(guard.os, "getloadavg", return_value=(load, 0, 0)), \
                    patch.object(guard, "docker") as docker:
                with self.assertRaisesRegex(SystemExit, "Deferred"):
                    guard.main()
                docker.assert_not_called()

    def test_pressure_stops_only_pilot(self):
        with patch.object(guard, "memory", side_effect=[2100, 1800, 800]), \
                patch.object(guard.os, "getloadavg", return_value=(0, 0, 0)), \
                patch.object(guard, "docker", side_effect=["pilot-id", "true", "", ""]) as docker:
            with self.assertRaisesRegex(SystemExit, "Stopped"):
                guard.main()
            self.assertEqual(docker.call_args_list[-2:], [
                call("stop", "-t", "3", "pilot-id"), call("rm", "pilot-id")
            ])


if __name__ == "__main__":
    unittest.main()
