import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useT, useI18n } from '@/i18n';
import { renderTelegramLoginWidget } from '@/lib/telegramWebAuth';
import './TelegramOnly.css';

/*
 * Brauzerda (Chrome / Safari / Windows — Telegram taşqarisida)
 * oçilganda kŏrsatiladigan kiriş ekrani.
 *
 * ═══ YAGONA KIRIŞ YŎLI — TELEGRAM LOGIN WIDGET ═══
 *
 * Ilgari bu yerda uçta variant bor edi: vidjet, "Telegram'da
 * oçiş" va "Tŏğridan ilovani oçiş". Ikkinçi va uçinçisi
 * mijozni saytdan ÇIQARIB yuborardi — u Telegram ilovasiga
 * ŏtib ketardi va veb versiya umuman ishlatilmasdi. Endi ular
 * olib taşlandi: brauzerdan kelgan mijoz şu yerda kirib,
 * xaridini şu yerda davom ettiradi.
 *
 * Akkaunt bitta: vidjet ham, Mini App ham serverda bir xil
 * `telegramId` bŏyiça topiladi, şuniñ uçun savat, manzillar
 * va buyurtmalar ikkala kiriş yŏlida ham umumiy.
 */
export function TelegramOnly({ onLoggedIn }) {
  const t = useT();
  const { lang } = useI18n();
  const widgetRef = useRef(null);
  const [error, setError] = useState(null);

  /*
   * Vidjet iframe'iniñ ŎLCHAMI.
   *
   * Telegram tugmasi cross-origin iframe içida — uniñ rañini
   * yoki şaklini CSS bilan ŏzgartirib bŏlmaydi. Şuniñ uçun
   * ostiga ŎZIMIZNIÑ brend tugmamizni qŏyamiz, iframe esa
   * ustida şaffof holda turadi: mijoz bizniñ tugmani kŏradi,
   * bosganda esa bosiş haqiqiy Telegram tugmasiga tushadi.
   *
   * Buniñ işlaşi uçun ikkalasi AYNAN bir ŏlçamda bŏlişi
   * şart — şuniñ uçun iframe çizilgaç ŏlçamini ŏlçab,
   * brend tugmasiga beramiz. Til yoki şrift ŏzgarsa ham
   * mos kelib turadi.
   */
  const [box, setBox] = useState(null);

  /*
   * IKKI XIL HOLAT — ILGARI BITTASI BILAN BOSHQARILARDI.
   *
   * Eski kodda `loading` mount'da true qilinardi va faqat kiriş
   * TUGAGANDA false bŏlardi. Vidjet çizilgani tekşirilmasdi,
   * şuniñ uçun "Yuklanmoqda..." yozuvi vidjet allaqaçon
   * ekranda turganda ham qolib ketardi.
   *
   *   widgetReady — vidjet çizildimi (ungacha skelet)
   *   authing     — mijoz Telegram'da tasdiqladi, server javobi kutilmoqda
   */
  const [widgetReady, setWidgetReady] = useState(false);
  const [authing, setAuthing] = useState(false);

  useEffect(() => {
    const cleanup = renderTelegramLoginWidget(
      widgetRef.current,
      (profile) => { setAuthing(false); onLoggedIn?.(profile); },
      (e) => {
        setAuthing(false);
        setWidgetReady(true); // skeletni olib taşlaymiz, xato kŏrinsin
        setError(e.message === 'WIDGET_LOAD_FAILED' ? t('widgetLoadFailed') : e.message);
      },
      {
        lang,
        onWidgetReady: () => {
          setWidgetReady(true);
          const frame = widgetRef.current?.querySelector('iframe');
          if (frame) setBox({ w: frame.offsetWidth, h: frame.offsetHeight });
        },
        onAuthStart: () => { setError(null); setAuthing(true); },
      },
    );
    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="tg-only">
      <div className="tg-only__card">
        <div className="tg-only__logo">
          <Icon name="utensils" size={38} color="var(--brand-text)" />
        </div>

        <h1 className="tg-only__title">LokmaGo</h1>
        <p className="tg-only__text">{t('telegramLoginPrompt')}</p>

        <div
          className="tg-only__auth"
          style={box ? { width: box.w, height: box.h } : undefined}
        >
          {/*
            Kŏrinadigan brend tugmasi. Bosişni ŎZI qabul
            qilmaydi — ustidagi şaffof Telegram iframe'i qabul
            qiladi (izohga qarañ). Şuniñ uçun aria-hidden.
          */}
          {widgetReady && !authing && (
            <div className="tg-only__fakebtn" aria-hidden="true">
              <Icon name="send" size={18} color="var(--brand-text)" />
              <span>{t('loginWithTelegram')}</span>
            </div>
          )}

          {/* Haqiqiy vidjet — ustida, shaffof */}
          <div ref={widgetRef} className="tg-only__widget" data-masked={widgetReady && !authing} />

          {/* Vidjet çizilguniça — ŏlçamdoş skelet, sakraş bŏlmasin */}
          {!widgetReady && !error && <div className="tg-only__skeleton" aria-hidden="true" />}

          {/* Server javobi kutilmoqda */}
          {authing && (
            <div className="tg-only__status" role="status">
              <span className="tg-only__spinner" aria-hidden="true" />
              {t('signingIn')}
            </div>
          )}
        </div>

        {error && (
          <div className="tg-only__error" role="alert">
            <Icon name="info" size={15} color="var(--danger)" />
            <span>{error}</span>
          </div>
        )}

        <p className="tg-only__note">{t('telegramLoginNote')}</p>
      </div>
    </div>
  );
}
