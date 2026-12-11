import "./about.scss";

const principles = [
  { title: "Товар и корзина", description: "Product добавляет товар через публичный API корзины. Cart хранит свою копию позиции, поэтому ему не нужен обратный импорт из каталога." },
  { title: "Имя покупателя", description: "Приложение берёт имя из User и передаёт его в Cart через страницу корзины. Корзине не нужно знать, как устроен профиль." },
  { title: "Подтверждение заказа", description: "Подмодуль Receipt показывает количество и сумму до очистки корзины. Только Cart может подключить его напрямую." },
];
export default function AboutPage() {
  return (
    <section className="about-page">
      <h1 className="about-page__title">О FEOD Shop</h1>
      <p className="about-page__lead">
        Измените имя в профиле, добавьте товар в корзину и оформите заказ. Вот как модули FEOD работают вместе.
      </p>
      <div className="about-page__grid">
        {principles.map((item) => (
          <article key={item.title} className="about-card">
            <h2 className="about-card__title">{item.title}</h2>
            <p className="about-card__description">{item.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
