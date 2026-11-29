# Lokma Tŏyxonalar — suzuvçi pastki menyu (Lokma Go / Market bilan bir xil)

Tŏyxonalar `wedding.lokma.uz` da **alohida sayt** bŏlib, Lokma ilovasida iframe içida oçiladi — şu sababli uniñ pastki menyusi
Lokma mijoz ilovasi kodida emas, **sayt repozitoriysida** ŏzgartiriladi. Bu papkadagi fayllar tayyor paket: nusxalab qŏysañiz bŏldi.

| Fayl | Vazifasi |
|---|---|
| `liquidGlass.js` | Siniş (SVG displacement, Chromium) va prujina kadrlari — `FloatingNav.jsx` import qiladi. Go/Market'dagi `components/BottomNav/liquidGlass.js` bilan bir xil nusxa. |
| `floating-nav.css` | Menyu dizayni (kapsula, şişa effekti, silliq suriluvçi "pill"). **Lokma Go va Market'dagi fayl bilan bir xil nusxa.** |
| `theme-wedding.css` | Tŏyxonalar rañi: `#A61E4D` (tŏq qizil), nişon — oltin `#D1A65E` |
| `FloatingNav.jsx` | Tayyor React komponent (boğliqliksiz) |

## Ulaş (4 qadam)

1. `floating-nav.css` va `theme-wedding.css` ni saytga qŏşiñ (global CSS), `FloatingNav.jsx` ni komponentlar papkasiga.
2. Eski pastki menyuni (Tŏyxonalar · Xarita · Saralañan · Profil) olib taşlab, ŏrniga qŏyiñ:
   ```jsx
   <FloatingNav active={tab} onSelect={goTo} tabs={[
     { id: 'venues',    label: "To'yxonalar", icon: <HomeIcon /> },
     { id: 'map',       label: 'Xarita',      icon: <MapIcon /> },
     { id: 'favorites', label: 'Saralangan',  icon: <HeartIcon />, badge: favoritesCount },
     { id: 'profile',   label: 'Profil',      icon: <UserIcon />, photoUrl: telegramPhotoUrl },
   ]} />
   ```
   Ikonkalar: 26×26, `stroke="currentColor"`, çiziq qalinligi faolda 2.3, faolsizda 1.9 (Lokma ilovasidagidek).
3. Menyu ŏrab turuvçi elementiga (sahifa pastida, sticky) şu uslubni beriñ — Lokma ilovasidagi bilan bir xil:
   ```css
   .lokma-bottom-nav {
     position: sticky; bottom: 0; z-index: 20; margin-top: auto;
     /* pastdan: Instagramdagidek — iPhone'da home-chiziqdan ~12 px yuqorida (ekran chetidan ≈22 px); xavfsiz zona yo'q bo'lsa 10 px */
     padding: 6px 20px max(10px, calc(env(safe-area-inset-bottom, 0px) - 12px));
     pointer-events: none;           /* atrofi bosilmaydi */
   }
   .lokma-bottom-nav .fnav { pointer-events: auto; }
   ```
4. Sahifa kontentiniñ pastiga menyu balandligiça bŏş joy qoldiriñ: **6 + 58 + pastki oraliq** (pastki oraliq kamida 10 px), aks holda oxirgi kartalar menyu ostida qoladi.

## Dizayn qoidalari (uch bŏlimda bir xil)

- Kapsula: balandligi **58 px**, yon çetlardan **20 px**, keñligi ≤ **420 px**, burçak tŏliq yumaloq; pastdan **max(10 px, xavfsiz zona − 12 px)** (Lokma içida: host bergan zona + 2 px).
- Fon: oq 72% şaffoflik + `backdrop-filter: blur(22px) saturate(1.8)` (shisha); soya yumşoq; içki yuqori yoruğ chiziq.
- Faqat ikonkalar (matn yŏq). Faol tab: faol rañdagi ikonka + ortida **yumşoq rañli "pill"**, u tablar orasida 360 ms silliq suriladi.
- Bosilganda tab `scale(.88)`. "Harakatni kamaytiriş" yoqilgan qurilmada animatsiyasiz.
- Nişon (savat soni / saralañanlar): doira, faol rañda (Tŏyxonalarda oltin).

| Bŏlim | `--fn-accent` | `--fn-soft` |
|---|---|---|
| Lokma Go | `#FF5C00` | `rgba(255,92,0,.13)` |
| Lokma Market | `#148A43` | `rgba(20,138,67,.14)` |
| Lokma Tŏyxonalar | `#A61E4D` | `rgba(166,30,77,.12)` |

## Iframe içida (`?embed=lokma`)
Lokma ilovasi saytni iframe'da oçadi; iPhone'niñ pastki "home" çiziği ilova tomonidan hisobga olinmaydi, şuniñ uçun
`env(safe-area-inset-bottom)` saytniñ ŏzida ishlaydi. Menyu dizayni embed va oddiy rejimda bir xil.
