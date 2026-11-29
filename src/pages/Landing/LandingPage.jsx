import { botOpenLink } from '@/lib/telegram';
import { LEGAL } from '@/config/legal';
import './Landing.css';

/*
 * Brauzerdagi oddiy mehmon uchun bir sahifali landing (lib/surface.js).
 * Ilova (Telegram, iOS, Android) bu sahifani ko'rmaydi.
 * Faqat haqiqiy ma'lumot: rekvizitlar config/legal.js dan, havola — Telegram bot.
 */
const FEATURES = [
  { t: 'Restoran taomlari', d: 'Sevimli restoranlaringizdan buyurtma bering — yetkazib berish yoki olib ketish.' },
  { t: 'Lokma Market', d: 'Kunlik xaridlar: oziq-ovqat, ichimlik va uy-ro‘zg‘or mahsulotlari bir joyda.' },
  { t: 'Stol bron', d: 'Restoranda oldindan joy band qiling — sana, vaqt va mehmonlar soni bilan.' },
  { t: 'To‘yxonalar', d: 'Tadbirlaringiz uchun to‘yxona va zallarni ko‘rib chiqing.' },
];

export default function LandingPage() {
  const year = new Date().getFullYear();
  return (
    <div className="lnd">
      <header className="lnd__top">
        <div className="lnd__brand">
          <img src="/brand/lokma-go-icon.png" alt="" width="36" height="36" />
          <span>Lokma Go</span>
        </div>
      </header>

      <main>
        <section className="lnd__hero">
          <p className="lnd__eyebrow">Taom, market va bron — bitta ilovada</p>
          <h1>Buyurtma berish endi oson</h1>
          <p className="lnd__lead">
            Lokma Go — restoran taomlari, kunlik xaridlar va stol bron uchun yagona xizmat.
            Buyurtmalar ilova orqali amalga oshiriladi.
          </p>
          <div className="lnd__cta">
            <a className="lnd__btn" href={botOpenLink()} target="_blank" rel="noopener">
              Telegram’da ochish
            </a>
            <span className="lnd__hint">Ilova Telegram botida ishlaydi. iPhone va Android uchun ham mavjud.</span>
          </div>
        </section>

        <section className="lnd__features" aria-label="Xizmatlar">
          {FEATURES.map((f) => (
            <article key={f.t} className="lnd__card">
              <h2>{f.t}</h2>
              <p>{f.d}</p>
            </article>
          ))}
        </section>

        <section className="lnd__about">
          <h2>Lokma Go haqida</h2>
          <p>
            Lokma Go — restoranlar, do‘konlar va mijozlarni bir platformada bog‘laydigan xizmat.
            Restoran xodimlari buyurtmalarni Telegram bot orqali qabul qiladi.
          </p>
        </section>
      </main>

      <footer className="lnd__foot">
        <span>© {year} {LEGAL.company} {LEGAL.form}</span>
        <a href="/privacy">Maxfiylik siyosati</a>
      </footer>
    </div>
  );
}
