export interface Address { id: string; recipient_name: string; street: string; number: string; complement: string | null; district: string; city: string; region: string; postal_code: string }
export interface AccountData {
  profile: { name: string; email: string; phone: string | null }
  addresses: Address[]
  orders: { code: string; imageUrl?: string | null; id: string; status: string; total_cents: number; fulfillment_method: string; created_at: number }[]
  favorites: { slug: string }[]
}
