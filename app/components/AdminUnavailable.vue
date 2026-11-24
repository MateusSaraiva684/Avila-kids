<template>
  <div class="min-h-screen bg-[#F6F5F0] lg:grid lg:grid-cols-[16rem_1fr]">
    <aside class="border-b border-caramel/20 bg-cream p-7 lg:border-b-0 lg:border-r">
      <BrandLogo />
      <p class="mb-5 mt-10 text-xs font-semibold uppercase tracking-widest text-caramel">Ambiente administrativo</p>
      <ul class="hidden space-y-1 text-sm text-caramel lg:block" aria-label="Módulos planejados, indisponíveis">
        <li v-for="section in ['Visão geral', 'Produtos', 'Estoque', 'Pedidos', 'Vendas', 'Clientes', 'Promoções', 'Financeiro', 'Configurações']" :key="section" class="rounded-xl px-4 py-3 first:bg-sky">{{ section }}</li>
      </ul>
    </aside>
    <main class="flex flex-col">
      <div class="flex items-center gap-2 border-b border-caramel/15 bg-white px-6 py-5 text-sm text-caramel sm:px-10"><UiIcon name="lock" /> Acesso protegido · HTTP 503</div>
      <div class="flex flex-1 items-center justify-center px-6 py-14">
        <section class="max-w-xl rounded-3xl border border-caramel/15 bg-white p-7 sm:p-10">
          <span class="mb-6 grid size-14 place-items-center rounded-2xl bg-sky"><UiIcon name="lock" class="size-6" /></span>
          <p class="eyebrow">Ávila Kids · Administração</p>
          <h1 class="mt-4 font-display text-3xl sm:text-4xl">Seu espaço de gestão está sendo preparado.</h1>
          <p class="mt-5 leading-relaxed text-caramel">O painel permanece indisponível até a implementação da autenticação real com MFA. Nenhum dado administrativo está sendo exibido.</p>
          <a href="/" class="button-primary mt-7">Voltar à loja <UiIcon name="arrow" /></a>
        </section>
      </div>
    </main>
  </div>
</template>
