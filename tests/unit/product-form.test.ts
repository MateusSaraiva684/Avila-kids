import { describe, expect, it } from 'vitest'
import { automaticSku, brMoneyInput, grossMargin, parseBRMoney, productSlug } from '../../shared/utils/product-form'
describe('cadastro rápido', () => {
  it('normaliza nomes, acentos e pontuação sem expor campo técnico', () => {
    expect(productSlug('  Conjunto Ávila — Bebê!  ')).toBe('conjunto-avila-bebe')
    expect(productSlug('☀️')).toBe('produto')
    expect(productSlug('a'.repeat(300))).toHaveLength(150)
  })
  it('gera SKU determinístico distinto por variação', () => {
    expect(automaticSku('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee')).toBe('AK-AAAAAAAABBBBCCCCDDDDEEEEEEEEEEEE')
    expect(automaticSku('a')).not.toBe(automaticSku('b'))
  })
  it('interpreta moeda brasileira sem perder centavos ou aceitar formatos ambíguos', () => {
    expect(parseBRMoney('R$ 1.234,56')).toBe(123456)
    expect(parseBRMoney('49,9')).toBe(4990)
    expect(parseBRMoney('0,01')).toBe(1)
    expect(parseBRMoney('')).toBeNull()
    for (const value of ['49.90', '1,234.56', '-1', 'NaN', '1,234']) expect(parseBRMoney(value)).toBeNaN()
    expect(brMoneyInput(123456)).toBe('1234,56')
  })
  it('calcula margem bruta sobre venda, inclusive custo zero e margem negativa', () => {
    expect(grossMargin(6000, 10000)).toBe(40)
    expect(grossMargin(0, 100)).toBe(100)
    expect(grossMargin(150, 100)).toBe(-50)
    expect(grossMargin(null, 100)).toBeNull()
    expect(grossMargin(100, 0)).toBeNull()
    expect(grossMargin(100, NaN)).toBeNull()
    expect(grossMargin(100, Infinity)).toBeNull()
  })
})
