import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

serve(async (req) => {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Find and update flash sales that have ended
    const { data, error } = await supabase
      .from('products')
      .update({ is_flash_sale: false, sale_price: null })
      .lt('flash_sale_ends_at', new Date().toISOString())
      .eq('is_flash_sale', true)
      .select()

    if (error) throw error

    return new Response(JSON.stringify({ message: `Expired ${data?.length || 0} flash sales`, updated: data }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    })
  }
})
