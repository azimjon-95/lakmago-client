import { Icon } from './Icon';
import { formatSomShort } from '@/lib/utils';
import { useT } from '@/i18n';
import { useModalBackClose } from '@/hooks/useModalBackClose';
import './AdModal.css';

/**
 * Reklama bosilganda oçiladigan modal.
 *
 * Uç holat:
 *   1) Taom reklamasi, HAQIQIY taomga boğlañan (ad.dish bor) —
 *      taomniñ ŏz nomi/narxi kŏrsatiladi, tugma taom
 *      kartoçkasiga (buyurtma modaliga) ŏtkazadi.
 *   2) Taom reklamasi, lekin taomga boğlanmagan (restoran ŏzi
 *      rasm yuklab, ŏzi sarlavha/tavsif yozgan — masalan hali
 *      menyuda yŏq maxsus taklif) — customTitle/customDescription
 *      kŏrsatiladi, narx yŏq, tugma restoran sahifasiga
 *      ŏtkazadi (aniq taom kartoçkasi yŏq, eñ mantiqiy joy).
 *   3) Restoran reklamasi — restoran ŏzi yozgan sarlavha bŏlsa
 *      ŏşa, bŏlmasa oddiy restoran nomi kŏrsatiladi, tugma
 *      restoran sahifasiga ŏtkazadi.
 *
 * Taşqi havola OÇILMAYDI — hammasi dastur içida qoladi, xuddi
 * foydalanuvçi ŏzi qidirib topgandek tabiiy ŏtish.
 */
export function AdModal({ ad, onClose, onOpenDish, onOpenRestaurant }) {
  const t = useT();
  // Ota-komponent şart bŏlgandagina mount qiladi — şuniñ
  // uçun "oçiqmi" har doim true (Android/Telegram orqaga tugmasi).
  useModalBackClose(true, onClose);
  const linkedDish = ad.targetType === 'dish' && ad.dish;
  const customDish = ad.targetType === 'dish' && !ad.dish;

  const title = linkedDish
    ? ad.dish.name
    : (ad.customTitle || (ad.targetType === 'restaurant' ? ad.restaurantName : ''));
  const subtitle = linkedDish ? ad.restaurantName : ad.customDescription;

  return (
    <div className="ad-modal-overlay" onClick={onClose}>
      <div className="ad-modal" onClick={(e) => e.stopPropagation()}>
        <button className="ad-modal__close" onClick={onClose} aria-label={t('close')}>
          <Icon name="x" size={18} color="#fff" />
        </button>

        <div
          className="ad-modal__image"
          style={{ backgroundImage: `url(${ad.imageUrl})` }}
        />

        <div className="ad-modal__body">
          <div className="ad-modal__tag">{t('adLabel')}</div>

          <div className="ad-modal__title">{title}</div>
          {subtitle && <div className="ad-modal__sub">{subtitle}</div>}
          {linkedDish && ad.dish.price != null && (
            <div className="ad-modal__price">{formatSomShort(ad.dish.price)} {t('som')}</div>
          )}

          {linkedDish ? (
            <button
              className="ad-modal__cta"
              onClick={() => onOpenDish({ id: ad.dish.id, ...ad.dish, restaurantId: ad.restaurantId })}
            >
              {t('viewDish')}
            </button>
          ) : (
            <button
              className="ad-modal__cta"
              onClick={() => onOpenRestaurant(ad.restaurantId)}
            >
              {t('goToRestaurant')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
