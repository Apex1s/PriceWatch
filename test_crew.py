import unittest
from crew import markers
class CrewTest(unittest.TestCase):
 def test_only_safe_markers(self):
  self.assertEqual(markers(['12:00:01 tool     | -> terminal(SECRET)', 'private reasoning', '12:00:02 result   | terminal ok PRIVATE']),[{'time':'12:00:01','kind':'tool','tool':'terminal'},{'time':'12:00:02','kind':'result','tool':'terminal'}])
