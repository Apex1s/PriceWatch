import unittest
from descriptors import describe, FIELDS


def d(sid, name, basis):
    return describe({'id': sid, 'name': name, 'basis': basis})


class DescriptorTest(unittest.TestCase):
    def test_every_field_present_and_unstated_is_none(self):
        x = d('WB.cocoa', 'World Bank: Cocoa', 'Cocoa (ICCO), International Cocoa Organization daily price')
        self.assertEqual(set(x), set(FIELDS))
        self.assertEqual((x['commodity'], x['location'], x['incoterm'], x['market_side'], x['approach']),
                         ('cocoa', None, None, None, 'published price'))

    def test_same_commodity_across_publishers(self):
        wb = d('WB.dap', 'World Bank: DAP', 'DAP (diammonium phosphate), spot, f.o.b. US Gulf')
        argus = d('LIC.argus-dap-morocco-fob', 'Argus: DAP fob Morocco', 'DAP, fob Morocco. Midpoint of low and high.')
        self.assertEqual((wb['commodity'], argus['commodity']), ('dap', 'dap'))
        self.assertEqual((wb['location'], wb['incoterm'], wb['price_type']), ('US Gulf', 'FOB', 'spot'))
        self.assertEqual((argus['location'], argus['incoterm'], argus['approach']), ('Morocco', 'FOB', 'licensed assessment'))

    def test_only_current_clause_counts(self):
        coal = d('WB.coal-australian', 'World Bank: Coal, Australian',
                 'Coal (Australia), from February 2022, port thermal, f.o.b. Newcastle, 6000 kcal/kg futures price. '
                 'From 2015 to January 2022, 0.8% sulfur; previously c.i.f. Europe')
        self.assertEqual((coal['commodity'], coal['location'], coal['incoterm'], coal['spec']), ('coal', 'Newcastle', 'FOB', None))

    def test_commodity_from_name_not_basis(self):
        coal = d('WB.coal-south-african', 'World Bank: Coal, South African', 'Coal (South Africa), f.o.b. Richards Bay, sulfur less than 1%')
        self.assertEqual(coal['commodity'], 'coal')

    def test_freight_route_and_cargo(self):
        f = d('LIC.fw-freight-rock-morocco-wc-india', 'Fertilizer Week: Freight, rock Morocco to west coast India',
              'Ocean freight, phosphate rock, Morocco to west coast India, 50-55,000 t. The file does not state the unit.')
        self.assertEqual((f['commodity'], f['price_type'], f['location']), ('ocean-freight', 'freight', None))
        self.assertEqual((f['route'], f['spec']), ('Morocco → west coast India', 'phosphate rock, 50-55,000 t'))

    def test_bls_index(self):
        x = d('WPU065202', 'U.S. PPI: Phosphates', 'U.S. domestic producer prices; monthly commodity PPI, not seasonally adjusted')
        self.assertEqual((x['commodity'], x['price_type'], x['market_side'], x['location'], x['approach']),
                         ('phosphates', 'index', 'domestic', 'United States', 'published index'))

    def test_word_boundaries_and_abbreviations(self):
        orange = d('WB.orange', 'World Bank: Orange', 'Oranges (Mediterranean exporters) navel, European Union indicative import price, c.i.f. Paris')
        beef = d('WB.beef', 'World Bank: Beef', 'Beef (New Zealand), 90% chemical lean, c.i.f. U.S. imported, from January 2024; earlier')
        self.assertEqual(orange['market_side'], 'import')
        self.assertEqual((beef['location'], beef['market_side'], beef['spec']), ('U.S.', 'import', '90% chemical lean'))

    def test_override_wins(self):
        k = d('WB.potassium-chloride', 'World Bank: Potassium chloride',
              'Potassium chloride (muriate of potash), Brazil CFR granular spot price from January 2020; previously, f.o.b. Vancouver')
        self.assertEqual((k['location'], k['incoterm'], k['spec']), ('Brazil', 'CFR', 'granular'))


if __name__ == '__main__':
    unittest.main()
