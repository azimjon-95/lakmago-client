import './AppUpdate.css';
import { useSheetDrag } from '@/hooks/useSheetDrag';

/*
 * Yangilanish oynasi — faqat KO'RINISH (holat AppUpdate.jsx'da). Alohida fayl: har bir holat (ixtiyoriy / tavsiya / majburiy /
 * yuklanmoqda / tayyor / xato) mustaqil render qilinib tekshiriladi.
 */
const Icon = {
  sparkle: <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3zm7 11l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14z" />,
  gauge: <><path d="M4.5 17a8.5 8.5 0 1 1 15 0" /><path d="M12 13l4-4" /><circle cx="12" cy="13" r="1.2" /></>,
  shield: <><path d="M12 3l7 3v5c0 4.5-3 7.8-7 10-4-2.2-7-5.5-7-10V6l7-3z" /><path d="M9 12l2.2 2.2L15.5 10" /></>,
  apple: <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />,
  play: <path d="M5 3.500v17c0 .6.6.9 1.100.6l14-8.500c.5-.3.5-.9 0-1.200l-14-8.500C5.600 2.600 5 2.900 5 3.500z" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  alert: <><path d="M12 8v5" /><circle cx="12" cy="16.500" r=".8" /><path d="M10.300 4.200L2.800 17.500A2 2 0 0 0 4.500 20.500h15a2 2 0 0 0 1.700-3L13.700 4.200a2 2 0 0 0-3.400 0z" /></>,
};
const Svg = ({ n, fill }) => (
  <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'}
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{Icon[n]}</svg>
);


export function UpdateCard({
  kind, phase, progress = 0, failCode = '', policy, isIos, flexible = false, immediate = false, modalVisible = true, collapsed = false, t,
  onAccept, onLater, onRestart, onStore, onCollapse, onRetry, onDismiss, tapping = false,
}) {
  const mandatory = kind === 'mandatory';
  const target = policy?.latestVersion || '';
  const store = isIos ? t('updateStoreIos') : t('updateStoreAndroid');
  const notes = policy.releaseNotes || [];

  // Yuklab olish davomida oyna yig'ilsa — pastda kichik chiziq (Android flexible; ilova ishlayveradi)
  if (phase === 'downloading' && collapsed) {
    return (
      <div className="aup-snack" role="status">
        <span>{t('updateDownTitle')} {progress}%</span>
        <div className="aup-snack-bar" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div>
      </div>
    );
  }
  if (phase === 'ready' && !modalVisible) {
    return (
      <div className="aup-snack" role="status">
        <span>{t('updateReadyText')}</span>
        <button type="button" onClick={onRestart}>{t('updateRestart')}</button>
      </div>
    );
  }
  if (!modalVisible) return null;
  return (
    <UpdateModal
      kind={kind} phase={phase} progress={progress} failCode={failCode} policy={policy} isIos={isIos} flexible={flexible} immediate={immediate}
      t={t} target={target} store={store} notes={notes} tapping={tapping}
      onAccept={onAccept} onLater={onLater} onRestart={onRestart} onStore={onStore} onCollapse={onCollapse} onRetry={onRetry} onDismiss={onDismiss}
    />
  );
}

/*
 * Oyna (faqat ko'rinib turganda mount bo'ladi — pastga tortish hooki orqa fonni qulflaydi va "orqaga" tugmasini oladi).
 * Yopish yo'llari (hammasi bir xil, majburiy oyna ham): pastga tortish, ✕, fonga bosish, Android "orqaga".
 * Bu "Keyinroq" EMAS: oyna shu safar yopiladi, mijoz ilovaga qayta kirganda yana chiqadi (AppUpdate.jsx → hidden).
 */
function UpdateModal({
  kind, phase, progress, failCode, policy, isIos, flexible, immediate, t, target, store, notes, tapping,
  onAccept, onLater, onRestart, onStore, onCollapse, onRetry, onDismiss,
}) {
  const mandatory = kind === 'mandatory';
  const close = phase === 'downloading' ? onCollapse : onDismiss;
  const { dragProps, overlayStyle } = useSheetDrag(close);

  let title; let text; let primary; let secondary = null;
  if (phase === 'downloading') {
    title = t('updateDownTitle'); text = mandatory ? t('updateDownTextForce') : t('updateDownText');
    secondary = !mandatory ? { label: t('updateBg'), run: onCollapse } : null;
  } else if (phase === 'ready') {
    title = t('updateReadyTitle'); text = t('updateReadyText');
    primary = { label: t('updateRestart'), run: onRestart };
  } else if (phase === 'failed') {
    title = t('updateFailTitle');
    text = failCode === 'NETWORK' ? t('updateFailNet') : failCode === 'NO_SPACE' ? t('updateFailSpace') : t('updateFailText');
    primary = { label: t('updateRetry'), run: onRetry };
    secondary = { label: t('updateOpenStore'), run: onStore };
  } else {
    title = mandatory ? t('updateMandTitle') : t('updateOptTitle');
    text = mandatory ? t('updateMandText') : t(target ? 'updateOptText' : 'updateOptTextNoV', { v: target, store });
    primary = { label: isIos ? t('updateBtnIos') : (flexible || (mandatory && immediate) ? t('updateNow') : t('updateBtnStore')), run: onAccept, brand: isIos ? 'apple' : 'play' };
    secondary = mandatory ? null : { label: t('updateLater'), run: onLater };
  }

  return (
    <div className="aup" role={mandatory ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="aup-title" data-kind={kind} data-phase={phase}>
      <div className="aup-backdrop" style={overlayStyle} onClick={close} />
      <div className="aup-card" {...dragProps}>
        <div className="aup-hero">
          <img src="/update/hero.webp" alt="" width="960" height="540" decoding="async" draggable="false" />
          {target && <span className="aup-ver">v{target}</span>}
          <span className="aup-grab" aria-hidden="true" />
          <button type="button" className="aup-x" aria-label={t('updateClose')} onClick={close}><Svg n="x" /></button>
        </div>
        <div className="aup-body">
          <h2 id="aup-title" className="aup-title">{title}</h2>
          <p className="aup-text" aria-live="polite">{text}</p>

          {phase === 'downloading' && (
            <div className="aup-prog" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
              <div className="aup-prog-bar"><i style={{ width: `${progress}%` }} /></div>
              <span>{t('updateProgress', { p: progress })}</span>
            </div>
          )}
          {phase === 'failed' && <div className="aup-warn"><Svg n="alert" /></div>}

          {phase === 'idle' && (notes.length ? (
            <ul className="aup-notes">{notes.slice(0, 4).map((n) => <li key={n}><span aria-hidden="true"><Svg n="check" /></span>{n}</li>)}</ul>
          ) : (
            <div className="aup-feats">
              {[['sparkle', 'updateFeatNew', true], ['gauge', 'updateFeatFast'], ['shield', 'updateFeatFix']].map(([ic, k, fill]) => (
                <div className="aup-feat" key={k}><span className="aup-feat-ic"><Svg n={ic} fill={fill} /></span><span>{t(k)}</span></div>
              ))}
            </div>
          ))}

          {primary && (
            <button type="button" className={`aup-btn aup-btn--primary${tapping ? ' is-busy' : ''}`} onClick={primary.run} disabled={tapping} aria-busy={tapping}>
              {primary.brand && <span className="aup-btn-ic"><Svg n={primary.brand} fill /></span>}
              <span>{primary.label}</span>
              {primary.brand && <span className="aup-btn-go"><Svg n="chevron" /></span>}
            </button>
          )}
          {secondary && <button type="button" className="aup-btn aup-btn--ghost" onClick={secondary.run}>{secondary.label}</button>}
        </div>
      </div>
    </div>
  );
}

