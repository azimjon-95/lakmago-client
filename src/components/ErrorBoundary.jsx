import { Component } from 'react';

/**
 * Xato ushlagich.
 *
 * React'da komponent xatosi uşlanmasa BUTUN daraxt ŏçadi —
 * foydalanuvçi qora ekran kŏradi va nima bŏlganini bilmaydi.
 *
 * Telegram WebApp içida brauzer konsoli oçilmaydi, şuniñ uçun
 * xato matni şu yerda kŏrsatiladi: foydalanuvçi "Xato tafsiloti"
 * ni oçib nusxa oladi va yuboradi. Aks holda nosozlikni topib
 * bŏlmaydi — faqat "nimadir işlamayapti" degan xabar keladi.
 */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, stack: null, open: false, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack);
    this.setState({ stack: info?.componentStack || null });
  }

  /** Yuboriş uçun bir bŏlak matn. */
  report() {
    const e = this.state.error;
    return [
      `Xato: ${e?.name || 'Error'}: ${e?.message || String(e)}`,
      `Sahifa: ${window.location.pathname}${window.location.search}`,
      `Vaqt: ${new Date().toISOString()}`,
      e?.stack ? `\n${e.stack}` : '',
      this.state.stack ? `\nKomponent:${this.state.stack}` : '',
    ].filter(Boolean).join('\n');
  }

  copy = async () => {
    const text = this.report();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Telegram WebView'da clipboard API bloklañan bŏlişi mumkin
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      document.body.removeChild(ta);
    }
    this.setState({ copied: true });
    setTimeout(() => this.setState({ copied: false }), 2000);
  };

  render() {
    if (!this.state.error) return this.props.children;

    const { error, open, copied } = this.state;
    const message = `${error?.name || 'Error'}: ${error?.message || String(error)}`;

    return (
      <div className="app-shell err-screen">
        <div className="err-screen__box">
          <div className="err-screen__icon">⚠️</div>
          <h2 className="err-screen__title">Nimadir notŏğri ketdi</h2>
          <p className="err-screen__text">
            Sahifani yuklaşda xato yuz berdi. Qayta urinib kŏring.
          </p>

          <div className="err-screen__actions">
            <button
              onClick={() => { this.setState({ error: null, stack: null, open: false }); }}
              className="err-screen__btn err-screen__btn--primary"
            >
              Qayta uriniş
            </button>
            <button
              onClick={() => { window.location.href = '/'; }}
              className="err-screen__btn"
            >
              Boş sahifa
            </button>
          </div>

          {/* Tafsilot — WebApp içida ham oçiladi, aks holda
              xatoni aniqlab bŏlmaydi */}
          <button
            className="err-screen__toggle"
            onClick={() => this.setState({ open: !open })}
            aria-expanded={open}
          >
            {open ? 'Tafsilotni yaşiriş' : 'Xato tafsiloti'}
          </button>

          {open && (
            <div className="err-screen__report">
              <pre className="err-screen__detail">{this.report()}</pre>
              <button className="err-screen__btn err-screen__btn--copy" onClick={this.copy}>
                {copied ? 'Nusxa olindi ✓' : 'Nusxa oliş'}
              </button>
              <p className="err-screen__hint">
                Şu matnni qŏllab-quvvatlashga yuboriñ — nosozlik
                tezroq topiladi.
              </p>
            </div>
          )}

          <p className="err-screen__msg">{message}</p>
        </div>
      </div>
    );
  }
}
