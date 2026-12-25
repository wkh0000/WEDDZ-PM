import { describe, expect, it } from 'vitest'
import { computeStock, corrections, stillToLoad } from './stock'

describe('trips and counts', () => {
  const plan = [{ product_id: 'a', qty: 2 }, { product_id: 'b', qty: 5 }, { product_id: 'c', qty: '' }]
  it('loads the plan once: pressing again only adds what is new', () => {
    expect(stillToLoad(plan, new Map())).toEqual([{ product_id: 'a', qty: 2 }, { product_id: 'b', qty: 5 }])
    expect(stillToLoad(plan, new Map([['a', 2], ['b', 5]]))).toEqual([])
    expect(stillToLoad(plan, new Map([['a', 2], ['b', 3]]))).toEqual([{ product_id: 'b', qty: 2 }])
    expect(stillToLoad(plan, new Map([['a', 9]]))).toEqual([{ product_id: 'b', qty: 5 }])
  })
  it('corrects exactly the difference of a count', () => {
    const moves = [{ product_id: 'a', qty: 5, to_location_id: 'o' }, { product_id: 'b', qty: 2, to_location_id: 'o' }, { product_id: 'c', qty: 1, to_location_id: 'o' }]
    const stock = computeStock(moves), fix = corrections(stock, 'o', [{ product_id: 'a', counted: 3 }, { product_id: 'b', counted: 2 }, { product_id: 'd', counted: 4 }])
    expect(fix).toEqual([{ product_id: 'a', qty: 2, from_location_id: 'o', to_location_id: null }, { product_id: 'd', qty: 4, from_location_id: null, to_location_id: 'o' }])
    const after = computeStock([...moves, ...fix])
    expect(['a', 'b', 'c', 'd'].map(p => after.get(`${p}|o`))).toEqual([3, 2, 1, 4])
  })
})
