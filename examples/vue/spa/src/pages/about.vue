<script setup lang="ts">
const principles = [
  {
    title: 'Товар и корзина',
    description: 'Product добавляет товар через публичный API корзины. Cart хранит свою копию позиции, поэтому ему не нужен обратный импорт из каталога.'
  },
  {
    title: 'Имя покупателя',
    description: 'Приложение берёт имя из User и передаёт его в Cart через страницу корзины. Корзине не нужно знать, как устроен профиль.'
  },
  {
    title: 'Подтверждение заказа',
    description: 'Подмодуль Receipt показывает количество и сумму до очистки корзины. Только Cart может подключить его напрямую.'
  }
]
</script>

<template>
  <section class="about-page">
    <h1 class="about-page__title">
      О FEOD Shop
    </h1>
    <p class="about-page__lead">
      Измените имя в профиле, добавьте товар в корзину и оформите заказ. Вот как модули FEOD работают вместе.
    </p>

    <div class="about-page__grid">
      <article
        v-for="item in principles"
        :key="item.title"
        class="about-card"
      >
        <h2 class="about-card__title">
          {{ item.title }}
        </h2>
        <p class="about-card__description">
          {{ item.description }}
        </p>
      </article>
    </div>
  </section>
</template>

<style scoped lang="scss">
.about-page {
  padding: 20px 0 60px;

  &__title {
    font-size: 32px;
    font-weight: bold;
    margin-bottom: 12px;
  }

  &__lead {
    color: #666;
    margin-bottom: 32px;
    font-size: 18px;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 24px;
  }
}

.about-card {
  background: #fff;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);

  &__title {
    margin: 0 0 12px;
    font-size: 20px;
  }

  &__description {
    margin: 0;
    color: #666;
    line-height: 1.5;
  }
}
</style>
