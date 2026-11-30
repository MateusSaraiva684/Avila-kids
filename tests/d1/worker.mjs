import { runOrderExperienceTests } from './order-experience.mjs'
import { runQuickProductTests } from './quick-products.mjs'
import { runImageTests } from './images.mjs'
import { runD1Tests } from './suite.mjs'
import { runCommerceTests } from './commerce.mjs'
import { runAdministrativeAuthTests } from './admin-auth.mjs'
import { runAuthTests } from './auth.mjs'
import { runOperatorTests } from './operator.mjs'
import { runSingleOwnerTests } from './single-owner.mjs'

// Worker de teste independente; não é rota Nuxt e não tem script de publicação.
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname
    if (path === '/health') return new Response('local-d1')
    if (path === '/run-owner-tests' && request.method === 'POST') {
      try { return Response.json({ owner: await runSingleOwnerTests(env.DB) }) }
      catch (error) { return Response.json({ error: String(error) }, { status: 500 }) }
    }
    if (path === '/run-operator-tests' && request.method === 'POST') {
      try { return Response.json({ operator: await runOperatorTests(env.DB) }) }
      catch (error) { return Response.json({ error: String(error) }, { status: 500 }) }
    }
    if (path !== '/run-tests' || request.method !== 'POST') return new Response('Not found', { status: 404 })
    try { return Response.json({ inventory: await runD1Tests(env.DB), commerce: await runCommerceTests(env.DB), images: await runImageTests(env.DB), quickProducts: await runQuickProductTests(env.DB), orderExperience: await runOrderExperienceTests(env.DB), administrativeAuth: await runAdministrativeAuthTests(env.DB), auth: await runAuthTests(env.DB) }) }
    catch (error) { return Response.json({ error: String(error), stack: error.stack }, { status: 500 }) }
  },
}
