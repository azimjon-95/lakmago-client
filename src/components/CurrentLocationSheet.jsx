import { CurrentLocationStep } from './CurrentLocationStep';
import { useModalBackClose } from '@/hooks/useModalBackClose';

/*
 * "Hozirgi joyimga yetkaziş" — MUSTAQIL oyna (savat sahifasidan: manzillar rŏyxati / manzil yŏq holati).
 * Saqlañan manzili yŏq yañi mijoz ham buyurtma bera olişi uçun kerak: tasdiqlaş oynasiniñ manzil qadami faqat manzil
 * tanlañaç ochiladi. Içki qadam — bir xil CurrentLocationStep (tasdiqlash oynasidagi bilan).
 * Overlay bosilganda YOPILMAYDI (xarita surilganda tasodifan yopilib ketmasin); yopiş — orqaga/× tugmasi yoki tizim "orqaga".
 */
export function CurrentLocationSheet({ restaurants = [], initial = null, onConfirm, onClose }) {
  useModalBackClose(true, onClose);
  return (
    <div className="ocm-overlay" style={{ zIndex: 110 }}>
      <div className="ocm-sheet ocm-sheet--map">
        <div className="ocm-handle" />
        <CurrentLocationStep restaurants={restaurants} initial={initial} onBack={onClose} onClose={onClose} onConfirm={onConfirm} />
      </div>
    </div>
  );
}
