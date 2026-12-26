import { describe, expect, it } from 'vitest'
import { initials, telHref } from './format'

describe('initials', () => {
  it.each([
    ['Nimal Perera', 'NP'], ['Mrs. Chandrani Alwis', 'CA'], ['Dr. Ishara Gunasekara', 'IG'], ['Christopher Montgomery III', 'CM'],
    ['  Sam   Lee ', 'SL'], ['dana', 'D'], ['J', 'J'], ['🦊 Fox', 'F'], ['Ólafur Darri Ólafsson', 'ÓÓ'], ['සුනිල් රත්නායක', 'සුර'], ['nimal@example.test', 'N'], ['', '?'], [null, '?']
  ])('%s → %s', (name, short) => expect(initials(name)).toBe(short))
})

describe('telHref', () => {
  it.each([
    ['077 123 4567', 'tel:0771234567'], ['+94 77 123 4567', 'tel:+94771234567'], ['+94 (0) 11 234 5678 ext. 1204', 'tel:+94112345678;ext=1204'], ['077 000 0000 / 071 000 0001', 'tel:0770000000'], ['(081) 220-3273', 'tel:0812203273']
  ])('%s → %s', (text, href) => expect(telHref(text)).toBe(href))
})
